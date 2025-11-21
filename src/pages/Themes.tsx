import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { User, ShoppingBag, LogOut } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface Theme {
  id: string;
  name: string;
  description: string;
  color: string;
}

interface Profile {
  points: number;
  role: string;
}

const Themes = () => {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    checkAuth();
    fetchThemes();
    fetchProfile();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
    }
  };

  const fetchThemes = async () => {
    const { data, error } = await supabase
      .from("themes")
      .select("*")
      .order("created_at");

    if (error) {
      toast.error("Ошибка загрузки тем");
      return;
    }
    setThemes(data || []);
    setLoading(false);
  };

  const fetchProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("points, role")
      .eq("id", user.id)
      .single();

    if (!error && data) {
      setProfile(data);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <User className="w-5 h-5 text-background" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">{profile?.points || 0}</span>
              <span className="text-sm text-muted-foreground">баллов</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/shop")}
            >
              <ShoppingBag className="w-5 h-5" />
            </Button>
            {profile?.role === "admin" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/admin")}
              >
                Админ
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Themes List */}
      <div className="pt-20 pb-8 px-4 max-w-lg mx-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mb-6"
        >
          <h1 className="text-3xl font-bold mb-2">Выбери тему</h1>
          <p className="text-muted-foreground">
            Начни своё lofi-путешествие в знаниях
          </p>
        </motion.div>

        <div className="space-y-4">
          {themes.map((theme, index) => (
            <motion.div
              key={theme.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => navigate(`/lesson/${theme.id}`)}
              className="glass rounded-2xl p-6 border border-border cursor-pointer hover:scale-[1.02] transition-transform"
              style={{
                borderLeftColor: theme.color,
                borderLeftWidth: "4px",
              }}
            >
              <h3 className="text-xl font-semibold mb-2">{theme.name}</h3>
              <p className="text-sm text-muted-foreground">
                {theme.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Themes;
