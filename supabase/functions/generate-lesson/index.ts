import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

const LM_STUDIO_MODEL = Deno.env.get("LM_STUDIO_MODEL") ?? "llama-3.2-1b-instruct";
const LM_STUDIO_BASE_URL = Deno.env.get("LM_STUDIO_BASE_URL") ?? "http://host.docker.internal:1234";

const LESSON_SCHEMA = {
  type: "object",
  properties: {
    theory: { type: "string" },
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          type: { type: "string", enum: ["multiple", "open"] },
          options: {
            type: "array",
            items: { type: "string" }
          },
          correct_answer: { type: "string" },
          explanation: { type: "string" }
        },
        required: ["question", "type", "correct_answer", "explanation"],
        additionalProperties: false
      },
      minItems: 1
    }
  },
  required: ["theory", "tasks"],
  additionalProperties: false
};

const MIN_SENTENCES_IN_THEORY = 12;
const MIN_TASKS = 6;
const MAX_TASKS = 8;

type Lesson = {
  theory: string;
  tasks: Array<{
    question: string;
    type: "multiple" | "open";
    options?: string[];
    correct_answer: string;
    explanation: string;
  }>;
};

// No extra validation beyond JSON schema; we return exactly what модель прислала.

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { themeName, userRequest } = await req.json();

    const systemPrompt = `Ты — опытный учитель по теме "${themeName}". Пользователь хочет изучить: "${userRequest}".
  Сгенерируй адаптивный урок из ${MIN_TASKS}-${MAX_TASKS} задач на русском языке.
  1) Сначала напиши максимально подробную теорию (ориентируйся на ${MIN_SENTENCES_IN_THEORY}+ осмысленных предложений). Теория должна включать определения, объяснения, пошаговые примеры решений и прямые ответы на ключевые вопросы, которые появятся позже.
  2) Если планируешь практические задачи, в блоке теории обязательно приведи worked example (шаг за шагом) для каждого типа задачи.
  3) Все вопросы, ответы, объяснения и варианты выбора должны быть на русском языке, без бессмысленных наборов букв или латиницы.
  4) Только после теории переходи к задачам. Каждая задача должна ссылаться на конкретный фрагмент теории и проверять отдельный навык.
  Формат строго JSON:

{
  "theory": "текст теории",
  "tasks": [
    {
      "question": "вопрос",
      "type": "multiple" | "open",
      "options": ["A", "B", "C", "D"] только для multiple,
      "correct_answer": "правильный ответ (текст или буква)",
      "explanation": "разбор решения"
    }
  ]
}

Ответ должен быть только валидным JSON, без лишнего текста.`;

    console.log("Calling LM Studio API... (single attempt)");

    const response = await fetch(`${LM_STUDIO_BASE_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: LM_STUDIO_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userRequest },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "lesson_schema",
            schema: LESSON_SCHEMA,
            strict: true,
          }
        },
        temperature: 0.5,
        max_tokens: 2600,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("LM Studio API error:", response.status, errorText);
      throw new Error(`LM Studio API error: ${response.status}`);
    }

    const data = await response.json();
    console.log("LM Studio response:", data);

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("No content in response");
    }

    try {
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || content.match(/```\n?([\s\S]*?)\n?```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      const lesson = JSON.parse(jsonString.trim()) as Lesson;

      return new Response(
        JSON.stringify({ lesson }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } catch (e) {
      console.error("Failed to parse lesson JSON:", content);
      throw e instanceof Error ? e : new Error("Failed to parse lesson JSON");
    }
  } catch (error) {
    console.error("Error in generate-lesson:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        details: "Make sure LM Studio is running on http://localhost:1234"
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
