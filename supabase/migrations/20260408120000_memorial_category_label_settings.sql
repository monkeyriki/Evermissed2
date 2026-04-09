-- Default display labels for memorial types (human / pet). Values are editable under Admin → Platform settings.
-- Requires a UNIQUE constraint on platform_settings(key). If your table uses a different conflict target, adjust accordingly.

INSERT INTO public.platform_settings (key, value)
VALUES
  ('memorial_category_human_plural', 'Life Tributes'),
  ('memorial_category_pet_plural', 'Pet Tributes'),
  ('memorial_category_human_singular', 'Life Tribute'),
  ('memorial_category_pet_singular', 'Pet Tribute')
ON CONFLICT (key) DO NOTHING;
