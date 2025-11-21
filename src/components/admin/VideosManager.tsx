import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Edit } from "lucide-react";
import { toast } from "sonner";

interface Video {
  id: string;
  title: string;
  youtube_url: string;
  preview_url: string;
  price: number;
  theme_id: string | null;
}

interface Theme {
  id: string;
  name: string;
}

const VideosManager = () => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    youtube_url: "",
    preview_url: "",
    price: 0,
    theme_id: "",
  });

  useEffect(() => {
    fetchVideos();
    fetchThemes();
  }, []);

  const fetchVideos = async () => {
    const { data } = await supabase.from("videos").select("*").order("created_at");
    setVideos(data || []);
  };

  const fetchThemes = async () => {
    const { data } = await supabase.from("themes").select("id, name");
    setThemes(data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      ...formData,
      theme_id: formData.theme_id || null,
    };

    if (editingId) {
      const { error } = await supabase
        .from("videos")
        .update(payload)
        .eq("id", editingId);

      if (error) {
        toast.error("Ошибка обновления");
        return;
      }
      toast.success("Видео обновлено");
    } else {
      const { error } = await supabase.from("videos").insert([payload]);

      if (error) {
        toast.error("Ошибка создания");
        return;
      }
      toast.success("Видео создано");
    }

    setFormData({
      title: "",
      youtube_url: "",
      preview_url: "",
      price: 0,
      theme_id: "",
    });
    setEditingId(null);
    fetchVideos();
  };

  const handleEdit = (video: Video) => {
    setFormData({
      title: video.title,
      youtube_url: video.youtube_url,
      preview_url: video.preview_url || "",
      price: video.price,
      theme_id: video.theme_id || "",
    });
    setEditingId(video.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Удалить видео?")) return;

    const { error } = await supabase.from("videos").delete().eq("id", id);

    if (error) {
      toast.error("Ошибка удаления");
      return;
    }

    toast.success("Видео удалено");
    fetchVideos();
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">
          {editingId ? "Редактировать видео" : "Добавить видео"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="title">Название</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="youtube_url">YouTube ID</Label>
            <Input
              id="youtube_url"
              value={formData.youtube_url}
              onChange={(e) =>
                setFormData({ ...formData, youtube_url: e.target.value })
              }
              placeholder="dQw4w9WgXcQ"
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              Только ID видео (не полная ссылка)
            </p>
          </div>

          <div>
            <Label htmlFor="preview_url">URL превью</Label>
            <Input
              id="preview_url"
              value={formData.preview_url}
              onChange={(e) =>
                setFormData({ ...formData, preview_url: e.target.value })
              }
              placeholder="https://img.youtube.com/vi/VIDEO_ID/maxresdefault.jpg"
            />
          </div>

          <div>
            <Label htmlFor="price">Цена (баллы)</Label>
            <Input
              id="price"
              type="number"
              min="0"
              value={formData.price}
              onChange={(e) =>
                setFormData({ ...formData, price: parseInt(e.target.value) || 0 })
              }
              required
            />
          </div>

          <div>
            <Label htmlFor="theme">Тема (необязательно)</Label>
            <Select
              value={formData.theme_id || "none"}
              onValueChange={(value) =>
                setFormData({
                  ...formData,
                  theme_id: value === "none" ? "" : value,
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Выберите тему" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Без темы</SelectItem>
                {themes.map((theme) => (
                  <SelectItem key={theme.id} value={theme.id}>
                    {theme.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              <Plus className="w-4 h-4 mr-2" />
              {editingId ? "Обновить" : "Создать"}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingId(null);
                  setFormData({
                    title: "",
                    youtube_url: "",
                    preview_url: "",
                    price: 0,
                    theme_id: "",
                  });
                }}
              >
                Отмена
              </Button>
            )}
          </div>
        </form>
      </Card>

      <div className="grid gap-4">
        {videos.map((video) => (
          <Card key={video.id} className="p-4">
            <div className="flex items-start gap-4">
              <img
                src={video.preview_url || "/placeholder.svg"}
                alt={video.title}
                className="w-24 h-16 object-cover rounded"
              />
              <div className="flex-1">
                <h3 className="font-semibold">{video.title}</h3>
                <p className="text-sm text-muted-foreground">
                  Цена: {video.price === 0 ? "Бесплатно" : `${video.price} баллов`}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleEdit(video)}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(video.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default VideosManager;
