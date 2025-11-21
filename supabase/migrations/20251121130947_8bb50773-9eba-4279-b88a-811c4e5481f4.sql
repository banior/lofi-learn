-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum for user roles
CREATE TYPE app_role AS ENUM ('user', 'admin');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  points INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Create themes table
CREATE TABLE public.themes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT NOT NULL DEFAULT '#8B5CF6',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;

-- Themes policies (public read, admin write)
CREATE POLICY "Anyone can view themes"
  ON public.themes FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage themes"
  ON public.themes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Create videos table
CREATE TABLE public.videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  youtube_url TEXT NOT NULL,
  preview_url TEXT,
  price INTEGER NOT NULL DEFAULT 0,
  theme_id UUID REFERENCES public.themes(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

-- Videos policies
CREATE POLICY "Anyone can view videos"
  ON public.videos FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage videos"
  ON public.videos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Create user_videos junction table (unlocked videos)
CREATE TABLE public.user_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, video_id)
);

ALTER TABLE public.user_videos ENABLE ROW LEVEL SECURITY;

-- User videos policies
CREATE POLICY "Users can view own unlocked videos"
  ON public.user_videos FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can unlock videos"
  ON public.user_videos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create lessons table
CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme_id UUID NOT NULL REFERENCES public.themes(id) ON DELETE CASCADE,
  user_request TEXT NOT NULL,
  generated_json JSONB NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  earned_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

-- Lessons policies
CREATE POLICY "Users can view own lessons"
  ON public.lessons FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create lessons"
  ON public.lessons FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own lessons"
  ON public.lessons FOR UPDATE
  USING (auth.uid() = user_id);

-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (
    NEW.id,
    NEW.email,
    CASE WHEN NEW.email = 'admin@admin.com' THEN 'admin'::app_role ELSE 'user'::app_role END
  );
  RETURN NEW;
END;
$$;

-- Trigger to create profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Insert default admin user will be created on first signup with admin@admin.com
-- Insert default themes
INSERT INTO public.themes (name, description, color) VALUES
  ('Математика', 'Изучайте математику от основ до сложных концепций', '#FF6B9D'),
  ('Физика', 'Погрузитесь в мир физических законов и явлений', '#4ECDC4'),
  ('Химия', 'Открывайте тайны химических реакций', '#95E1D3'),
  ('Биология', 'Исследуйте живую природу', '#A8E6CF'),
  ('История', 'Путешествуйте сквозь время', '#FFD93D'),
  ('Литература', 'Анализируйте великие произведения', '#C896FF');

-- Insert default free videos (10 videos with YouTube lofi study videos)
INSERT INTO public.videos (title, youtube_url, preview_url, price, theme_id) VALUES
  ('Lofi Study Session 1', 'dQw4w9WgXcQ', 'https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg', 0, (SELECT id FROM public.themes WHERE name = 'Математика' LIMIT 1)),
  ('Cozy Night Study', 'jfKfPfyJRdk', 'https://img.youtube.com/vi/jfKfPfyJRdk/maxresdefault.jpg', 0, (SELECT id FROM public.themes WHERE name = 'Физика' LIMIT 1)),
  ('Rain Study Vibes', '5qap5aO4i9A', 'https://img.youtube.com/vi/5qap5aO4i9A/maxresdefault.jpg', 50, (SELECT id FROM public.themes WHERE name = 'Математика' LIMIT 1)),
  ('Cafe Ambience', 'lTRiuFIWV54', 'https://img.youtube.com/vi/lTRiuFIWV54/maxresdefault.jpg', 50, (SELECT id FROM public.themes WHERE name = 'Химия' LIMIT 1)),
  ('Ocean Waves Study', 'V-xpJRwes8I', 'https://img.youtube.com/vi/V-xpJRwes8I/maxresdefault.jpg', 80, (SELECT id FROM public.themes WHERE name = 'Биология' LIMIT 1)),
  ('Forest Study Time', 'DWcJFNfaw9c', 'https://img.youtube.com/vi/DWcJFNfaw9c/maxresdefault.jpg', 100, (SELECT id FROM public.themes WHERE name = 'История' LIMIT 1)),
  ('City Night Lights', 'bmVKaAV_7-A', 'https://img.youtube.com/vi/bmVKaAV_7-A/maxresdefault.jpg', 100, (SELECT id FROM public.themes WHERE name = 'Литература' LIMIT 1)),
  ('Zen Garden Study', 'M5QY2_8704o', 'https://img.youtube.com/vi/M5QY2_8704o/maxresdefault.jpg', 120, NULL),
  ('Snowfall Study', 'MEz909h47ow', 'https://img.youtube.com/vi/MEz909h47ow/maxresdefault.jpg', 150, NULL),
  ('Sunset Study Session', 'r7Ve8ExE-pc', 'https://img.youtube.com/vi/r7Ve8ExE-pc/maxresdefault.jpg', 200, NULL);