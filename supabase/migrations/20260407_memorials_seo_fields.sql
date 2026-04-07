alter table if exists public.memorials
  add column if not exists seo_title text,
  add column if not exists seo_description text;
