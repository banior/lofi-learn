import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Lock, Check } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface Video {
  id: string;
  title: string;
  preview_url: string;
  price: number;
}

const Shop = () => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [userPoints, setUserPoints] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }

    // Fetch user points
    const { data: profile } = await supabase
      .from("profiles")
      .select("points")
      .eq("id", user.id)
      .single();

    if (profile) setUserPoints(profile.points);

    // Fetch unlocked videos
    const { data: unlocked } = await supabase
      .from("user_videos")
      .select("video_id")
      .eq("user_id", user.id);

    setUnlockedIds(unlocked?.map((v) => v.video_id) || []);

    // Fetch all videos
    const { data: allVideos } = await supabase
      .from("videos")
      .select("*")
      .order("price");

    setVideos(allVideos || []);
  };

  const buyVideo = async (videoId: string, price: number) => {
    if (price > userPoints) {
      toast.error("Недостаточно баллов");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Unlock video
    const { error: unlockError } = await supabase
      .from("user_videos")
      .insert({ user_id: user.id, video_id: videoId });

    if (unlockError) {
      console.error("Unlock video error:", unlockError);
      toast.error(unlockError.message || "Ошибка покупки");
      return;
    }

    // Update points
    const { error: pointsError } = await supabase
      .from("profiles")
      .update({ points: userPoints - price })
      .eq("id", user.id);

    if (pointsError) {
      console.error("Update points error:", pointsError);
      toast.error(pointsError.message || "Ошибка обновления баллов");
      return;
    }

    toast.success("Видео разблокировано!");
    fetchData();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-2">
            <span className="font-semibold">{userPoints}</span>
            <span className="text-sm text-muted-foreground">баллов</span>
          </div>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="pt-20 pb-8 px-4 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mb-6"
        >
          <h1 className="text-3xl font-bold mb-2">Магазин видео</h1>
          <p className="text-muted-foreground">
            Разблокируй новые фоны для обучения
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((video, index) => {
            const isUnlocked = unlockedIds.includes(video.id);
            const canAfford = userPoints >= video.price;

            return (
              <motion.div
                key={video.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="glass rounded-2xl overflow-hidden border border-border"
              >
                <div className="relative aspect-video bg-muted">
                  <img
                    src={video.preview_url || "/placeholder.svg"}
                    alt={video.title}
                    className="w-full h-full object-cover"
                  />
                  {isUnlocked && (
                    <div className="absolute top-2 right-2 bg-secondary/90 rounded-full p-2">
                      <Check className="w-4 h-4 text-secondary-foreground" />
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="font-semibold mb-2">{video.title}</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold text-accent">
                      {video.price === 0 ? "Бесплатно" : `${video.price} баллов`}
                    </span>
                    {!isUnlocked ? (
                      <Button
                        onClick={() => buyVideo(video.id, video.price)}
                        disabled={!canAfford || video.price === 0}
                        size="sm"
                        className="bg-gradient-to-r from-primary to-secondary"
                      >
                        <Lock className="w-3 h-3 mr-1" />
                        Купить
                      </Button>
                    ) : (
                      <span className="text-sm text-secondary font-medium">
                        Разблокировано
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Shop;
