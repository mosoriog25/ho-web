-- H&O: bucket privado para fotos de cotización y lectura solo para personal.
-- Ejecutar DESPUÉS de 0001_ho_core.sql (usa public.is_staff()). Idempotente: se puede repetir sin daño.
--
-- * Bucket PRIVADO, solo JPEG (el navegador ya comprime a JPEG), máx. 2 MB por foto.
-- * Sin política de INSERT para nadie: las subidas las hace el navegador con una URL firmada de subida
--   emitida por el servidor (service role). El personal solo LEE (y el servidor entrega URLs firmadas de lectura).
-- * El público (anon) no tiene ninguna política sobre storage.objects.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quote-photos', 'quote-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg'];

drop policy if exists "staff read quote photos" on storage.objects;
create policy "staff read quote photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'quote-photos' and public.is_staff());

commit;
