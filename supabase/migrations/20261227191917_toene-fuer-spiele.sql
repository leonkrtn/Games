-- toene-fuer-spiele
-- Neben Bildern dürfen Spiele auch Tonaufnahmen hochladen (Sträwkcür: rückwärts gesprochene Sätze).
-- Der Browser schickt sie immer als WAV, das spielt jedes Handy ab.

alter table public.uploads drop constraint if exists uploads_type_check;
alter table public.uploads
  add constraint uploads_type_check check (type in ('image/jpeg', 'image/png', 'image/webp', 'audio/wav'));
