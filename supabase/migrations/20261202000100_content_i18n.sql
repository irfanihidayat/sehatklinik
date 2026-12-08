-- Konten dua bahasa (Indonesia + English) untuk website publik.
-- Kolom *_en opsional: bila kosong, website versi English menampilkan teks Bahasa Indonesia.
-- Setting JSON (home.hero, clinic.profile, home.highlights, seo.default) memakai field ...En
-- di dalam value_json, jadi tidak perlu kolom baru.

alter table public.services
  add column name_en text check (name_en is null or char_length(name_en) <= 120),
  add column description_en text check (description_en is null or char_length(description_en) <= 4000);

alter table public.doctors
  add column specialty_en text check (specialty_en is null or char_length(specialty_en) <= 120),
  add column bio_en text check (bio_en is null or char_length(bio_en) <= 4000);

alter table public.faqs
  add column question_en text check (question_en is null or char_length(question_en) <= 300),
  add column answer_en text check (answer_en is null or char_length(answer_en) <= 4000);

alter table public.site_pages
  add column title_en text check (title_en is null or char_length(title_en) <= 200),
  add column content_json_en jsonb,
  add column meta_title_en text check (meta_title_en is null or char_length(meta_title_en) <= 70),
  add column meta_description_en text check (meta_description_en is null or char_length(meta_description_en) <= 170);
