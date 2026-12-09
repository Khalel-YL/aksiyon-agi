-- Paket 22: Canli Veritabani Guvenlik Sertlestirmesi ve Hesap Silme RPC'si
-- 1) telefon_son10_normalize fonksiyonuna SET search_path = public eklenir.
-- 2) anon rolune acik kalan 15 SECURITY DEFINER fonksiyondan PUBLIC/anon EXECUTE yetkisi kaldirilir.
-- 3) Google Play uyumlu cift onayli hesabimi_sil(p_onay_metni) RPC'si eklenir.

-- 1. Search Path Sertlestirmesi
CREATE OR REPLACE FUNCTION public.telefon_son10_normalize(p_telefon text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT right(regexp_replace(coalesce(p_telefon, ''), '[^0-9]', '', 'g'), 10);
$$;

-- 2. Anon Role Acik SECURITY DEFINER Fonksiyonlarinin Kapatilmasi
-- Trigger fonksiyonlari (yalnizca trigger baglami)
REVOKE ALL ON FUNCTION public.kartlar_butunluk_koruma() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.panel_uyelik_yetki_koruma() FROM PUBLIC, anon, authenticated;

-- Yalnizca giris yapmis (authenticated) kullanicilarin cagirabilecegi RPC'ler
DO $$
DECLARE
  v_imzalar text[] := ARRAY[
    'public.dis_baglanti_oto_eslestir()',
    'public.evrensel_kart_olustur(uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text, uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean, jsonb, integer, timestamp with time zone, uuid, boolean, text, boolean, timestamp with time zone, text, text, text, text)',
    'public.hiyerarsik_alt_panellerimi_getir(uuid)',
    'public.kart_eklerini_listele(uuid)',
    'public.kart_hatirlatma_ertele(uuid, timestamp with time zone)',
    'public.kart_sablonlarimi_getir(text, uuid)',
    'public.kart_sablonu_kaydet(text, uuid, text, text, text, text, text, jsonb, jsonb, boolean, integer)',
    'public.kart_sablonu_sil(uuid)',
    'public.kart_sonraki_takip_guncelle(uuid, timestamp with time zone, text, text)',
    'public.kullanici_golge_baglantilari_eslestir()',
    'public.kurumsal_finans_detay_getir(uuid, integer, boolean)',
    'public.kurumsal_finans_ozeti_getir(uuid, integer, boolean)',
    'public.misafir_gecmis_kartlarimi_eslestir()'
  ];
  v_imza text;
BEGIN
  FOREACH v_imza IN ARRAY v_imzalar LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', v_imza);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', v_imza);
  END LOOP;
END $$;

-- 3. Google Play Uyumlu Cift Onayli Hesap Silme / Kapatma RPC'si
CREATE OR REPLACE FUNCTION public.hesabimi_sil(p_onay_metni text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Push tokenlarini kaldir
  DELETE FROM public.kullanici_push_tokenlari
  WHERE kullanici_id = v_uid;

  -- Kisisel davetleri pasife cek ve bireysel baglantilari temizle
  UPDATE public.personal_invites
  SET is_active = false
  WHERE creator_id = v_auth_uid
    AND is_active = true;

  DELETE FROM public.personal_connections
  WHERE requester_id = v_auth_uid
     OR addressee_id = v_auth_uid;

  -- Kullanici olusturdugu kisisel sablonlari sil
  DELETE FROM public.kart_sablonlari
  WHERE olusturan_id = v_uid
    AND panel_id IS NULL;

  -- Aktif panel uyeliklerini sonlandir
  UPDATE public.panel_uyelikleri
  SET ayrilma_tarihi = now()
  WHERE kullanici_id = v_uid
    AND ayrilma_tarihi IS NULL;

  -- Kullanici profilini KVKK uyumlu sekilde anonimlestir ve kapat
  UPDATE public.kullanicilar
  SET
    aktif_mi = false,
    ad_soyad = 'Silinmiş Kullanıcı',
    telefon_e164 = 'silindi_' || v_uid::text,
    kvkk_silindi_tarih = now(),
    guncellenme_tarihi = now()
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'ok', true,
    'silinen_kullanici_id', v_uid,
    'silinme_tarihi', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.hesabimi_sil(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hesabimi_sil(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
