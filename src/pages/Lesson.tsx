import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface Task {
  question: string;
  type: "multiple" | "open";
  options?: string[];
  correct_answer: string;
  explanation: string;
}

interface Lesson {
  theory: string;
  tasks: Task[];
}

interface LessonVideo {
  id: string;
  title: string;
  youtube_url: string;
}

const Lesson = () => {
  const { themeId } = useParams();
  const navigate = useNavigate();
  const [userRequest, setUserRequest] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(-1);
  const [userAnswer, setUserAnswer] = useState("");
  const [showExplanation, setShowExplanation] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [loading, setLoading] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [themeName, setThemeName] = useState("");
  const [availableVideos, setAvailableVideos] = useState<LessonVideo[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
    loadAvailableVideos();
    fetchTheme();
  }, [themeId]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
    }
  };

  const fetchTheme = async () => {
    const { data } = await supabase
      .from("themes")
      .select("name")
      .eq("id", themeId)
      .single();
    
    if (data) setThemeName(data.name);
  };

  const loadAvailableVideos = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: unlockedVideos } = await supabase
      .from("user_videos")
      .select("video_id")
      .eq("user_id", user.id);

    const unlockedIds = unlockedVideos?.map((v) => v.video_id) || [];

    const accessible: LessonVideo[] = [];

    const { data: freeVideos } = await supabase
      .from("videos")
      .select("id, title, youtube_url")
      .eq("price", 0);

    if (freeVideos) accessible.push(...freeVideos);

    if (unlockedIds.length > 0) {
      const { data: unlockedVideoData } = await supabase
        .from("videos")
        .select("id, title, youtube_url")
        .in("id", unlockedIds);

      if (unlockedVideoData) accessible.push(...unlockedVideoData);
    }

    const uniqueVideos = Array.from(
      new Map(accessible.map((video) => [video.id, video])).values()
    );

    setAvailableVideos(uniqueVideos);

    const nextVideo =
      (selectedVideoId && uniqueVideos.find((v) => v.id === selectedVideoId)) ||
      uniqueVideos[0];

    if (nextVideo) {
      setSelectedVideoId(nextVideo.id);
      setVideoUrl(nextVideo.youtube_url);
    } else {
      setSelectedVideoId(null);
      setVideoUrl("");
    }
  };

  const handleVideoSelection = (videoId: string) => {
    setSelectedVideoId(videoId);
    const selected = availableVideos.find((video) => video.id === videoId);
    if (selected) {
      setVideoUrl(selected.youtube_url);
    }
  };

  const startLesson = async () => {
    if (!userRequest.trim()) {
      toast.error("Напишите, что хотите изучить");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-lesson", {
        body: { 
          themeId,
          themeName,
          userRequest 
        },
      });

      if (error) throw error;

      setLesson(data.lesson);
      setCurrentTaskIndex(-1); // Start with theory
      setEarnedPoints(0);
      toast.success("Урок создан!");
    } catch (error: any) {
      toast.error(error.message || "Ошибка создания урока");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async () => {
    if (!lesson || currentTaskIndex >= lesson.tasks.length) return;

    const task = lesson.tasks[currentTaskIndex];
    let correct = false;

    if (task.type === "multiple") {
      correct = userAnswer === task.correct_answer;
    } else {
      // Check with LLM
      setLoading(true);
      try {
        const { data } = await supabase.functions.invoke("check-answer", {
          body: {
            correctAnswer: task.correct_answer,
            userAnswer,
            question: task.question,
          },
        });
        correct = data?.isCorrect || false;
      } catch (error) {
        toast.error("Ошибка проверки ответа");
      } finally {
        setLoading(false);
      }
    }

    setIsCorrect(correct);
    setShowExplanation(true);
    
    if (correct) {
      setEarnedPoints(prev => prev + 10);
    }
  };

  const nextTask = () => {
    if (!lesson) return;

    if (currentTaskIndex + 1 >= lesson.tasks.length) {
      // Lesson complete
      completeLesson();
      return;
    }

    setCurrentTaskIndex(prev => prev + 1);
    setUserAnswer("");
    setShowExplanation(false);
    setIsCorrect(false);
  };

  const completeLesson = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Update user points
    const { data: profile } = await supabase
      .from("profiles")
      .select("points")
      .eq("id", user.id)
      .single();

    if (profile) {
      await supabase
        .from("profiles")
        .update({ points: profile.points + earnedPoints })
        .eq("id", user.id);
    }

    toast.success(`Урок завершён! +${earnedPoints} баллов`);
    navigate("/");
  };

  const currentTask = lesson && currentTaskIndex >= 0 
    ? lesson.tasks[currentTaskIndex] 
    : null;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Video Background */}
      {videoUrl && (
        <div className="fixed inset-0 z-0">
          <iframe
            src={`https://www.youtube.com/embed/${videoUrl}?autoplay=1&mute=${isVideoMuted ? 1 : 0}&loop=1&playlist=${videoUrl}&controls=0&showinfo=0&modestbranding=1`}
            className="w-full h-full object-cover"
            allow="autoplay; encrypted-media"
            style={{ pointerEvents: "none" }}
          />
          <div className="absolute inset-0 bg-background/60" />
        </div>
      )}

      {(videoUrl || availableVideos.length > 0) && (
        <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 items-end">
          {availableVideos.length > 0 && (
            <Select
              value={selectedVideoId ?? undefined}
              onValueChange={handleVideoSelection}
            >
              <SelectTrigger className="glass w-64 justify-between">
                <SelectValue placeholder="Выберите видео" />
              </SelectTrigger>
              <SelectContent>
                {availableVideos.map((video) => (
                  <SelectItem key={video.id} value={video.id}>
                    {video.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {videoUrl && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsVideoMuted((prev) => !prev)}
              className="glass gap-2"
            >
              {isVideoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {isVideoMuted ? "Включить звук" : "Выключить звук"}
            </Button>
          )}
        </div>
      )}

      {/* Back Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate("/")}
        className="fixed top-4 left-4 z-50 glass"
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>

      {/* Lesson Overlay */}
      <div className="fixed bottom-0 left-0 right-0 z-40">
        <div className="max-w-lg mx-auto p-4">
          <motion.div
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            className="overlay rounded-3xl p-6 border border-border max-h-[80vh] md:max-h-[85vh] overflow-y-auto"
          >
            <AnimatePresence mode="wait">
              {!lesson ? (
                <motion.div
                  key="input"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-semibold">Что хочешь изучить?</h2>
                  </div>
                  <Input
                    placeholder="Например: хочу изучить дроби"
                    value={userRequest}
                    onChange={(e) => setUserRequest(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && startLesson()}
                  />
                  <Button
                    onClick={startLesson}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-primary to-secondary"
                  >
                    {loading ? "Создаю урок..." : "Начать"}
                    <Send className="w-4 h-4 ml-2" />
                  </Button>
                </motion.div>
              ) : currentTaskIndex === -1 ? (
                <motion.div
                  key="theory"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  <h3 className="text-lg font-semibold text-primary">Теория</h3>
                  <p className="text-foreground leading-relaxed">{lesson.theory}</p>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setCurrentTaskIndex(0)}
                      className="flex-1 bg-gradient-to-r from-primary to-secondary"
                    >
                      Начать задачи
                    </Button>
                    <Button
                      onClick={() => setCurrentTaskIndex(0)}
                      variant="ghost"
                    >
                      Пропустить
                    </Button>
                  </div>
                </motion.div>
              ) : currentTask && !showExplanation ? (
                <motion.div
                  key={`task-${currentTaskIndex}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm text-muted-foreground">
                      Задача {currentTaskIndex + 1} / {lesson.tasks.length}
                    </h3>
                    <span className="text-sm font-semibold text-accent">
                      +{earnedPoints} баллов
                    </span>
                  </div>
                  <p className="text-2xl font-semibold leading-relaxed">
                    {currentTask.question}
                  </p>

                  {currentTask.type === "multiple" && currentTask.options ? (
                    <div className="space-y-2">
                      {currentTask.options.map((option, index) => (
                        <Button
                          key={`${option}-${index}`}
                          onClick={() => setUserAnswer(option)}
                          variant={userAnswer === option ? "default" : "outline"}
                          className="w-full justify-start"
                        >
                          {option}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <Textarea
                      placeholder="Ваш развернутый ответ..."
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      rows={6}
                      className="text-lg"
                    />
                  )}

                  <Button
                    onClick={handleAnswer}
                    disabled={!userAnswer || loading}
                    className="w-full bg-gradient-to-r from-primary to-secondary"
                  >
                    {loading ? "Проверяю..." : "Ответить"}
                  </Button>
                </motion.div>
              ) : showExplanation && currentTask ? (
                <motion.div
                  key="explanation"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-4"
                >
                  <div
                    className={`text-center p-4 rounded-2xl ${
                      isCorrect
                        ? "bg-secondary/20 border border-secondary"
                        : "bg-destructive/20 border border-destructive"
                    }`}
                  >
                    <p className="text-lg font-semibold">
                      {isCorrect ? "Правильно! 🎉" : "Неправильно 😔"}
                    </p>
                    {isCorrect && <p className="text-sm mt-1">+10 баллов</p>}
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Разбор:</h4>
                    <p className="text-muted-foreground">{currentTask.explanation}</p>
                  </div>

                  <Button
                    onClick={nextTask}
                    className="w-full bg-gradient-to-r from-primary to-secondary"
                  >
                    {currentTaskIndex + 1 >= lesson.tasks.length
                      ? "Завершить урок"
                      : "Следующая задача"}
                  </Button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Lesson;
