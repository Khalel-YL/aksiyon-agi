-- Paket 24A: SMS'e Hazır E-posta/Şifre Kimlik Mimarisi, Numara Gaspı Koruması ve Gerçek Hesap Silme
-- Idempotent migration (güvenle tekrar çalıştırılabilir)

-- 1. public.kullanicilar genişletmesi & nullable/FK güvenliği
ALTER TABLE public.kullanicilar
  ADD COLUMN IF NOT EXISTS eposta text,
  ADD COLUMN IF NOT EXISTS telefon_dogrulandi_mi boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auth_yontemi text NOT NULL DEFAULT 'eposta';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'kullanicilar_auth_yontemi_check'
      AND conrelid = 'public.kullanicilar'::regclass
  ) THEN
    ALTER TABLE public.kullanicilar
      ADD CONSTRAINT kullanicilar_auth_yontemi_check
      CHECK (auth_yontemi IN ('eposta', 'sms_otp'));
  END IF;
END $$;

ALTER TABLE public.kullanicilar
  ALTER COLUMN auth_user_id DROP NOT NULL;

ALTER TABLE public.kullanicilar
  ALTER COLUMN telefon_e164 DROP NOT NULL;

UPDATE public.kullanicilar
SET telefon_e164 = NULL
WHERE btrim(COALESCE(telefon_e164, '')) = '';

DO $$
DECLARE
  v_fk_name text;
BEGIN
  FOR v_fk_name IN
    SELECT con.conname
    FROM pg_constraint con
    WHERE con.conrelid = 'public.kullanicilar'::regclass
      AND con.contype = 'f'
      AND con.confrelid = 'auth.users'::regclass
  LOOP
    EXECUTE format('ALTER TABLE public.kullanicilar DROP CONSTRAINT IF EXISTS %I', v_fk_name);
  END LOOP;

  ALTER TABLE public.kullanicilar
    ADD CONSTRAINT kullanicilar_auth_user_id_fkey
    FOREIGN KEY (auth_user_id)
    REFERENCES auth.users(id)
    ON DELETE SET NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_kullanicilar_eposta_lower
  ON public.kullanicilar (lower(eposta))
  WHERE eposta IS NOT NULL;

-- 2. Numara Gaspı Koruması: Doğrulanmamış telefon ile misafir kart eşleştirmesi kapatılır
CREATE OR REPLACE FUNCTION public.misafir_gecmis_kartlarimi_eslestir()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_uid uuid;
  v_telefon text;
  v_tel_dogrulandi boolean := false;
  v_tel_norm text;
  v_eslesen_idler uuid[] := ARRAY[]::uuid[];
  v_kart_id uuid;
BEGIN
  IF v_auth_uid IS NULL THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  SELECT k.id, k.telefon_e164, k.telefon_dogrulandi_mi
  INTO v_uid, v_telefon, v_tel_dogrulandi
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_auth_uid
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL OR COALESCE(v_tel_dogrulandi, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  IF NULLIF(btrim(COALESCE(v_telefon, '')), '') IS NULL THEN
    SELECT u.phone
    INTO v_telefon
    FROM auth.users u
    WHERE u.id = v_auth_uid
    LIMIT 1;
  END IF;

  v_tel_norm := public.telefon_son10_normalize(v_telefon);
  IF v_tel_norm IS NULL THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  FOR v_kart_id IN
    UPDATE public.kartlar k
    SET hedef_kullanici_id = v_uid,
        guncellenme_tarihi = now()
    WHERE k.hedef_kullanici_id IS NULL
      AND k.gonderen_kullanici_id <> v_uid
      AND k.misafir_alici_telefon IS NOT NULL
      AND public.telefon_son10_normalize(k.misafir_alici_telefon) = v_tel_norm
    RETURNING k.id
  LOOP
    v_eslesen_idler := array_append(v_eslesen_idler, v_kart_id);
    BEGIN
      INSERT INTO public.kayit_hareketleri (
        kart_id,
        yapan_kullanici_id,
        kanal,
        aksiyon_etiketi,
        aciklama_notu,
        onay_gerektirir_mi,
        karsi_onay_durumu
      )
      VALUES (
        v_kart_id,
        v_uid,
        'mobil',
        'misafir_hesap_eslesti',
        'Geçmiş misafir web kartı doğrulanmış telefon numarası ile kullanıcı hesabına bağlandı.',
        false,
        'gerekmiyor'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'eslesen_adet', COALESCE(array_length(v_eslesen_idler, 1), 0),
    'kart_idler', to_jsonb(v_eslesen_idler)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.misafir_gecmis_kartlarimi_eslestir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.misafir_gecmis_kartlarimi_eslestir() TO authenticated;

-- 3. hesabimi_sil: eposta ve telefon_dogrulandi_mi alanlarını da sıfırlar
CREATE OR REPLACE FUNCTION public.hesabimi_sil(p_onay_metni text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_uid uuid;
  v_temiz_onay text;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.' USING ERRCODE = '42501';
  END IF;

  v_temiz_onay := upper(btrim(coalesce(p_onay_metni, '')));
  IF v_temiz_onay NOT IN ('SIL', 'SİL') THEN
    RAISE EXCEPTION 'Hesap silme onayı için SİL yazmalısınız.' USING ERRCODE = '22023';
  END IF;

  SELECT k.id
  INTO v_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_auth_uid
    AND k.aktif_mi = true
  FOR UPDATE;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.kullanici_push_tokenlari
  WHERE kullanici_id = v_uid;

  UPDATE public.personal_invites
  SET is_active = false
  WHERE creator_id = v_auth_uid
    AND is_active = true;

  DELETE FROM public.personal_connections
  WHERE requester_id = v_auth_uid
     OR addressee_id = v_auth_uid;

  DELETE FROM public.kart_sablonlari
  WHERE olusturan_id = v_uid
    AND panel_id IS NULL;

  UPDATE public.panel_uyelikleri
  SET ayrilma_tarihi = now()
  WHERE kullanici_id = v_uid
    AND ayrilma_tarihi IS NULL;

  UPDATE public.kullanicilar
  SET
    aktif_mi = false,
    ad_soyad = 'Silinmiş Kullanıcı',
    telefon_e164 = 'silindi_' || v_uid::text,
    eposta = NULL,
    telefon_dogrulandi_mi = false,
    kvkk_silindi_tarih = now(),
    guncellenme_tarihi = now()
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'ok', true,
    'silinen_kullanici_id', v_uid,
    'silinme_tarihi', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.hesabimi_sil(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hesabimi_sil(text) TO authenticated;

-- 4. e2e_test_kaydi_temizle: silinen geçici E2E kullanıcı satırını güvenli doğrulayıp temizleme dalı
CREATE OR REPLACE FUNCTION public.e2e_test_kaydi_temizle(p_tablo text, p_kayit_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_var boolean := false;
  v_silinen integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  IF p_tablo = 'kartlar' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.kartlar k
      WHERE k.id = p_kayit_id
        AND k.gonderen_kullanici_id = v_uid
        AND k.baslik LIKE '[E2E-TEST]%'
    )
    INTO v_var;

    IF NOT v_var THEN
      RETURN false;
    END IF;

    BEGIN
      DELETE FROM public.kayit_hareketleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_katilimcilari WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_alt_maddeleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_katilim_notlari WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_ekleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    DELETE FROM public.kartlar k
    WHERE k.id = p_kayit_id
      AND k.gonderen_kullanici_id = v_uid
      AND k.baslik LIKE '[E2E-TEST]%';
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSIF p_tablo = 'finans_hareketleri' THEN
    DELETE FROM public.finans_hareketleri fh
    WHERE fh.id = p_kayit_id
      AND COALESCE(fh.aciklama, '') LIKE '[E2E-TEST]%'
      AND EXISTS (
        SELECT 1
        FROM public.panel_uyelikleri pu
        WHERE pu.panel_id = fh.panel_id
          AND pu.kullanici_id = v_uid
          AND pu.ayrilma_tarihi IS NULL
          AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
      );
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSIF p_tablo = 'silinen_e2e_kullanici' THEN
    DELETE FROM public.kullanicilar k
    WHERE k.id = p_kayit_id
      AND k.aktif_mi = false
      AND k.auth_user_id IS NULL
      AND k.ad_soyad = 'Silinmiş Kullanıcı'
      AND k.eposta IS NULL
      AND k.telefon_dogrulandi_mi = false
      AND k.telefon_e164 = 'silindi_' || p_kayit_id::text
      AND k.kvkk_silindi_tarih >= now() - interval '15 minutes';
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSE
    RAISE EXCEPTION 'Desteklenmeyen temizlik hedefi: %', p_tablo;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.e2e_test_kaydi_temizle(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.e2e_test_kaydi_temizle(text, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
