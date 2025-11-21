import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Plus, Trash2, Edit } from "lucide-react";
import { toast } from "sonner";

interface Theme {
  id: string;
  name: string;
  description: string;
  color: string;
}

const ThemesManager = () => {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    color: "#8B5CF6",
  });

  useEffect(() => {
    fetchThemes();
  }, []);

  const fetchThemes = async () => {
    const { data } = await supabase.from("themes").select("*").order("created_at");
    setThemes(data || []);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingId) {
      const { error } = await supabase
        .from("themes")
        .update(formData)
        .eq("id", editingId);

      if (error) {
        toast.error("Ошибка обновления");
        return;
      }
      toast.success("Тема обновлена");
    } else {
      const { error } = await supabase.from("themes").insert([formData]);

      if (error) {
        toast.error("Ошибка создания");
        return;
      }
      toast.success("Тема создана");
    }

    setFormData({ name: "", description: "", color: "#8B5CF6" });
    setEditingId(null);
    fetchThemes();
  };

  const handleEdit = (theme: Theme) => {
    setFormData({
      name: theme.name,
      description: theme.description || "",
      color: theme.color,
    });
    setEditingId(theme.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Удалить тему?")) return;

    const { error } = await supabase.from("themes").delete().eq("id", id);

    if (error) {
      toast.error("Ошибка удаления");
      return;
    }

    toast.success("Тема удалена");
    fetchThemes();
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">
          {editingId ? "Редактировать тему" : "Создать тему"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Название</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="description">Описание</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={3}
            />
          </div>

          <div>
            <Label htmlFor="color">Цвет</Label>
            <div className="flex gap-2">
              <Input
                id="color"
                type="color"
                value={formData.color}
                onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                className="w-20 h-10"
              />
              <Input
                value={formData.color}
                onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                placeholder="#8B5CF6"
              />
            </div>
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
                  setFormData({ name: "", description: "", color: "#8B5CF6" });
                }}
              >
                Отмена
              </Button>
            )}
          </div>
        </form>
      </Card>

      <div className="grid gap-4">
        {themes.map((theme) => (
          <Card
            key={theme.id}
            className="p-4"
            style={{
              borderLeftColor: theme.color,
              borderLeftWidth: "4px",
            }}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-lg">{theme.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {theme.description}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleEdit(theme)}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(theme.id)}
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

export default ThemesManager;
