-- Increase starting points and ensure admin user exists
ALTER TABLE public.profiles
  ALTER COLUMN points SET DEFAULT 200;

UPDATE public.profiles
SET points = 200
WHERE points < 200;

-- Admin account is created by signing up through the app with admin@admin.com.
-- The handle_new_user trigger will automatically assign role = 'admin'.
