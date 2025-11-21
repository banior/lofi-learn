-- Helper function to check admin role without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  is_admin BOOLEAN;
BEGIN
  SELECT role = 'admin'
  INTO is_admin
  FROM public.profiles
  WHERE id = auth.uid();

  RETURN COALESCE(is_admin, FALSE);
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- Profiles policy update
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.is_admin());

-- Themes policy update
DROP POLICY IF EXISTS "Admins can manage themes" ON public.themes;
CREATE POLICY "Admins can manage themes"
  ON public.themes FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Videos policy update
DROP POLICY IF EXISTS "Admins can manage videos" ON public.videos;
CREATE POLICY "Admins can manage videos"
  ON public.videos FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
