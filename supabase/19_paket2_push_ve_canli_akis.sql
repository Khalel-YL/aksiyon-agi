-- ============================================================================
-- Paket 2: Çift Yönlü Push Bildirimleri (iOS + Android) ve Canlı Akış
-- Tamamen idempotenttir.
-- ============================================================================

-- 1) push_token_kaydet: Aynı cihazda hesap değişiminde eski aktif token'ı pasife çek
CREATE OR REPLACE FUNCTION public.push_token_kaydet(
  p_expo_push_token text,
  p_platform text DEFAULT NULL,
  p_cihaz_etiketi text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_token text;
  v_platform text;
  v_etiket text;
  v_kayit_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_kullanici_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  v_token := NULLIF(btrim(coalesce(p_expo_push_token, '')), '');
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'Geçerli bir Expo push token giriniz.';
  END IF;

  v_platform := NULLIF(lower(btrim(coalesce(p_platform, ''))), '');
  v_etiket := NULLIF(btrim(coalesce(p_cihaz_etiketi, '')), '');

  -- Aynı cihaz token'ı başka bir kullanıcıda aktif kalmışsa önce pasife çek
  UPDATE public.kullanici_push_tokenlari
  SET aktif = false,
      guncellenme_tarihi = now()
  WHERE expo_push_token = v_token
    AND kullanici_id <> v_kullanici_id
    AND aktif = true;

  INSERT INTO public.kullanici_push_tokenlari (
    kullanici_id,
    expo_push_token,
    platform,
    cihaz_etiketi,
    aktif,
    guncellenme_tarihi
  )
  VALUES (
    v_kullanici_id,
    v_token,
    v_platform,
    v_etiket,
    true,
    now()
  )
  ON CONFLICT (kullanici_id, expo_push_token)
  DO UPDATE SET
    platform = COALESCE(EXCLUDED.platform, public.kullanici_push_tokenlari.platform),
    cihaz_etiketi = COALESCE(EXCLUDED.cihaz_etiketi, public.kullanici_push_tokenlari.cihaz_etiketi),
    aktif = true,
    guncellenme_tarihi = now()
  RETURNING id INTO v_kayit_id;

  RETURN jsonb_build_object(
    'id', v_kayit_id,
    'kullanici_id', v_kullanici_id,
    'expo_push_token', v_token,
    'platform', v_platform,
    'aktif', true
  );
END;
$$;

-- 2) izole_kart_push_tokenlarini_getir: İzole kart taraflarının aktif push tokenları
DROP FUNCTION IF EXISTS public.izole_kart_push_tokenlarini_getir(uuid);

CREATE OR REPLACE FUNCTION public.izole_kart_push_tokenlarini_getir(
  p_card_id uuid
)
RETURNS TABLE(
  kullanici_id uuid,
  expo_push_token text,
  platform text,
  sessiz_saat_engelli boolean,
  sessiz_saat_aktif boolean,
  sessiz_baslangic text,
  sessiz_bitis text,
  hafta_sonu_sessiz boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_su_an_tr timestamp;
  v_su_an_saat time;
  v_hafta_sonu_mu boolean;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.private_cards c
    WHERE c.id = p_card_id
      AND (
        c.creator_id = v_auth_uid
        OR EXISTS (
          SELECT 1
          FROM public.private_card_members m
          WHERE m.card_id = c.id
            AND m.member_id = v_auth_uid
        )
      )
  ) THEN
    RAISE EXCEPTION 'Bu izole kart için bildirim alıcısı sorgulama yetkiniz yok.';
  END IF;

  v_su_an_tr := now() AT TIME ZONE 'Europe/Istanbul';
  v_su_an_saat := v_su_an_tr::time;
  v_hafta_sonu_mu := EXTRACT(ISODOW FROM v_su_an_tr) IN (6, 7);

  RETURN QUERY
  WITH hedef_auth_idler AS (
    SELECT c.creator_id AS auth_id
    FROM public.private_cards c
    WHERE c.id = p_card_id
      AND c.creator_id <> v_auth_uid
    UNION
    SELECT m.member_id AS auth_id
    FROM public.private_card_members m
    WHERE m.card_id = p_card_id
      AND m.member_id <> v_auth_uid
  ),
  filtrelenmis_alicilar AS (
    SELECT h.auth_id
    FROM hedef_auth_idler h
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.connection_privacy_controls cpc
      WHERE cpc.owner_id = h.auth_id
        AND cpc.target_id = v_auth_uid
        AND (
          cpc.visibility_mode = 'invisible'
          OR coalesce(cpc.mute_notifications, false) = true
        )
    )
  )
  SELECT
    ku.id AS kullanici_id,
    t.expo_push_token,
    t.platform,
    CASE
      WHEN coalesce(ku.sessiz_saat_aktif, false) = true AND (
        (coalesce(ku.hafta_sonu_sessiz, false) = true AND v_hafta_sonu_mu)
        OR (
          coalesce(ku.sessiz_baslangic, '22:00'::time) <> coalesce(ku.sessiz_bitis, '08:00'::time)
          AND (
            CASE
              WHEN coalesce(ku.sessiz_baslangic, '22:00'::time) < coalesce(ku.sessiz_bitis, '08:00'::time) THEN
                v_su_an_saat >= coalesce(ku.sessiz_baslangic, '22:00'::time)
                AND v_su_an_saat < coalesce(ku.sessiz_bitis, '08:00'::time)
              ELSE
                v_su_an_saat >= coalesce(ku.sessiz_baslangic, '22:00'::time)
                OR v_su_an_saat < coalesce(ku.sessiz_bitis, '08:00'::time)
            END
          )
        )
      ) THEN true
      ELSE false
    END AS sessiz_saat_engelli,
    coalesce(ku.sessiz_saat_aktif, false) AS sessiz_saat_aktif,
    to_char(coalesce(ku.sessiz_baslangic, '22:00'::time), 'HH24:MI') AS sessiz_baslangic,
    to_char(coalesce(ku.sessiz_bitis, '08:00'::time), 'HH24:MI') AS sessiz_bitis,
    coalesce(ku.hafta_sonu_sessiz, false) AS hafta_sonu_sessiz
  FROM filtrelenmis_alicilar fa
  INNER JOIN public.kullanicilar ku ON ku.auth_user_id = fa.auth_id AND ku.aktif_mi = true
  INNER JOIN public.kullanici_push_tokenlari t ON t.kullanici_id = ku.id
  WHERE t.aktif = true;
END;
$$;

REVOKE ALL ON FUNCTION public.push_token_kaydet(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.push_token_kaydet(text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.izole_kart_push_tokenlarini_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.izole_kart_push_tokenlarini_getir(uuid) TO authenticated;

-- 3) Realtime yayını: personal_connections
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'personal_connections'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.personal_connections;
  END IF;
END $$;
