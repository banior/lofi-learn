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

const EVALUATION_SCHEMA = {
  type: "object",
  properties: {
    is_correct: { type: "boolean" },
    feedback: { type: "string" },
    reasoning: { type: "string" },
  },
  required: ["is_correct", "feedback"],
  additionalProperties: false,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { correctAnswer, userAnswer, question } = await req.json();

    console.log("check-answer payload:", {
      question,
      correctAnswer,
      userAnswer,
    });

    const rawUserAnswer = (userAnswer ?? "").trim();
    const normalizedAnswer = rawUserAnswer.toLowerCase();
    const meaninglessAnswers = new Set([
      "",
      "не знаю",
      "не знаю.",
      "не знаю!",
      "не знаю?",
      "не помню",
      "не уверен",
      "не уверен.",
      "не уверен?",
      "хз",
      "хз.",
      "нет",
      "??",
    ]);

    if (meaninglessAnswers.has(normalizedAnswer)) {
      console.log("check-answer early reject: meaningless response");
      return new Response(
        JSON.stringify({
          isCorrect: false,
          feedback: "Ответ не содержит информации — попробуйте объяснить мысль своими словами.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const prompt = `Вопрос: ${question ?? "не указан"}
Правильный ответ: ${correctAnswer}
Ответ пользователя: ${userAnswer}

Определи, достаточно ли пользовательский ответ раскрывает правильный смысл. Не придирайся к формулировкам, главное — верная идея.`;

    console.log("Checking answer with LM Studio...");

    const response = await fetch(`${LM_STUDIO_BASE_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: LM_STUDIO_MODEL,
        messages: [
          { 
            role: "system", 
            content: "Ты — строгий проверяющий учитель. Если ответ не совпадает по смыслу с правильным, содержит бессмыслицу или признание незнания, is_correct ДОЛЖЕН быть false. Всегда объясняй кратко, почему решение верное или нет. Отвечай строго JSON-объектом с полями is_correct (boolean), feedback (string) и optional reasoning." 
          },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "answer_evaluation",
            schema: EVALUATION_SCHEMA,
            strict: true,
          }
        },
        temperature: 0.2,
        max_tokens: 200,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("LM Studio API error:", response.status, errorText);
      throw new Error(`LM Studio API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "{}";

    console.log("LM Studio check response:", content);

    let evaluation;
    try {
      evaluation = JSON.parse(content);
    } catch (parseError) {
      console.error("Failed to parse evaluation JSON", parseError);
      throw new Error("Failed to parse LLM evaluation JSON");
    }

    const isCorrect = Boolean(evaluation?.is_correct);
    const feedback = evaluation?.feedback ?? "";
    const reasoning = evaluation?.reasoning;

    console.log("check-answer verdict:", {
      question,
      correctAnswer,
      userAnswer,
      isCorrect,
      feedback,
      reasoning,
    });

    return new Response(
      JSON.stringify({ isCorrect, feedback: feedback || reasoning || "" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in check-answer:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        details: "Make sure LM Studio is running on http://localhost:1234",
        isCorrect: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
