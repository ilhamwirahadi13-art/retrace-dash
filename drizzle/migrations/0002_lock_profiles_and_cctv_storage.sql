DROP POLICY IF EXISTS "Semua pengguna masuk dapat melihat profil" ON public.profiles;
CREATE POLICY "Pengguna melihat profil sendiri" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY IF EXISTS "Lihat video cctv" ON storage.objects;
DROP POLICY IF EXISTS "Unggah video cctv" ON storage.objects;