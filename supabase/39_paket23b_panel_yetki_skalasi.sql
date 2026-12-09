-- Paket 23B: 7 Kademeli Hibrit Kurumsal Panel Yetki Skalası & Canlı PostgreSQL Yetki Zorunluluğu

-- 1. ENUM & Tablo Şema Genişletmeleri
ALTER TYPE public.panel_rolu ADD VALUE IF NOT EXISTS 'yonetici';
ALTER TYPE public.panel_rolu ADD VALUE IF NOT EXISTS 'muhasebeci';
ALTER TYPE public.panel_rolu ADD VALUE IF NOT EXISTS 'ortak';
ALTER TYPE public.panel_rolu ADD VALUE IF NOT EXISTS 'personel';
ALTER TYPE public.panel_rolu ADD VALUE IF NOT EXISTS 'uye';

ALTER TABLE public.panel_uyelikleri
  ADD COLUMN IF NOT EXISTS ozel_yetkiler jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.panel_davet_talepleri
  DROP CONSTRAINT IF EXISTS panel_davet_talepleri_rol_check;

ALTER TABLE public.panel_davet_talepleri
  ADD CONSTRAINT panel_davet_talepleri_rol_check
  CHECK (
    rol = ANY (
      ARRAY[
        'yedek_sahip'::text,
        'yonetici'::text,
        'muhasebeci'::text,
        'saha_gorevlisi'::text,
        'katilimci'::text,
        'mali_musavir_denetci'::text
      ]
    )
  );

-- 2. Merkezi SQL Hibrit Yetki Motoru
CREATE OR REPLACE FUNCTION public.panel_yetkisi_var_mi(
  p_panel_id uuid,
  p_kullanici_id uuid,
  p_yetki text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_aktif_uid uuid;
  v_hedef_uid uuid;
  v_cagiran_rol text;
  v_rol text;
  v_ozel jsonb;
BEGIN
  IF p_panel_id IS NULL OR p_yetki IS NULL THEN
    RETURN false;
  END IF;

  IF p_yetki NOT IN (
    'kart_olustur',
    'toplu_dagitim',
    'teslimat_onayla',
    'kasa_gor',
    'kasa_yaz',
    'ters_kayit',
    'uye_yonet',
    'panel_ayar'
  ) THEN
    RETURN false;
  END IF;

  v_aktif_uid := public.aktif_kullanici_id();
  v_hedef_uid := COALESCE(p_kullanici_id, v_aktif_uid);

  IF v_hedef_uid IS NULL THEN
    RETURN false;
  END IF;

  -- Başka bir kullanıcının yetkisi soruluyorsa yalnızca aynı panelin yetkili yöneticisi sorgulayabilir
  IF auth.uid() IS NOT NULL AND v_hedef_uid IS DISTINCT FROM v_aktif_uid THEN
    IF v_aktif_uid IS NULL THEN
      RETURN false;
    END IF;

    SELECT pu.rol::text
    INTO v_cagiran_rol
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = p_panel_id
      AND pu.kullanici_id = v_aktif_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
    LIMIT 1;

    IF COALESCE(v_cagiran_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici', 'ortak') THEN
      RETURN false;
    END IF;
  END IF;

  SELECT
    pu.rol::text,
    COALESCE(pu.ozel_yetkiler, '{}'::jsonb)
  INTO v_rol, v_ozel
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_hedef_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol IS NULL THEN
    RETURN false;
  END IF;

  v_rol := CASE
    WHEN v_rol = 'ortak' THEN 'yedek_sahip'
    WHEN v_rol IN ('personel', 'uye') THEN 'katilimci'
    ELSE v_rol
  END;

  -- Patron / Kurucu: kilitli tam yetki
  IF v_rol = 'sahip' THEN
    RETURN true;
  END IF;

  -- Mali Müşavir / Denetçi: kilitli salt-okunur (override kabul etmez)
  IF v_rol = 'mali_musavir_denetci' THEN
    RETURN (p_yetki = 'kasa_gor');
  END IF;

  -- Kişiye özel izin override kontrolü
  IF v_ozel ? p_yetki AND jsonb_typeof(v_ozel -> p_yetki) = 'boolean' THEN
    RETURN (v_ozel ->> p_yetki)::boolean;
  END IF;

  -- 7 Hazır Rol Varsayılan Matrisi
  RETURN CASE v_rol
    WHEN 'yedek_sahip' THEN true
    WHEN 'yonetici' THEN p_yetki IN (
      'kart_olustur',
      'toplu_dagitim',
      'teslimat_onayla',
      'kasa_gor',
      'uye_yonet',
      'panel_ayar'
    )
    WHEN 'muhasebeci' THEN p_yetki IN (
      'kart_olustur',
      'toplu_dagitim',
      'teslimat_onayla',
      'kasa_gor',
      'kasa_yaz'
    )
    WHEN 'saha_gorevlisi' THEN p_yetki IN (
      'kart_olustur',
      'teslimat_onayla',
      'kasa_yaz'
    )
    WHEN 'katilimci' THEN p_yetki = 'kart_olustur'
    ELSE false
  END;
END;
$function$;

-- 3. İmza / Dönüş Tablosu Değişen 4 RPC (DROP + CREATE — Sıfır Duplicate Overload)
DROP FUNCTION IF EXISTS public.panel_uye_rol_guncelle(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.panel_uye_rol_guncelle(uuid, uuid, text, jsonb);

CREATE OR REPLACE FUNCTION public.panel_uye_rol_guncelle(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid,
  p_yeni_rol text,
  p_ozel_yetkiler jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_hedef_rol text;
  v_temiz_rol text;
  v_temiz_yetkiler jsonb := '{}'::jsonb;
  v_anahtar text;
  v_uye_rec public.panel_uyelikleri;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT k.id INTO v_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid() AND k.aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  v_temiz_rol := CASE
    WHEN COALESCE(p_yeni_rol, '') = 'ortak' THEN 'yedek_sahip'
    WHEN COALESCE(p_yeni_rol, '') IN ('personel', 'uye') THEN 'katilimci'
    ELSE COALESCE(btrim(p_yeni_rol), '')
  END;

  IF v_temiz_rol NOT IN (
    'yedek_sahip',
    'yonetici',
    'muhasebeci',
    'saha_gorevlisi',
    'katilimci',
    'mali_musavir_denetci'
  ) THEN
    RAISE EXCEPTION 'Geçersiz rol seçimi.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'uye_yonet') THEN
    RAISE EXCEPTION 'Üye rolü ve yetkilerini güncelleme yetkiniz yok.';
  END IF;

  SELECT CASE WHEN pu.rol::text = 'ortak' THEN 'yedek_sahip' ELSE pu.rol::text END
  INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  SELECT CASE WHEN pu.rol::text = 'ortak' THEN 'yedek_sahip' ELSE pu.rol::text END
  INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = p_hedef_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_hedef_rol IS NULL THEN
    RAISE EXCEPTION 'Üye bu panelde bulunamadı.';
  END IF;

  IF v_hedef_rol = 'sahip' THEN
    RAISE EXCEPTION 'Panel sahibinin rolü değiştirilemez.';
  END IF;

  IF v_benim_rol <> 'sahip' AND (v_temiz_rol = 'yedek_sahip' OR v_hedef_rol = 'yedek_sahip') THEN
    RAISE EXCEPTION 'Genel Müdür / Ortak rolü yalnızca Patron / Kurucu tarafından yönetilebilir.';
  END IF;

  IF v_temiz_rol = 'mali_musavir_denetci' THEN
    v_temiz_yetkiler := '{}'::jsonb;
  ELSIF p_ozel_yetkiler IS NOT NULL AND jsonb_typeof(p_ozel_yetkiler) = 'object' THEN
    FOREACH v_anahtar IN ARRAY ARRAY[
      'kart_olustur',
      'toplu_dagitim',
      'teslimat_onayla',
      'kasa_gor',
      'kasa_yaz',
      'ters_kayit',
      'uye_yonet',
      'panel_ayar'
    ] LOOP
      IF p_ozel_yetkiler ? v_anahtar AND jsonb_typeof(p_ozel_yetkiler -> v_anahtar) = 'boolean' THEN
        v_temiz_yetkiler := v_temiz_yetkiler || jsonb_build_object(v_anahtar, (p_ozel_yetkiler -> v_anahtar)::boolean);
      END IF;
    END LOOP;
  END IF;

  v_uye_rec := jsonb_populate_record(
    NULL::public.panel_uyelikleri,
    jsonb_build_object('rol', v_temiz_rol)
  );

  UPDATE public.panel_uyelikleri
  SET
    rol = v_uye_rec.rol,
    ozel_yetkiler = v_temiz_yetkiler
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$function$;

DROP FUNCTION IF EXISTS public.panel_uyelerini_getir(uuid);

CREATE OR REPLACE FUNCTION public.panel_uyelerini_getir(p_panel_id uuid)
RETURNS TABLE(
  kullanici_id uuid,
  auth_user_id uuid,
  ad_soyad text,
  rol text,
  sapka_etiketi text,
  ozel_unvan text,
  unvan_rengi text,
  ozel_yetkiler jsonb,
  ben_mi boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_bag_tipi text;
  v_yonetici_veya_ekip boolean := false;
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

  SELECT pu.rol::text, p.bag_tipi::text
  INTO v_benim_rol, v_bag_tipi
  FROM public.panel_uyelikleri pu
  INNER JOIN public.paneller p ON p.id = pu.panel_id
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_benim_rol IS NULL THEN
    RAISE EXCEPTION 'Bu panelin üyelerini görüntüleme yetkiniz yok.';
  END IF;

  v_yonetici_veya_ekip := v_benim_rol IN (
    'sahip',
    'yedek_sahip',
    'ortak',
    'yonetici',
    'muhasebeci',
    'saha_gorevlisi',
    'mali_musavir_denetci'
  ) OR public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'uye_yonet')
    OR public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'teslimat_onayla');

  RETURN QUERY
  SELECT
    pu.kullanici_id,
    ku.auth_user_id,
    COALESCE(ku.ad_soyad, 'Üye')::text AS ad_soyad,
    pu.rol::text AS rol,
    pu.sapka_etiketi::text AS sapka_etiketi,
    pu.ozel_unvan::text AS ozel_unvan,
    COALESCE(NULLIF(btrim(pu.unvan_rengi::text), ''), 'slate')::text AS unvan_rengi,
    COALESCE(pu.ozel_yetkiler, '{}'::jsonb) AS ozel_yetkiler,
    (pu.kullanici_id = v_uid) AS ben_mi
  FROM public.panel_uyelikleri pu
  INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
  WHERE pu.panel_id = p_panel_id
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
    AND (
      v_bag_tipi <> 'yildiz_panel'
      OR v_yonetici_veya_ekip
      OR pu.kullanici_id = v_uid
      OR pu.rol::text IN ('sahip', 'yedek_sahip', 'ortak', 'yonetici')
    )
  ORDER BY
    (pu.kullanici_id = v_uid) DESC,
    CASE pu.rol::text
      WHEN 'sahip' THEN 1
      WHEN 'yedek_sahip' THEN 2
      WHEN 'ortak' THEN 2
      WHEN 'yonetici' THEN 3
      WHEN 'muhasebeci' THEN 4
      WHEN 'saha_gorevlisi' THEN 5
      WHEN 'katilimci' THEN 6
      WHEN 'personel' THEN 6
      WHEN 'uye' THEN 6
      ELSE 7
    END,
    ku.ad_soyad ASC;
END;
$function$;

DROP FUNCTION IF EXISTS public.aktif_baglamlarimi_getir();

CREATE OR REPLACE FUNCTION public.aktif_baglamlarimi_getir()
RETURNS TABLE(
  panel_id uuid,
  panel_adi text,
  panel_tipi public.panel_tipi,
  ust_panel_id uuid,
  rol public.panel_rolu,
  halka public.iliski_halkasi,
  finans_katmani_aktif boolean,
  aktif_arketipler public.arketip_tipi[],
  pasif_onay_saat integer,
  sapka_etiketi text,
  ozel_yetkiler jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT
    p.id AS panel_id,
    p.ad AS panel_adi,
    p.tip AS panel_tipi,
    p.ust_panel_id,
    pu.rol,
    pu.halka,
    p.finans_katmani_aktif,
    p.aktif_arketipler,
    p.pasif_onay_saat,
    pu.sapka_etiketi,
    COALESCE(pu.ozel_yetkiler, '{}'::jsonb) AS ozel_yetkiler
  FROM public.panel_uyelikleri pu
  JOIN public.paneller p ON p.id = pu.panel_id
  WHERE pu.kullanici_id = public.aktif_kullanici_id()
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, FALSE) = FALSE
    AND COALESCE(p.aktif_mi, TRUE) = TRUE
  ORDER BY p.olusturulma_tarihi DESC;
$function$;

DROP FUNCTION IF EXISTS public.gorulebilir_panel_etiketleri();

CREATE OR REPLACE FUNCTION public.gorulebilir_panel_etiketleri()
RETURNS TABLE(
  panel_id uuid,
  kullanici_id uuid,
  sapka_etiketi text,
  ozel_unvan text,
  unvan_rengi text,
  ozel_yetkiler jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  v_uid := public.aktif_kullanici_id();
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pu_hedef.panel_id,
    pu_hedef.kullanici_id,
    pu_hedef.sapka_etiketi::text AS sapka_etiketi,
    pu_hedef.ozel_unvan::text AS ozel_unvan,
    COALESCE(NULLIF(btrim(pu_hedef.unvan_rengi::text), ''), 'slate')::text AS unvan_rengi,
    COALESCE(pu_hedef.ozel_yetkiler, '{}'::jsonb) AS ozel_yetkiler
  FROM public.panel_uyelikleri pu_ben
  INNER JOIN public.paneller p ON p.id = pu_ben.panel_id
  INNER JOIN public.panel_uyelikleri pu_hedef ON pu_hedef.panel_id = pu_ben.panel_id
  WHERE pu_ben.kullanici_id = v_uid
    AND pu_ben.ayrilma_tarihi IS NULL
    AND COALESCE(pu_ben.engellendi_mi, false) = false
    AND COALESCE(p.aktif_mi, true) = true
    AND pu_hedef.ayrilma_tarihi IS NULL
    AND COALESCE(pu_hedef.engellendi_mi, false) = false
    AND (
      p.bag_tipi::text <> 'yildiz_panel'
      OR pu_ben.rol::text IN (
        'sahip',
        'yedek_sahip',
        'ortak',
        'yonetici',
        'muhasebeci',
        'saha_gorevlisi',
        'mali_musavir_denetci'
      )
      OR pu_hedef.kullanici_id = v_uid
      OR pu_hedef.rol::text IN ('sahip', 'yedek_sahip', 'ortak', 'yonetici')
    );
END;
$function$;

-- 4. Kritik RPC'lerde Merkezi Yetki Zorunluluğu (Mevcut İmzalar Birebir Korunur)

CREATE OR REPLACE FUNCTION public.hiyerarsik_alt_panellerimi_getir(p_ust_panel_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_sonuc jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR p_ust_panel_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  IF NOT (
    public.panel_yetkisi_var_mi(p_ust_panel_id, v_uid, 'kasa_gor')
    OR public.panel_yetkisi_var_mi(p_ust_panel_id, v_uid, 'panel_ayar')
  ) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'ad', p.ad,
        'finans_katmani_aktif', COALESCE(p.finans_katmani_aktif, true)
      )
      ORDER BY p.ad ASC
    ),
    '[]'::jsonb
  )
  INTO v_sonuc
  FROM public.panel_kopruleri pk
  INNER JOIN public.paneller p ON p.id = pk.hedef_panel_id
  WHERE pk.kaynak_panel_id = p_ust_panel_id
    AND pk.kopru_tipi = 'hiyerarsik'
    AND pk.durum = 'aktif'
    AND p.id <> p_ust_panel_id
    AND p.tip::text <> 'kisisel'
    AND COALESCE(p.aktif_mi, true) = true
    AND p.kapatildi_tarih IS NULL;

  RETURN v_sonuc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.kurumsal_finans_detay_getir(
  p_panel_id uuid DEFAULT NULL::uuid,
  p_donem_gun integer DEFAULT 30,
  p_alt_birimler_dahil boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_baslangic date := CURRENT_DATE - GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_panel_idleri uuid[] := ARRAY[]::uuid[];
  v_yonetici_mi boolean := false;
  v_kanal_kirilimi jsonb := '{}'::jsonb;
  v_hareket_detaylari jsonb := '[]'::jsonb;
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

  IF p_panel_id IS NOT NULL THEN
    v_yonetici_mi := public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'kasa_gor')
      AND (
        public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'panel_ayar')
        OR public.panel_uyesi_mi(p_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[])
      );

    WITH secili_ve_alt AS (
      SELECT p.id
      FROM public.paneller p
      INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
      WHERE p.id = p_panel_id
        AND pu.kullanici_id = v_uid
        AND pu.ayrilma_tarihi IS NULL
        AND COALESCE(pu.engellendi_mi, false) = false
        AND COALESCE(p.aktif_mi, true) = true
        AND p.kapatildi_tarih IS NULL
        AND COALESCE(p.finans_katmani_aktif, true) = true
        AND p.tip::text <> 'kisisel'
        AND (
          public.panel_yetkisi_var_mi(p.id, v_uid, 'kasa_gor')
          OR public.panel_yetkisi_var_mi(p.id, v_uid, 'kasa_yaz')
        )

      UNION

      SELECT alt.id
      FROM public.panel_kopruleri pk
      INNER JOIN public.paneller alt ON alt.id = pk.hedef_panel_id
      WHERE COALESCE(p_alt_birimler_dahil, false) = true
        AND v_yonetici_mi = true
        AND pk.kaynak_panel_id = p_panel_id
        AND pk.kopru_tipi = 'hiyerarsik'
        AND pk.durum = 'aktif'
        AND COALESCE(alt.aktif_mi, true) = true
        AND alt.kapatildi_tarih IS NULL
        AND COALESCE(alt.finans_katmani_aktif, true) = true
        AND alt.tip::text <> 'kisisel'
    )
    SELECT COALESCE(array_agg(DISTINCT id), ARRAY[]::uuid[])
    INTO v_panel_idleri
    FROM secili_ve_alt;
  END IF;

  IF COALESCE(array_length(v_panel_idleri, 1), 0) = 0 THEN
    RETURN jsonb_build_object(
      'kanal_kirilimi', '{}'::jsonb,
      'hareket_detaylari', '[]'::jsonb
    );
  END IF;

  WITH ham AS (
    SELECT
      fh.id,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
  ),
  normalize AS (
    SELECT
      h.id,
      COALESCE(NULLIF(h.j->>'yon', ''), 'gelir') AS yon,
      COALESCE(NULLIF(h.j->>'durum', ''), 'gerceklesti') AS durum,
      COALESCE(NULLIF(h.j->>'odeme_kanali', ''), 'diger') AS odeme_kanali,
      COALESCE((h.j->>'tutar')::numeric, 0) AS tutar,
      COALESCE((h.j->>'iptal_edildi')::boolean, false) AS iptal_edildi,
      COALESCE(
        NULLIF(left(h.j->>'islem_tarihi', 10), '')::date,
        CURRENT_DATE
      ) AS islem_tarihi
    FROM ham h
  )
  SELECT COALESCE(
    jsonb_object_agg(
      kanal,
      jsonb_build_object(
        'gelir', gelir_toplam,
        'gider', gider_toplam,
        'net', gelir_toplam - gider_toplam
      )
    ),
    '{}'::jsonb
  )
  INTO v_kanal_kirilimi
  FROM (
    SELECT
      odeme_kanali AS kanal,
      COALESCE(SUM(CASE WHEN yon = 'gelir' THEN tutar ELSE 0 END), 0) AS gelir_toplam,
      COALESCE(SUM(CASE WHEN yon = 'gider' THEN tutar ELSE 0 END), 0) AS gider_toplam
    FROM normalize
    WHERE NOT iptal_edildi
      AND durum = 'gerceklesti'
      AND islem_tarihi >= v_baslangic
    GROUP BY odeme_kanali
  ) k;

  WITH ham AS (
    SELECT fh.id, to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
  ),
  normalize AS (
    SELECT
      h.id,
      NULLIF(h.j->>'kategori', '') AS kategori,
      NULLIF(h.j->>'muhatap', '') AS muhatap,
      NULLIF(h.j->>'belge_yolu', '') AS belge_yolu,
      COALESCE(
        NULLIF(h.j->>'kaydeden_kullanici_id', '')::uuid,
        NULLIF(h.j->>'olusturan_kullanici_id', '')::uuid,
        NULLIF(h.j->>'yapan_kullanici_id', '')::uuid,
        NULLIF(h.j->>'kullanici_id', '')::uuid
      ) AS kaydeden_id,
      COALESCE(
        NULLIF(left(h.j->>'islem_tarihi', 10), '')::date,
        CURRENT_DATE
      ) AS islem_tarihi
    FROM ham h
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', n.id,
        'kategori', n.kategori,
        'muhatap', n.muhatap,
        'belge_yolu', n.belge_yolu,
        'kaydeden_ad_soyad', ku.ad_soyad
      )
      ORDER BY n.islem_tarihi DESC, n.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_hareket_detaylari
  FROM (
    SELECT * FROM normalize ORDER BY islem_tarihi DESC, id DESC LIMIT 50
  ) n
  LEFT JOIN public.kullanicilar ku ON ku.id = n.kaydeden_id;

  RETURN jsonb_build_object(
    'kanal_kirilimi', v_kanal_kirilimi,
    'hareket_detaylari', v_hareket_detaylari
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.kurumsal_finans_ozeti_getir(
  p_panel_id uuid DEFAULT NULL::uuid,
  p_donem_gun integer DEFAULT 30,
  p_alt_birimler_dahil boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_gun integer := GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_baslangic date := CURRENT_DATE - GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_panel_idleri uuid[] := ARRAY[]::uuid[];
  v_yonetici_mi boolean := false;
  v_aktif_panel_sayisi integer := 0;
  v_donem_gelir numeric := 0;
  v_donem_gider numeric := 0;
  v_net_nakit numeric := 0;
  v_net_90 numeric := 0;
  v_hareket_sayisi_90 integer := 0;
  v_bekleyen_tahsilat numeric := 0;
  v_bekleyen_odeme numeric := 0;
  v_vadesi_gecen_tutar numeric := 0;
  v_vadesi_gecen_adet integer := 0;
  v_vadesiz_acik_alacak numeric := 0;
  v_planli_alacak_30 numeric := 0;
  v_planli_odeme_30 numeric := 0;
  v_planli_alacak_60 numeric := 0;
  v_planli_odeme_60 numeric := 0;
  v_planli_alacak_90 numeric := 0;
  v_planli_odeme_90 numeric := 0;
  v_gunluk_trend numeric := 0;
  v_veri_guveni text := 'dusuk';
  v_panel_kirilimi jsonb := '[]'::jsonb;
  v_son_hareketler jsonb := '[]'::jsonb;
  v_bekleyen_hareketler jsonb := '[]'::jsonb;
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

  IF p_panel_id IS NOT NULL THEN
    v_yonetici_mi := public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'kasa_gor')
      AND (
        public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'panel_ayar')
        OR public.panel_uyesi_mi(p_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[])
      );

    WITH secili_ve_alt AS (
      SELECT p.id
      FROM public.paneller p
      INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
      WHERE p.id = p_panel_id
        AND pu.kullanici_id = v_uid
        AND pu.ayrilma_tarihi IS NULL
        AND COALESCE(pu.engellendi_mi, false) = false
        AND COALESCE(p.aktif_mi, true) = true
        AND p.kapatildi_tarih IS NULL
        AND COALESCE(p.finans_katmani_aktif, true) = true
        AND p.tip::text <> 'kisisel'
        AND (
          public.panel_yetkisi_var_mi(p.id, v_uid, 'kasa_gor')
          OR public.panel_yetkisi_var_mi(p.id, v_uid, 'kasa_yaz')
        )

      UNION

      SELECT alt.id
      FROM public.panel_kopruleri pk
      INNER JOIN public.paneller alt ON alt.id = pk.hedef_panel_id
      WHERE COALESCE(p_alt_birimler_dahil, false) = true
        AND v_yonetici_mi = true
        AND pk.kaynak_panel_id = p_panel_id
        AND pk.kopru_tipi = 'hiyerarsik'
        AND pk.durum = 'aktif'
        AND COALESCE(alt.aktif_mi, true) = true
        AND alt.kapatildi_tarih IS NULL
        AND COALESCE(alt.finans_katmani_aktif, true) = true
        AND alt.tip::text <> 'kisisel'
    )
    SELECT COALESCE(array_agg(DISTINCT id), ARRAY[]::uuid[])
    INTO v_panel_idleri
    FROM secili_ve_alt;
  END IF;

  v_aktif_panel_sayisi := COALESCE(array_length(v_panel_idleri, 1), 0);

  IF v_aktif_panel_sayisi = 0 THEN
    RETURN jsonb_build_object(
      'aktif_finans_panel_sayisi', 0,
      'donem_gun', v_gun,
      'donem_gelir', 0,
      'donem_gider', 0,
      'net_nakit', 0,
      'bekleyen_tahsilat', 0,
      'bekleyen_odeme', 0,
      'vadesi_gecen_tutar', 0,
      'vadesi_gecen_adet', 0,
      'vadesiz_acik_alacak', 0,
      'ongoru', jsonb_build_object(
        'veri_guveni', 'dusuk',
        'gunluk_trend_hizi', 0,
        'gun_30', jsonb_build_object('planli_alacak', 0, 'planli_odeme', 0, 'tahmini_net', 0),
        'gun_60', jsonb_build_object('planli_alacak', 0, 'planli_odeme', 0, 'tahmini_net', 0),
        'gun_90', jsonb_build_object('planli_alacak', 0, 'planli_odeme', 0, 'tahmini_net', 0)
      ),
      'panel_kirilimi', '[]'::jsonb,
      'son_hareketler', '[]'::jsonb,
      'bekleyen_hareketler', '[]'::jsonb
    );
  END IF;

  WITH gerceklesen AS (
    SELECT
      COALESCE(NULLIF(to_jsonb(fh)->>'yon', ''), 'gelir') AS yon,
      COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0) AS tutar,
      COALESCE(NULLIF(left(to_jsonb(fh)->>'islem_tarihi', 10), '')::date, CURRENT_DATE) AS islem_tarihi
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
      AND COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false) = false
      AND COALESCE(NULLIF(fh.durum, ''), 'gerceklesti') = 'gerceklesti'
  )
  SELECT
    COALESCE(SUM(CASE WHEN islem_tarihi >= v_baslangic AND yon = 'gelir' THEN tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN islem_tarihi >= v_baslangic AND yon = 'gider' THEN tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN islem_tarihi >= (CURRENT_DATE - 90) THEN CASE WHEN yon = 'gelir' THEN tutar ELSE -tutar END ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE islem_tarihi >= (CURRENT_DATE - 90)), 0)::integer
  INTO v_donem_gelir, v_donem_gider, v_net_90, v_hareket_sayisi_90
  FROM gerceklesen;

  v_net_nakit := v_donem_gelir - v_donem_gider;
  v_gunluk_trend := ROUND(v_net_90 / 90.0, 2);
  v_veri_guveni := CASE
    WHEN v_hareket_sayisi_90 >= 10 THEN 'yuksek'
    WHEN v_hareket_sayisi_90 >= 3 THEN 'orta'
    ELSE 'dusuk'
  END;

  WITH acik_kalemler AS (
    SELECT
      COALESCE(
        k.finans_yonu::text,
        CASE
          WHEN COALESCE(k.mali_kritik, false) OR k.kalip::text = 'tahsilat_odeme' THEN 'gelir'
          ELSE NULL
        END
      ) AS etkin_yon,
      GREATEST(COALESCE(k.tutar, 0) - COALESCE(k.odenen_tutar, 0), 0) AS kalan_tutar,
      k.vade_tarihi
    FROM public.kartlar k
    WHERE k.panel_id = ANY(v_panel_idleri)
      AND k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
      AND COALESCE(k.tutar, 0) > 0
      AND (
        COALESCE(k.mali_kritik, false) = true
        OR k.kalip::text = 'tahsilat_odeme'
        OR k.finans_yonu IS NOT NULL
      )

    UNION ALL

    SELECT
      COALESCE(NULLIF(to_jsonb(fh)->>'yon', ''), 'gelir') AS etkin_yon,
      COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0) AS kalan_tutar,
      fh.vade_tarihi
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
      AND COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false) = false
      AND fh.durum = 'bekliyor'
      AND COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0) > 0
  )
  SELECT
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN kalan_tutar > 0 AND vade_tarihi IS NOT NULL AND vade_tarihi < CURRENT_DATE THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE kalan_tutar > 0 AND vade_tarihi IS NOT NULL AND vade_tarihi < CURRENT_DATE), 0)::integer,
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NULL THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 30 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 30 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 60 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 60 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 90 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 90 THEN kalan_tutar ELSE 0 END), 0)
  INTO
    v_bekleyen_tahsilat,
    v_bekleyen_odeme,
    v_vadesi_gecen_tutar,
    v_vadesi_gecen_adet,
    v_vadesiz_acik_alacak,
    v_planli_alacak_30,
    v_planli_odeme_30,
    v_planli_alacak_60,
    v_planli_odeme_60,
    v_planli_alacak_90,
    v_planli_odeme_90
  FROM acik_kalemler
  WHERE etkin_yon IN ('gelir', 'gider');

  WITH yetkili_paneller AS (
    SELECT p.id, p.ad
    FROM public.paneller p
    WHERE p.id = ANY(v_panel_idleri)
  ),
  panel_nakit AS (
    SELECT
      fh.panel_id,
      COALESCE(SUM(
        CASE
          WHEN NOT COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false)
            AND COALESCE(NULLIF(fh.durum, ''), 'gerceklesti') = 'gerceklesti'
            AND COALESCE(NULLIF(left(to_jsonb(fh)->>'islem_tarihi', 10), '')::date, CURRENT_DATE) >= v_baslangic
          THEN
            CASE WHEN COALESCE(NULLIF(to_jsonb(fh)->>'yon', ''), 'gelir') = 'gelir'
              THEN COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0)
              ELSE -COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0)
            END
          ELSE 0
        END
      ), 0) AS net_nakit
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
    GROUP BY fh.panel_id
  ),
  panel_alacak_kart AS (
    SELECT
      k.panel_id,
      COALESCE(SUM(
        CASE
          WHEN COALESCE(
            k.finans_yonu::text,
            CASE
              WHEN COALESCE(k.mali_kritik, false) OR k.kalip::text = 'tahsilat_odeme' THEN 'gelir'
              ELSE NULL
            END
          ) = 'gelir'
          THEN GREATEST(COALESCE(k.tutar, 0) - COALESCE(k.odenen_tutar, 0), 0)
          ELSE 0
        END
      ), 0) AS tutar
    FROM public.kartlar k
    WHERE k.panel_id = ANY(v_panel_idleri)
      AND k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
      AND COALESCE(k.tutar, 0) > 0
      AND (
        COALESCE(k.mali_kritik, false) = true
        OR k.kalip::text = 'tahsilat_odeme'
        OR k.finans_yonu IS NOT NULL
      )
    GROUP BY k.panel_id
  ),
  panel_alacak_defter AS (
    SELECT
      fh.panel_id,
      COALESCE(SUM(COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0)), 0) AS tutar
    FROM public.finans_hareketleri fh
    WHERE fh.panel_id = ANY(v_panel_idleri)
      AND COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false) = false
      AND fh.durum = 'bekliyor'
      AND COALESCE(NULLIF(to_jsonb(fh)->>'yon', ''), 'gelir') = 'gelir'
    GROUP BY fh.panel_id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'panel_id', yp.id,
        'panel_adi', yp.ad,
        'net_nakit', COALESCE(pn.net_nakit, 0),
        'bekleyen_tahsilat', COALESCE(pak.tutar, 0) + COALESCE(pad.tutar, 0)
      )
      ORDER BY CASE WHEN yp.id = p_panel_id THEN 0 ELSE 1 END, yp.ad ASC
    ),
    '[]'::jsonb
  )
  INTO v_panel_kirilimi
  FROM yetkili_paneller yp
  LEFT JOIN panel_nakit pn ON pn.panel_id = yp.id
  LEFT JOIN panel_alacak_kart pak ON pak.panel_id = yp.id
  LEFT JOIN panel_alacak_defter pad ON pad.panel_id = yp.id;

  WITH ham AS (
    SELECT
      fh.id,
      fh.panel_id,
      p.ad AS panel_adi,
      COALESCE(NULLIF(fh.durum, ''), 'gerceklesti') AS durum,
      fh.vade_tarihi,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN public.paneller p ON p.id = fh.panel_id
    WHERE fh.panel_id = ANY(v_panel_idleri)
  ),
  norm AS (
    SELECT
      h.id,
      h.panel_id,
      h.panel_adi,
      NULLIF(h.j->>'kart_id', '')::uuid AS kart_id,
      COALESCE(NULLIF(h.j->>'yon', ''), 'gelir') AS yon,
      COALESCE(NULLIF(h.j->>'kategori', ''), 'Diğer') AS kategori,
      NULLIF(h.j->>'muhatap', '') AS muhatap,
      NULLIF(h.j->>'belge_yolu', '') AS belge_yolu,
      COALESCE((h.j->>'tutar')::numeric, 0) AS tutar,
      COALESCE(NULLIF(h.j->>'para_birimi', ''), 'TRY') AS para_birimi,
      COALESCE(NULLIF(h.j->>'odeme_kanali', ''), 'havale_eft') AS odeme_kanali,
      COALESCE(NULLIF(left(h.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE) AS islem_tarihi,
      NULLIF(h.j->>'aciklama', '') AS aciklama,
      COALESCE((h.j->>'iptal_edildi')::boolean, false) AS iptal_edildi,
      h.durum,
      h.vade_tarihi
    FROM ham h
    ORDER BY
      COALESCE(NULLIF(left(h.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE) DESC,
      h.id DESC
    LIMIT 25
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', n.id,
        'panel_id', n.panel_id,
        'panel_adi', n.panel_adi,
        'kart_id', n.kart_id,
        'yon', n.yon,
        'kategori', n.kategori,
        'muhatap', n.muhatap,
        'belge_yolu', n.belge_yolu,
        'tutar', n.tutar,
        'para_birimi', n.para_birimi,
        'odeme_kanali', n.odeme_kanali,
        'islem_tarihi', n.islem_tarihi,
        'aciklama', n.aciklama,
        'iptal_edildi', n.iptal_edildi,
        'durum', n.durum,
        'vade_tarihi', n.vade_tarihi
      )
      ORDER BY n.islem_tarihi DESC, n.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_son_hareketler
  FROM norm n;

  WITH bekleyen_ham AS (
    SELECT
      fh.id,
      fh.panel_id,
      p.ad AS panel_adi,
      fh.vade_tarihi,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN public.paneller p ON p.id = fh.panel_id
    WHERE fh.panel_id = ANY(v_panel_idleri)
      AND COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false) = false
      AND fh.durum = 'bekliyor'
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', b.id,
        'panel_id', b.panel_id,
        'panel_adi', b.panel_adi,
        'kart_id', NULLIF(b.j->>'kart_id', '')::uuid,
        'yon', COALESCE(NULLIF(b.j->>'yon', ''), 'gelir'),
        'kategori', COALESCE(NULLIF(b.j->>'kategori', ''), 'Diğer'),
        'muhatap', NULLIF(b.j->>'muhatap', ''),
        'belge_yolu', NULLIF(b.j->>'belge_yolu', ''),
        'tutar', COALESCE((b.j->>'tutar')::numeric, 0),
        'para_birimi', COALESCE(NULLIF(b.j->>'para_birimi', ''), 'TRY'),
        'odeme_kanali', COALESCE(NULLIF(b.j->>'odeme_kanali', ''), 'havale_eft'),
        'vade_tarihi', b.vade_tarihi,
        'aciklama', NULLIF(b.j->>'aciklama', ''),
        'islem_tarihi', COALESCE(NULLIF(left(b.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE),
        'iptal_edildi', false,
        'durum', 'bekliyor'
      )
      ORDER BY
        b.vade_tarihi ASC NULLS LAST,
        NULLIF(b.j->>'olusturulma_tarihi', '')::timestamptz DESC NULLS LAST,
        b.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_bekleyen_hareketler
  FROM bekleyen_ham b;

  RETURN jsonb_build_object(
    'aktif_finans_panel_sayisi', v_aktif_panel_sayisi,
    'donem_gun', v_gun,
    'donem_gelir', v_donem_gelir,
    'donem_gider', v_donem_gider,
    'net_nakit', v_net_nakit,
    'bekleyen_tahsilat', v_bekleyen_tahsilat,
    'bekleyen_odeme', v_bekleyen_odeme,
    'vadesi_gecen_tutar', v_vadesi_gecen_tutar,
    'vadesi_gecen_adet', v_vadesi_gecen_adet,
    'vadesiz_acik_alacak', v_vadesiz_acik_alacak,
    'ongoru', jsonb_build_object(
      'veri_guveni', v_veri_guveni,
      'gunluk_trend_hizi', v_gunluk_trend,
      'gun_30', jsonb_build_object(
        'planli_alacak', v_planli_alacak_30,
        'planli_odeme', v_planli_odeme_30,
        'tahmini_net', (v_planli_alacak_30 - v_planli_odeme_30) + ROUND(v_gunluk_trend * 30, 2)
      ),
      'gun_60', jsonb_build_object(
        'planli_alacak', v_planli_alacak_60,
        'planli_odeme', v_planli_odeme_60,
        'tahmini_net', (v_planli_alacak_60 - v_planli_odeme_60) + ROUND(v_gunluk_trend * 60, 2)
      ),
      'gun_90', jsonb_build_object(
        'planli_alacak', v_planli_alacak_90,
        'planli_odeme', v_planli_odeme_90,
        'tahmini_net', (v_planli_alacak_90 - v_planli_odeme_90) + ROUND(v_gunluk_trend * 90, 2)
      )
    ),
    'panel_kirilimi', v_panel_kirilimi,
    'son_hareketler', v_son_hareketler,
    'bekleyen_hareketler', v_bekleyen_hareketler
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.finans_hareketi_ekle(
  p_panel_id uuid,
  p_yon text,
  p_tutar numeric,
  p_kategori text DEFAULT NULL::text,
  p_odeme_kanali text DEFAULT 'havale_eft'::text,
  p_islem_tarihi date DEFAULT NULL::date,
  p_kart_id uuid DEFAULT NULL::uuid,
  p_dis_baglanti_id uuid DEFAULT NULL::uuid,
  p_aciklama text DEFAULT NULL::text,
  p_para_birimi text DEFAULT 'TRY'::text,
  p_istemci_islem_id uuid DEFAULT NULL::uuid,
  p_muhatap text DEFAULT NULL::text,
  p_belge_yolu text DEFAULT NULL::text,
  p_durum text DEFAULT 'gerceklesti'::text,
  p_vade_tarihi date DEFAULT NULL::date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_yon text;
  v_durum text;
  v_vade_tarihi date;
  v_kanal text;
  v_kategori text;
  v_muhatap text;
  v_belge_yolu text;
  v_aciklama text;
  v_para_birimi text;
  v_islem_tarihi date;
  v_kart public.kartlar;
  v_kart_var boolean := false;
  v_mevcut_id uuid;
  v_hareket_id uuid;
  v_payload jsonb;
  v_row public.finans_hareketleri;
  v_cols text := '';
  v_vals text := '';
  v_col record;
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'kasa_yaz') THEN
    RAISE EXCEPTION 'Bu panelde finans hareketi ekleme yetkiniz yok.';
  END IF;

  v_yon := lower(btrim(COALESCE(p_yon, '')));
  IF v_yon NOT IN ('gelir', 'gider') THEN
    RAISE EXCEPTION 'Geçersiz finans yönü (gelir veya gider olmalıdır).';
  END IF;

  IF p_tutar IS NULL OR p_tutar <= 0 THEN
    RAISE EXCEPTION 'Tutar sıfırdan büyük olmalıdır.';
  END IF;

  v_durum := CASE
    WHEN lower(btrim(COALESCE(p_durum, ''))) = 'bekliyor' THEN 'bekliyor'
    ELSE 'gerceklesti'
  END;
  v_vade_tarihi := CASE
    WHEN v_durum = 'bekliyor' THEN p_vade_tarihi
    ELSE NULL
  END;

  IF p_kart_id IS NOT NULL THEN
    SELECT *
    INTO v_kart
    FROM public.kartlar
    WHERE id = p_kart_id
      AND panel_id = p_panel_id
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'İlişkili kart bu panelde bulunamadı.';
    END IF;
    v_kart_var := true;
  END IF;

  IF p_istemci_islem_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'finans_hareketleri'
      AND c.column_name = 'istemci_islem_id'
  ) THEN
    EXECUTE 'SELECT id FROM public.finans_hareketleri WHERE istemci_islem_id = $1 LIMIT 1'
      INTO v_mevcut_id
      USING p_istemci_islem_id;
    IF v_mevcut_id IS NOT NULL THEN
      RETURN jsonb_build_object('id', v_mevcut_id, 'tekrar_islem', true);
    END IF;
  END IF;

  v_kanal := COALESCE(NULLIF(lower(btrim(p_odeme_kanali)), ''), 'havale_eft');
  v_kategori := COALESCE(
    NULLIF(btrim(p_kategori), ''),
    CASE WHEN v_yon = 'gelir' THEN 'Genel Gelir' ELSE 'Genel Gider' END
  );
  v_muhatap := NULLIF(btrim(COALESCE(p_muhatap, '')), '');
  v_belge_yolu := NULLIF(btrim(COALESCE(p_belge_yolu, '')), '');
  v_aciklama := NULLIF(btrim(COALESCE(p_aciklama, '')), '');
  v_para_birimi := COALESCE(NULLIF(upper(btrim(p_para_birimi)), ''), 'TRY');
  v_islem_tarihi := COALESCE(p_islem_tarihi, CURRENT_DATE);

  v_payload := jsonb_build_object(
    'panel_id', p_panel_id,
    'kart_id', p_kart_id,
    'dis_baglanti_id', p_dis_baglanti_id,
    'yon', v_yon,
    'durum', v_durum,
    'vade_tarihi', v_vade_tarihi,
    'kategori', v_kategori,
    'muhatap', v_muhatap,
    'belge_yolu', v_belge_yolu,
    'tutar', p_tutar,
    'para_birimi', v_para_birimi,
    'odeme_kanali', v_kanal,
    'islem_tarihi', v_islem_tarihi,
    'aciklama', v_aciklama,
    'kaydeden_kullanici_id', v_uid,
    'olusturan_kullanici_id', v_uid,
    'yapan_kullanici_id', v_uid,
    'kullanici_id', v_uid,
    'iptal_edildi', false
  );

  IF p_istemci_islem_id IS NOT NULL THEN
    v_payload := v_payload || jsonb_build_object('istemci_islem_id', p_istemci_islem_id);
  END IF;

  v_row := jsonb_populate_record(NULL::public.finans_hareketleri, v_payload);

  FOR v_col IN
    SELECT c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'finans_hareketleri'
      AND v_payload ? c.column_name
    ORDER BY c.ordinal_position
  LOOP
    IF v_cols <> '' THEN
      v_cols := v_cols || ', ';
      v_vals := v_vals || ', ';
    END IF;
    v_cols := v_cols || quote_ident(v_col.column_name);
    v_vals := v_vals || format('($1).%I', v_col.column_name);
  END LOOP;

  EXECUTE format(
    'INSERT INTO public.finans_hareketleri (%s) VALUES (%s) RETURNING id',
    v_cols,
    v_vals
  )
  INTO v_hareket_id
  USING v_row;

  IF v_kart_var AND v_durum = 'gerceklesti' THEN
    BEGIN
      UPDATE public.kartlar
      SET odenen_tutar = COALESCE(odenen_tutar, 0) + p_tutar,
          guncellenme_tarihi = now()
      WHERE id = v_kart.id;
    EXCEPTION WHEN undefined_column THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object('id', v_hareket_id, 'tekrar_islem', false, 'durum', v_durum);
END;
$function$;

CREATE OR REPLACE FUNCTION public.finans_hareketi_tahsil_et(
  p_hareket_id uuid,
  p_odeme_kanali text DEFAULT NULL::text,
  p_islem_tarihi date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_hareket public.finans_hareketleri;
  v_j jsonb;
  v_mevcut_durum text;
  v_kart_id uuid;
  v_tutar numeric;
  v_temiz_kanal text;
  v_kanal_rec public.finans_hareketleri;
  v_islem_tarihi date := COALESCE(p_islem_tarihi, CURRENT_DATE);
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

  SELECT *
  INTO v_hareket
  FROM public.finans_hareketleri fh
  WHERE fh.id = p_hareket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Finans hareketi bulunamadı.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(v_hareket.panel_id, v_uid, 'kasa_yaz') THEN
    RAISE EXCEPTION 'Bu panelde tahsilat/ödeme onaylama yetkiniz yok.';
  END IF;

  v_j := to_jsonb(v_hareket);

  IF COALESCE((v_j->>'iptal_edildi')::boolean, false) = true THEN
    RAISE EXCEPTION 'İptal edilmiş hareket tahsil edilemez veya ödenemez.';
  END IF;

  v_mevcut_durum := COALESCE(NULLIF(v_j->>'durum', ''), 'gerceklesti');
  IF v_mevcut_durum = 'gerceklesti' THEN
    RETURN jsonb_build_object('ok', true, 'zaten_gerceklesmis', true, 'id', p_hareket_id);
  END IF;

  v_temiz_kanal := NULLIF(lower(btrim(COALESCE(p_odeme_kanali, ''))), '');

  IF v_temiz_kanal IS NOT NULL THEN
    v_kanal_rec := jsonb_populate_record(
      NULL::public.finans_hareketleri,
      jsonb_build_object('odeme_kanali', v_temiz_kanal)
    );
    UPDATE public.finans_hareketleri
    SET
      durum = 'gerceklesti',
      islem_tarihi = v_islem_tarihi,
      odeme_kanali = v_kanal_rec.odeme_kanali
    WHERE id = p_hareket_id;
  ELSE
    UPDATE public.finans_hareketleri
    SET
      durum = 'gerceklesti',
      islem_tarihi = v_islem_tarihi
    WHERE id = p_hareket_id;
  END IF;

  v_kart_id := NULLIF(v_j->>'kart_id', '')::uuid;
  v_tutar := COALESCE((v_j->>'tutar')::numeric, 0);

  IF v_kart_id IS NOT NULL AND v_tutar > 0 THEN
    BEGIN
      UPDATE public.kartlar
      SET
        odenen_tutar = COALESCE(odenen_tutar, 0) + v_tutar,
        guncellenme_tarihi = now()
      WHERE id = v_kart_id;
    EXCEPTION WHEN undefined_column THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'zaten_gerceklesmis', false,
    'id', p_hareket_id,
    'durum', 'gerceklesti'
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.finans_hareketi_ters_kayit(
  p_istemci_islem_id uuid,
  p_hareket_id uuid,
  p_gerekce text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_mevcut JSONB;
  v_har RECORD;
  v_yeni_odenen NUMERIC(12,2);
  v_sonuc JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  IF trim(COALESCE(p_gerekce, '')) = '' THEN
    RAISE EXCEPTION 'Ters kayıt için gerekçe zorunludur.' USING ERRCODE = '22023';
  END IF;

  SELECT sonuc_ozeti INTO v_mevcut
  FROM public.senkron_islem_gunlugu
  WHERE istemci_islem_id = p_istemci_islem_id AND kullanici_id = v_uid;

  IF FOUND THEN
    RETURN v_mevcut || jsonb_build_object('tekrar_islem', TRUE);
  END IF;

  SELECT * INTO v_har FROM public.finans_hareketleri WHERE id = p_hareket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Finans hareketi bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(v_har.panel_id, v_uid, 'ters_kayit') THEN
    RAISE EXCEPTION 'Bu panelde ters kayıt açma yetkiniz yok.' USING ERRCODE = '42501';
  END IF;

  IF v_har.iptal_edildi = TRUE THEN
    RAISE EXCEPTION 'Bu finans hareketi zaten iptal edilmiş.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.finans_hareketleri
  SET iptal_edildi = TRUE,
      iptal_gerekcesi = trim(p_gerekce),
      iptal_tarihi = now(),
      iptal_eden_kullanici_id = v_uid
  WHERE id = p_hareket_id;

  IF v_har.kart_id IS NOT NULL THEN
    UPDATE public.kartlar
    SET odenen_tutar = GREATEST(COALESCE(odenen_tutar, 0) - v_har.tutar, 0)
    WHERE id = v_har.kart_id
    RETURNING odenen_tutar INTO v_yeni_odenen;
  END IF;

  v_sonuc := jsonb_build_object(
    'ok', TRUE,
    'tekrar_islem', FALSE,
    'hareket_id', p_hareket_id,
    'iptal_edildi', TRUE,
    'yeni_odenen_tutar', v_yeni_odenen
  );

  INSERT INTO public.senkron_islem_gunlugu (istemci_islem_id, kullanici_id, islem_tipi, hedef_id, sonuc_ozeti)
  VALUES (p_istemci_islem_id, v_uid, 'finans_hareket_iptal', p_hareket_id, v_sonuc);

  RETURN v_sonuc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_tahsilat_bilgisi_guncelle(
  p_panel_id uuid,
  p_iban text,
  p_alici_adi text,
  p_banka_adi text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
  v_temiz_iban text;
  v_temiz_alici text;
  v_temiz_banka text;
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'kasa_yaz') THEN
    RAISE EXCEPTION 'Panel IBAN ve tahsilat bilgisini güncelleme yetkiniz yok.';
  END IF;

  v_temiz_iban := NULLIF(upper(regexp_replace(coalesce(p_iban, ''), '\s+', '', 'g')), '');
  v_temiz_alici := NULLIF(btrim(coalesce(p_alici_adi, '')), '');
  v_temiz_banka := NULLIF(btrim(coalesce(p_banka_adi, '')), '');

  UPDATE public.paneller
  SET varsayilan_iban = v_temiz_iban,
      varsayilan_alici_adi = v_temiz_alici,
      varsayilan_banka_adi = v_temiz_banka
  WHERE id = p_panel_id;

  RETURN jsonb_build_object(
    'panel_id', p_panel_id,
    'varsayilan_iban', v_temiz_iban,
    'varsayilan_alici_adi', v_temiz_alici,
    'varsayilan_banka_adi', v_temiz_banka
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_tahsilat_ozeti_getir(p_panel_id uuid)
RETURNS TABLE(
  toplu_dagitim_id uuid,
  baslik text,
  vade_tarihi date,
  olusturma_tarihi timestamp with time zone,
  toplam_kisi integer,
  tamamlanan_kisi integer,
  teyit_bekleyen_kisi integer,
  bekleyen_kisi integer,
  toplam_tutar numeric,
  tahsil_edilen_tutar numeric,
  para_birimi text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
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

  IF NOT (
    public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'kasa_gor')
    OR public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'kasa_yaz')
  ) THEN
    RAISE EXCEPTION 'Tahsilat özetini görüntüleme yetkiniz yok.';
  END IF;

  RETURN QUERY
  SELECT
    k.toplu_dagitim_id,
    MIN(k.baslik)::text AS baslik,
    MIN(k.vade_tarihi) AS vade_tarihi,
    MIN(k.olusturulma_tarihi) AS olusturma_tarihi,
    COUNT(*)::integer AS toplam_kisi,
    COUNT(*) FILTER (WHERE k.durum::text = 'tamamlandi')::integer AS tamamlanan_kisi,
    COUNT(*) FILTER (WHERE k.durum::text = 'teyit_bekliyor')::integer AS teyit_bekleyen_kisi,
    COUNT(*) FILTER (WHERE k.durum::text NOT IN ('tamamlandi', 'teyit_bekliyor', 'gecersiz_kilindi', 'arsivlendi'))::integer AS bekleyen_kisi,
    COALESCE(SUM(k.tutar), 0)::numeric AS toplam_tutar,
    COALESCE(SUM(k.tutar) FILTER (WHERE k.durum::text = 'tamamlandi'), 0)::numeric AS tahsil_edilen_tutar,
    COALESCE(MIN(k.para_birimi), 'TRY')::text AS para_birimi
  FROM public.kartlar k
  WHERE k.panel_id = p_panel_id
    AND k.kalip::text = 'tahsilat_odeme'
    AND k.toplu_dagitim_id IS NOT NULL
  GROUP BY k.toplu_dagitim_id
  ORDER BY MIN(k.olusturulma_tarihi) DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.toplu_kart_dagit(
  p_istemci_islem_id uuid,
  p_panel_id uuid,
  p_baslik text,
  p_arketip public.arketip_tipi DEFAULT 'transfer_deger'::public.arketip_tipi,
  p_mali_kritik boolean DEFAULT true,
  p_toplam_tutar numeric DEFAULT NULL::numeric,
  p_paylasim_tipi text DEFAULT 'esit'::text,
  p_hedef_halka public.iliski_halkasi DEFAULT 'izole_topluluk'::public.iliski_halkasi,
  p_hedef_kullanici_idleri uuid[] DEFAULT NULL::uuid[],
  p_aciklama text DEFAULT NULL::text,
  p_ozel_alanlar jsonb DEFAULT '{}'::jsonb,
  p_vade_tarihi date DEFAULT NULL::date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_mevcut JSONB;
  v_hedefler UUID[];
  v_adet INTEGER;
  v_pay NUMERIC(12,2);
  v_ana_kart_id UUID;
  v_alt_kart_id UUID;
  v_hedef_uid UUID;
  v_alt_kapanis public.kapanis_kurali;
  v_sonuc JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  SELECT sonuc_ozeti INTO v_mevcut
  FROM public.senkron_islem_gunlugu
  WHERE istemci_islem_id = p_istemci_islem_id AND kullanici_id = v_uid;

  IF FOUND THEN
    RETURN v_mevcut || jsonb_build_object('tekrar_islem', TRUE);
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'toplu_dagitim') THEN
    RAISE EXCEPTION 'Toplu dağıtım & çoklu gönderim yetkiniz yok.' USING ERRCODE = '42501';
  END IF;

  IF p_hedef_kullanici_idleri IS NOT NULL AND array_length(p_hedef_kullanici_idleri, 1) > 0 THEN
    v_hedefler := p_hedef_kullanici_idleri;
  ELSE
    SELECT array_agg(pu.kullanici_id) INTO v_hedefler
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = p_panel_id
      AND pu.halka = p_hedef_halka
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, FALSE) = FALSE;
  END IF;

  v_adet := COALESCE(array_length(v_hedefler, 1), 0);
  IF v_adet = 0 THEN
    RAISE EXCEPTION 'Dağıtım yapılacak aktif hedef üye bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF p_toplam_tutar IS NOT NULL THEN
    v_pay := CASE
      WHEN p_paylasim_tipi = 'kisi_basi' THEN round(p_toplam_tutar, 2)
      ELSE round(p_toplam_tutar / v_adet, 2)
    END;
  END IF;

  INSERT INTO public.kartlar (
    panel_id, gonderen_kullanici_id, kalip, durum, bildirim_kademesi,
    arketip, kapanis, mali_kritik, ortak_vitrin,
    baslik, aciklama, tutar, para_birimi, vade_tarihi, ozel_alanlar
  )
  VALUES (
    p_panel_id, v_uid, 'tahsilat_odeme'::public.kart_kalibi, 'islemde'::public.kart_durumu, 'standart'::public.bildirim_kademesi,
    p_arketip, 'toplu_dagitim'::public.kapanis_kurali, p_mali_kritik, TRUE,
    p_baslik, p_aciklama, p_toplam_tutar, 'TRY', p_vade_tarihi, COALESCE(p_ozel_alanlar, '{}'::jsonb)
  )
  RETURNING id INTO v_ana_kart_id;

  v_alt_kapanis := CASE
    WHEN p_mali_kritik = TRUE THEN 'ikili_mutabakat'::public.kapanis_kurali
    ELSE 'pasif_onay'::public.kapanis_kurali
  END;

  FOREACH v_hedef_uid IN ARRAY v_hedefler
  LOOP
    INSERT INTO public.kartlar (
      panel_id, ust_kart_id, toplu_dagitim_id,
      gonderen_kullanici_id, hedef_kullanici_id,
      kalip, durum, bildirim_kademesi,
      arketip, kapanis, mali_kritik, ortak_vitrin,
      baslik, aciklama, tutar, para_birimi, vade_tarihi, ozel_alanlar
    )
    VALUES (
      p_panel_id, v_ana_kart_id, v_ana_kart_id,
      v_uid, v_hedef_uid,
      'tahsilat_odeme'::public.kart_kalibi, 'teyit_bekliyor'::public.kart_durumu, 'standart'::public.bildirim_kademesi,
      p_arketip, v_alt_kapanis, p_mali_kritik, FALSE,
      p_baslik, p_aciklama, v_pay, 'TRY', p_vade_tarihi, COALESCE(p_ozel_alanlar, '{}'::jsonb)
    )
    RETURNING id INTO v_alt_kart_id;

    INSERT INTO public.kart_katilimcilari (kart_id, kullanici_id, katilim_tipi, sira_no)
    VALUES (v_alt_kart_id, v_hedef_uid, 'onayci', 1);
  END LOOP;

  v_sonuc := jsonb_build_object(
    'ok', TRUE,
    'tekrar_islem', FALSE,
    'ana_kart_id', v_ana_kart_id,
    'dagitilan_adet', v_adet,
    'kisi_basi_tutar', v_pay
  );

  INSERT INTO public.senkron_islem_gunlugu (istemci_islem_id, kullanici_id, islem_tipi, hedef_id, sonuc_ozeti)
  VALUES (p_istemci_islem_id, v_uid, 'toplu_dagitim', v_ana_kart_id, v_sonuc);

  RETURN v_sonuc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.toplu_tahsilat_karti_olustur(
  p_panel_id uuid,
  p_hedef_kullanici_idleri uuid[],
  p_baslik text,
  p_aciklama text,
  p_tutar numeric,
  p_para_birimi text DEFAULT 'TRY'::text,
  p_iban text DEFAULT NULL::text,
  p_alici_adi text DEFAULT NULL::text,
  p_banka_adi text DEFAULT NULL::text,
  p_vade_tarihi date DEFAULT NULL::date,
  p_acil_mi boolean DEFAULT false
)
RETURNS TABLE(olusturulan_adet integer, toplu_dagitim_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
  v_dagitim_id uuid;
  v_baslik text;
  v_aciklama text;
  v_para_birimi text;
  v_iban text;
  v_alici text;
  v_banka text;
  v_uye record;
  v_kart_id uuid;
  v_odeme_aciklamasi text;
  v_adet integer := 0;
  v_kart_rec public.kartlar;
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'toplu_dagitim') THEN
    RAISE EXCEPTION 'Toplu tahsilat gönderme yetkiniz yok.';
  END IF;

  v_baslik := NULLIF(btrim(coalesce(p_baslik, '')), '');
  IF v_baslik IS NULL THEN
    RAISE EXCEPTION 'Tahsilat başlığı zorunludur.';
  END IF;

  IF p_tutar IS NULL OR p_tutar <= 0 THEN
    RAISE EXCEPTION 'Geçerli bir tahsilat tutarı giriniz.';
  END IF;

  IF p_hedef_kullanici_idleri IS NULL OR coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) = 0 THEN
    RAISE EXCEPTION 'En az bir hedef üye seçilmelidir.';
  END IF;

  v_dagitim_id := gen_random_uuid();
  v_aciklama := NULLIF(btrim(coalesce(p_aciklama, '')), '');
  v_para_birimi := COALESCE(NULLIF(upper(btrim(coalesce(p_para_birimi, ''))), ''), 'TRY');
  v_iban := NULLIF(upper(regexp_replace(coalesce(p_iban, ''), '\s+', '', 'g')), '');
  v_alici := NULLIF(btrim(coalesce(p_alici_adi, '')), '');
  v_banka := NULLIF(btrim(coalesce(p_banka_adi, '')), '');

  v_kart_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object(
      'kalip', 'tahsilat_odeme',
      'durum', 'iletilen',
      'bildirim_kademesi', CASE WHEN coalesce(p_acil_mi, false) THEN 'acil' ELSE 'standart' END
    )
  );

  FOR v_uye IN
    SELECT DISTINCT pu.kullanici_id, pu.sapka_etiketi
    FROM public.panel_uyelikleri pu
    INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
    WHERE pu.panel_id = p_panel_id
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
      AND pu.kullanici_id = ANY(p_hedef_kullanici_idleri)
  LOOP
    IF v_uye.sapka_etiketi IS NOT NULL
       AND btrim(v_uye.sapka_etiketi) <> ''
       AND btrim(v_uye.sapka_etiketi) NOT IN ('ev_aile', 'is_mesai', 'gunluk_hayat') THEN
      v_odeme_aciklamasi := btrim(v_uye.sapka_etiketi) || ' - ' || v_baslik;
    ELSE
      v_odeme_aciklamasi := v_baslik;
    END IF;

    INSERT INTO public.kartlar (
      panel_id,
      gonderen_kullanici_id,
      hedef_kullanici_id,
      kalip,
      durum,
      bildirim_kademesi,
      baslik,
      aciklama,
      tutar,
      para_birimi,
      iban,
      alici_adi,
      banka_adi,
      vade_tarihi,
      odeme_aciklamasi,
      toplu_dagitim_id,
      acil_mi,
      suresi_dolunca_kilitle,
      kismi_islem_acik_mi,
      anonim_mi,
      fiziksel_kod_zorunlu_mi
    )
    VALUES (
      p_panel_id,
      v_kullanici_id,
      v_uye.kullanici_id,
      v_kart_rec.kalip,
      v_kart_rec.durum,
      v_kart_rec.bildirim_kademesi,
      v_baslik,
      v_aciklama,
      p_tutar,
      v_para_birimi,
      v_iban,
      v_alici,
      v_banka,
      p_vade_tarihi,
      v_odeme_aciklamasi,
      v_dagitim_id,
      coalesce(p_acil_mi, false),
      false,
      false,
      false,
      false
    )
    RETURNING id INTO v_kart_id;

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
        v_kullanici_id,
        'mobil',
        'kart_olusturuldu',
        'Toplu tahsilat kartı yayınlandı: ' || v_odeme_aciklamasi,
        false,
        'gerekmiyor'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;

    v_adet := v_adet + 1;
  END LOOP;

  IF v_adet = 0 THEN
    RAISE EXCEPTION 'Seçilen kullanıcılar arasında geçerli aktif panel üyesi bulunamadı.';
  END IF;

  RETURN QUERY SELECT v_adet, v_dagitim_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_ayarlari_guncelle(
  p_panel_id uuid,
  p_ad text,
  p_finans_katmani_aktif boolean,
  p_aktif_arketipler text[],
  p_etiket_basligi text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_temiz_ad text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'panel_ayar') THEN
    RAISE EXCEPTION 'Panel ayarlarını güncelleme yetkiniz yok.';
  END IF;

  v_temiz_ad := NULLIF(btrim(coalesce(p_ad, '')), '');
  IF v_temiz_ad IS NULL THEN
    RAISE EXCEPTION 'Panel adı boş bırakılamaz.';
  END IF;

  UPDATE public.paneller
  SET
    ad = v_temiz_ad,
    finans_katmani_aktif = COALESCE(p_finans_katmani_aktif, true),
    aktif_arketipler = COALESCE(p_aktif_arketipler, ARRAY['surec_gorev']),
    etiket_basligi = NULLIF(btrim(coalesce(p_etiket_basligi, '')), '')
  WHERE id = p_panel_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_sessiz_saat_guncelle(
  p_panel_id uuid,
  p_aktif boolean,
  p_baslangic text,
  p_bitis text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
  v_baslangic_metin text;
  v_bitis_metin text;
  v_baslangic time;
  v_bitis time;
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'panel_ayar') THEN
    RAISE EXCEPTION 'Panel sessiz saat ayarını değiştirme yetkiniz yok.';
  END IF;

  v_baslangic_metin := btrim(coalesce(p_baslangic, '22:00'));
  v_bitis_metin := btrim(coalesce(p_bitis, '08:00'));

  IF v_baslangic_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz başlangıç saati formatı. HH:MM kullanınız.';
  END IF;

  IF v_bitis_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz bitiş saati formatı. HH:MM kullanınız.';
  END IF;

  v_baslangic := v_baslangic_metin::time;
  v_bitis := v_bitis_metin::time;

  UPDATE public.paneller
  SET sessiz_saat_aktif = coalesce(p_aktif, false),
      sessiz_baslangic = v_baslangic,
      sessiz_bitis = v_bitis
  WHERE id = p_panel_id;

  RETURN jsonb_build_object(
    'panel_id', p_panel_id,
    'sessiz_saat_aktif', coalesce(p_aktif, false),
    'sessiz_baslangic', to_char(v_baslangic, 'HH24:MI'),
    'sessiz_bitis', to_char(v_bitis, 'HH24:MI')
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_koprusu_talep_et(
  p_kaynak_panel_id uuid,
  p_hedef_panel_id uuid,
  p_kopru_tipi text DEFAULT 'operasyonel'::text,
  p_aciklama text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_kaynak_tip TEXT;
  v_hedef_tip TEXT;
  v_mevcut_durum TEXT;
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_kaynak_panel_id, v_uid, 'panel_ayar') THEN
    RAISE EXCEPTION 'Köprü talebi için kaynak panelde panel ayar yetkisine sahip olmalısınız.' USING ERRCODE = '42501';
  END IF;

  IF p_kaynak_panel_id = p_hedef_panel_id THEN
    RAISE EXCEPTION 'Bir panel kendisine bağlanamaz.' USING ERRCODE = '22023';
  END IF;

  SELECT tip::text INTO v_kaynak_tip FROM public.paneller WHERE id = p_kaynak_panel_id AND kapatildi_tarih IS NULL;
  SELECT tip::text INTO v_hedef_tip FROM public.paneller WHERE id = p_hedef_panel_id AND kapatildi_tarih IS NULL;

  IF v_kaynak_tip IS NULL OR v_hedef_tip IS NULL THEN
    RAISE EXCEPTION 'Kaynak veya hedef panel bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF v_kaynak_tip = 'kisisel' OR v_hedef_tip = 'kisisel' THEN
    RAISE EXCEPTION 'Bireysel alan ile kurumsal panel arasında köprü kurulamaz.' USING ERRCODE = '22023';
  END IF;

  SELECT durum INTO v_mevcut_durum
  FROM public.panel_kopruleri
  WHERE (kaynak_panel_id = p_kaynak_panel_id AND hedef_panel_id = p_hedef_panel_id)
     OR (kaynak_panel_id = p_hedef_panel_id AND hedef_panel_id = p_kaynak_panel_id)
  ORDER BY guncellenme_tarihi DESC NULLS LAST
  LIMIT 1;

  IF v_mevcut_durum IN ('aktif', 'beklemede') THEN
    RAISE EXCEPTION 'Bu iki panel arasında zaten aktif veya bekleyen bir köprü bulunuyor.' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.panel_kopruleri (
    kaynak_panel_id, hedef_panel_id, kopru_tipi, durum,
    olusturan_kullanici_id, onaylayan_kullanici_id, aciklama
  )
  VALUES (
    p_kaynak_panel_id, p_hedef_panel_id, p_kopru_tipi, 'beklemede',
    v_uid, NULL, NULLIF(trim(COALESCE(p_aciklama, '')), '')
  )
  ON CONFLICT (kaynak_panel_id, hedef_panel_id) DO UPDATE
    SET durum = 'beklemede',
        kopru_tipi = EXCLUDED.kopru_tipi,
        olusturan_kullanici_id = v_uid,
        onaylayan_kullanici_id = NULL,
        aciklama = EXCLUDED.aciklama,
        guncellenme_tarihi = now()
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'kopru_id', v_id,
    'durum', 'beklemede'
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_koprusu_yanitla(
  p_kopru_id uuid,
  p_karar text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_kopru RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  IF p_karar NOT IN ('aktif', 'reddedildi', 'sonlandirildi') THEN
    RAISE EXCEPTION 'Geçersiz köprü kararı.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_kopru FROM public.panel_kopruleri WHERE id = p_kopru_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Köprü kaydı bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF p_karar = 'sonlandirildi' THEN
    IF NOT (
      public.panel_yetkisi_var_mi(v_kopru.kaynak_panel_id, v_uid, 'panel_ayar')
      OR public.panel_yetkisi_var_mi(v_kopru.hedef_panel_id, v_uid, 'panel_ayar')
    ) THEN
      RAISE EXCEPTION 'Köprüyü sonlandırma yetkiniz yok.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.panel_yetkisi_var_mi(v_kopru.hedef_panel_id, v_uid, 'panel_ayar') THEN
      RAISE EXCEPTION 'Köprü talebini yalnızca hedef panelde panel ayar yetkisine sahip yönetici onaylayabilir.' USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.panel_kopruleri
  SET durum = p_karar,
      onaylayan_kullanici_id = CASE WHEN p_karar = 'aktif' THEN v_uid ELSE onaylayan_kullanici_id END,
      guncellenme_tarihi = now()
  WHERE id = p_kopru_id;

  RETURN jsonb_build_object('ok', TRUE, 'kopru_id', p_kopru_id, 'durum', p_karar);
END;
$function$;

CREATE OR REPLACE FUNCTION public.sureli_davet_olustur(
  p_panel_id uuid,
  p_sure_dakika integer,
  p_maks_kullanim integer DEFAULT NULL::integer,
  p_etiket text DEFAULT NULL::text
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamp with time zone,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
  v_karakterler text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_kod text;
  v_deneme integer := 0;
  v_i integer;
  v_yeni_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF p_sure_dakika IS NULL OR p_sure_dakika < 5 OR p_sure_dakika > 43200 THEN
    RAISE EXCEPTION 'Davet süresi 5 dakika ile 30 gün (43200 dk) arasında olmalıdır.';
  END IF;

  IF p_maks_kullanim IS NOT NULL AND p_maks_kullanim < 1 THEN
    RAISE EXCEPTION 'Maksimum kullanım sayısı en az 1 olmalıdır.';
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'uye_yonet') THEN
    RAISE EXCEPTION 'Davet oluşturmak için üye yönetim yetkiniz olmalıdır.';
  END IF;

  LOOP
    v_deneme := v_deneme + 1;
    v_kod := 'DVT-';
    FOR v_i IN 1..6 LOOP
      v_kod := v_kod || substr(v_karakterler, 1 + CAST(floor(random() * length(v_karakterler)) AS integer), 1);
    END LOOP;

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.panel_davetleri pd WHERE pd.davet_kodu = v_kod
    );

    IF v_deneme > 25 THEN
      RAISE EXCEPTION 'Benzersiz davet kodu üretilemedi, lütfen tekrar deneyin.';
    END IF;
  END LOOP;

  INSERT INTO public.panel_davetleri (
    panel_id,
    olusturan_id,
    davet_kodu,
    etiket,
    bitis_tarihi,
    maks_kullanim,
    kullanim_sayisi,
    aktif
  )
  VALUES (
    p_panel_id,
    auth.uid(),
    v_kod,
    NULLIF(btrim(coalesce(p_etiket, '')), ''),
    now() + make_interval(mins => p_sure_dakika),
    p_maks_kullanim,
    0,
    true
  )
  RETURNING public.panel_davetleri.id INTO v_yeni_id;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.id = v_yeni_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_davetlerini_listele(p_panel_id uuid)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamp with time zone,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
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

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_kullanici_id, 'uye_yonet') THEN
    RAISE EXCEPTION 'Panel davetlerini görüntülemek için üye yönetim yetkiniz olmalıdır.';
  END IF;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.panel_id = p_panel_id
  ORDER BY pd.olusturma_tarihi DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sureli_davet_iptal_et(p_davet_id uuid)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamp with time zone,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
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

  SELECT pd.panel_id
  INTO v_panel_id
  FROM public.panel_davetleri pd
  WHERE pd.id = p_davet_id;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'Davet kaydı bulunamadı.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(v_panel_id, v_kullanici_id, 'uye_yonet') THEN
    RAISE EXCEPTION 'Daveti iptal etmek için üye yönetim yetkiniz olmalıdır.';
  END IF;

  UPDATE public.panel_davetleri pd
  SET aktif = false
  WHERE pd.id = p_davet_id;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.id = p_davet_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cemberden_panele_davet_et(
  p_panel_id uuid,
  p_hedef_auth_user_id uuid,
  p_rol text DEFAULT 'katilimci'::text,
  p_sapka_etiketi text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_benim_uid uuid;
  v_benim_rol text;
  v_panel_adi text;
  v_hedef_uid uuid;
  v_temiz_rol text;
  v_temiz_etiket text;
  v_talep_id uuid;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT k.id INTO v_benim_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_auth_uid AND k.aktif_mi = true
  LIMIT 1;

  IF v_benim_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_benim_uid, 'uye_yonet') THEN
    RAISE EXCEPTION 'Panele üye davet etme yetkiniz yok.';
  END IF;

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_benim_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  SELECT p.ad INTO v_panel_adi
  FROM public.paneller p
  WHERE p.id = p_panel_id AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel_adi IS NULL THEN
    RAISE EXCEPTION 'Panel bulunamadı veya aktif değil.';
  END IF;

  IF p_hedef_auth_user_id IS NULL OR p_hedef_auth_user_id = v_auth_uid THEN
    RAISE EXCEPTION 'Geçerli bir bağlantı seçiniz.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.personal_connections pc
    WHERE pc.status::text = 'accepted'
      AND (
        (pc.requester_id = v_auth_uid AND pc.addressee_id = p_hedef_auth_user_id)
        OR (pc.addressee_id = v_auth_uid AND pc.requester_id = p_hedef_auth_user_id)
      )
  ) THEN
    RAISE EXCEPTION 'Bu kişiyle onaylı bir çember bağlantınız bulunmuyor.';
  END IF;

  SELECT k.id INTO v_hedef_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = p_hedef_auth_user_id AND k.aktif_mi = true
  LIMIT 1;

  IF v_hedef_uid IS NULL THEN
    RAISE EXCEPTION 'Hedef kullanıcı profili bulunamadı.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = p_panel_id
      AND pu.kullanici_id = v_hedef_uid
      AND pu.ayrilma_tarihi IS NULL
  ) THEN
    RAISE EXCEPTION 'Bu kişi zaten panelin aktif üyesi.';
  END IF;

  v_temiz_rol := CASE
    WHEN COALESCE(p_rol, '') IN (
      'yedek_sahip',
      'yonetici',
      'muhasebeci',
      'saha_gorevlisi',
      'katilimci',
      'mali_musavir_denetci'
    ) THEN p_rol
    ELSE 'katilimci'
  END;

  IF v_temiz_rol = 'yedek_sahip' AND COALESCE(v_benim_rol, '') <> 'sahip' THEN
    RAISE EXCEPTION 'Genel Müdür / Ortak rolüyle davet yalnızca Patron / Kurucu tarafından gönderilebilir.';
  END IF;

  v_temiz_etiket := NULLIF(btrim(coalesce(p_sapka_etiketi, '')), '');

  SELECT pdt.id INTO v_talep_id
  FROM public.panel_davet_talepleri pdt
  WHERE pdt.panel_id = p_panel_id
    AND pdt.hedef_kullanici_id = v_hedef_uid
    AND pdt.durum = 'beklemede'
  ORDER BY pdt.olusturulma_tarihi DESC
  LIMIT 1;

  IF v_talep_id IS NOT NULL THEN
    UPDATE public.panel_davet_talepleri
    SET
      davet_eden_kullanici_id = v_benim_uid,
      rol = v_temiz_rol,
      sapka_etiketi = v_temiz_etiket,
      guncellenme_tarihi = now()
    WHERE id = v_talep_id;
  ELSE
    INSERT INTO public.panel_davet_talepleri (
      panel_id, davet_eden_kullanici_id, hedef_kullanici_id, rol, sapka_etiketi, durum
    )
    VALUES (
      p_panel_id, v_benim_uid, v_hedef_uid, v_temiz_rol, v_temiz_etiket, 'beklemede'
    )
    RETURNING id INTO v_talep_id;
  END IF;

  RETURN jsonb_build_object(
    'talep_id', v_talep_id,
    'hedef_kullanici_id', v_hedef_uid,
    'panel_adi', v_panel_adi
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_davetine_yanit_ver(
  p_talep_id uuid,
  p_karar text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_benim_uid uuid;
  v_talep record;
  v_panel_adi text;
  v_panel_tip text;
  v_etiket text;
  v_temiz_rol text;
  v_uye_rec public.panel_uyelikleri;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_karar NOT IN ('kabul', 'red') THEN
    RAISE EXCEPTION 'Geçersiz davet yanıtı.';
  END IF;

  SELECT k.id INTO v_benim_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid() AND k.aktif_mi = true
  LIMIT 1;

  IF v_benim_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  SELECT pdt.* INTO v_talep
  FROM public.panel_davet_talepleri pdt
  WHERE pdt.id = p_talep_id
    AND pdt.hedef_kullanici_id = v_benim_uid
    AND pdt.durum = 'beklemede'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bekleyen panel daveti bulunamadı.';
  END IF;

  SELECT p.ad, p.tip::text
  INTO v_panel_adi, v_panel_tip
  FROM public.paneller p
  WHERE p.id = v_talep.panel_id AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel_adi IS NULL THEN
    RAISE EXCEPTION 'Panel artık aktif değil.';
  END IF;

  IF p_karar = 'kabul' THEN
    v_etiket := COALESCE(
      NULLIF(btrim(v_talep.sapka_etiketi), ''),
      CASE
        WHEN v_panel_tip::text = 'kisisel' THEN 'ev_aile'
        ELSE 'is_mesai'
      END
    );

    v_temiz_rol := CASE
      WHEN v_talep.rol IN (
        'yedek_sahip',
        'yonetici',
        'muhasebeci',
        'saha_gorevlisi',
        'katilimci',
        'mali_musavir_denetci'
      ) THEN v_talep.rol
      ELSE 'katilimci'
    END;

    v_uye_rec := jsonb_populate_record(
      NULL::public.panel_uyelikleri,
      jsonb_build_object('rol', v_temiz_rol)
    );

    IF EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.panel_id = v_talep.panel_id
        AND pu.kullanici_id = v_benim_uid
    ) THEN
      UPDATE public.panel_uyelikleri
      SET
        rol = v_uye_rec.rol,
        sapka_etiketi = v_etiket,
        ozel_yetkiler = '{}'::jsonb,
        ayrilma_tarihi = NULL,
        engellendi_mi = false
      WHERE panel_id = v_talep.panel_id
        AND kullanici_id = v_benim_uid;
    ELSE
      INSERT INTO public.panel_uyelikleri (
        panel_id,
        kullanici_id,
        rol,
        sapka_etiketi,
        telefon_maskeli_mi,
        talep_yetkisi_acik_mi,
        sessize_alindi_mi,
        engellendi_mi
      )
      VALUES (
        v_talep.panel_id,
        v_benim_uid,
        v_uye_rec.rol,
        v_etiket,
        false,
        true,
        false,
        false
      );
    END IF;
  END IF;

  UPDATE public.panel_davet_talepleri
  SET
    durum = p_karar,
    guncellenme_tarihi = now()
  WHERE id = p_talep_id;

  RETURN v_panel_adi;
END;
$function$;

CREATE OR REPLACE FUNCTION public.panel_uyeden_cikar(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_hedef_rol text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF p_hedef_kullanici_id = v_uid THEN
    RAISE EXCEPTION 'Kendinizi bu ekrandan çıkaramazsınız.';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'uye_yonet') THEN
    RAISE EXCEPTION 'Üye çıkarma yetkiniz yok.';
  END IF;

  SELECT CASE WHEN pu.rol::text = 'ortak' THEN 'yedek_sahip' ELSE pu.rol::text END
  INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  SELECT CASE WHEN pu.rol::text = 'ortak' THEN 'yedek_sahip' ELSE pu.rol::text END
  INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = p_hedef_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_hedef_rol IS NULL THEN
    RAISE EXCEPTION 'Üye bulunamadı.';
  END IF;

  IF v_hedef_rol = 'sahip' THEN
    RAISE EXCEPTION 'Panel sahibi panelden çıkarılamaz.';
  END IF;

  IF v_hedef_rol = 'yedek_sahip' AND COALESCE(v_benim_rol, '') <> 'sahip' THEN
    RAISE EXCEPTION 'Genel Müdür / Ortak üyesi yalnızca Patron / Kurucu tarafından çıkarılabilir.';
  END IF;

  UPDATE public.panel_uyelikleri
  SET ayrilma_tarihi = now()
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.uye_unvan_guncelle(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid,
  p_ozel_unvan text,
  p_unvan_rengi text DEFAULT 'slate'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_temiz_unvan TEXT := NULLIF(trim(COALESCE(p_ozel_unvan, '')), '');
  v_renk TEXT := COALESCE(NULLIF(trim(p_unvan_rengi), ''), 'slate');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'uye_yonet') THEN
    RAISE EXCEPTION 'Unvan tanımlama yetkisi üye yönetimi yetkisine sahip yöneticilere aittir.' USING ERRCODE = '42501';
  END IF;

  IF v_renk NOT IN ('slate', 'blue', 'emerald', 'amber', 'rose', 'violet') THEN
    RAISE EXCEPTION 'Geçersiz rozet rengi.' USING ERRCODE = '22023';
  END IF;

  IF v_temiz_unvan IS NOT NULL AND length(v_temiz_unvan) > 32 THEN
    RAISE EXCEPTION 'Unvan en fazla 32 karakter olabilir.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.panel_uyelikleri
  SET ozel_unvan = v_temiz_unvan,
      unvan_rengi = v_renk
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Üye bu panelde bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'panel_id', p_panel_id,
    'kullanici_id', p_hedef_kullanici_id,
    'ozel_unvan', v_temiz_unvan,
    'unvan_rengi', v_renk
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.kart_aksiyon_isle(
  p_kart_id uuid,
  p_aksiyon text,
  p_beklenen_versiyon integer DEFAULT NULL::integer,
  p_hedef_katilimci_id uuid DEFAULT NULL::uuid,
  p_not text DEFAULT NULL::text,
  p_istemci_islem_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid;
  v_kart record;
  v_rol text;
  v_yonetici_mi boolean := false;
  v_baskasina_giden boolean := false;
  v_katilimci record;
  v_bekleyen_onayci_sayisi integer := 0;
  v_toplam_onayci integer := 0;
  v_onaylayan_sayisi integer := 0;
  v_esik_yuzde integer := 51;
  v_tamamlandi_mi boolean := false;
  v_yeni_durum text;
  v_hareket_etiketi text;
  v_temiz_not text;
  v_kart_rec public.kartlar;
  v_onceki_sonuc jsonb;
  v_sonuc jsonb;
  v_gerekli_tur integer := 0;
  v_gorsel_sayisi integer := 0;
  v_kalan_katilimci integer := 0;
  v_teyit_bekleyen_var boolean := false;
  v_hedef_ad text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF p_aksiyon NOT IN (
    'uygunum', 'sec', 'onayla', 'reddet', 'kapat', 'geri_cek', 'yeniden_ac',
    'teslim_et', 'kisi_onayla', 'revize_iste', 'gordum'
  ) THEN
    RAISE EXCEPTION 'Geçersiz kart aksiyonu: %', p_aksiyon;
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

  IF p_istemci_islem_id IS NOT NULL THEN
    SELECT ik.sonuc
    INTO v_onceki_sonuc
    FROM public.islem_idempotency_kayitlari ik
    WHERE ik.istemci_islem_id = p_istemci_islem_id
      AND ik.rpc_adi = 'kart_aksiyon_isle'
    LIMIT 1;

    IF v_onceki_sonuc IS NOT NULL THEN
      RETURN v_onceki_sonuc;
    END IF;
  END IF;

  SELECT *
  INTO v_kart
  FROM public.kartlar
  WHERE id = p_kart_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kart bulunamadı.';
  END IF;

  IF p_beklenen_versiyon IS NOT NULL AND v_kart.versiyon <> p_beklenen_versiyon THEN
    RAISE EXCEPTION 'Bu kart başka bir işlemle güncellendi (versiyon uyuşmazlığı).' USING ERRCODE = '40001';
  END IF;

  IF v_kart.durum::text IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi') THEN
    RAISE EXCEPTION 'Kapanmış veya iptal edilmiş kartta işlem yapılamaz.' USING ERRCODE = 'P0001';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_kart.panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol = 'mali_musavir_denetci' THEN
    RAISE EXCEPTION 'Salt-Okunur Denetim rolünde kart üzerinde işlem yapılamaz.';
  END IF;

  v_yonetici_mi := public.panel_yetkisi_var_mi(v_kart.panel_id, v_uid, 'teslimat_onayla')
    OR v_kart.gonderen_kullanici_id = v_uid;
  v_baskasina_giden := (v_kart.gonderen_kullanici_id = v_uid)
    AND v_kart.hedef_kullanici_id IS NOT NULL
    AND v_kart.hedef_kullanici_id <> v_uid;
  v_temiz_not := NULLIF(btrim(COALESCE(p_not, '')), '');

  IF p_aksiyon = 'gordum' THEN
    IF NOT COALESCE(v_kart.duyuru_modu, false) THEN
      RAISE EXCEPTION 'Gördüm aksiyonu yalnızca duyuru modundaki kartlarda kullanılabilir.';
    END IF;

    SELECT kk.*
    INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_uid
    LIMIT 1;

    IF NOT FOUND AND NOT (v_kart.hedef_kullanici_id = v_uid OR v_rol IS NOT NULL) THEN
      RAISE EXCEPTION 'Bu duyuru kartında işlem yapma yetkiniz yok.';
    END IF;

    IF FOUND THEN
      UPDATE public.kart_katilimcilari
      SET
        durum = 'tamamlandi',
        karar = 'onaylandi',
        karar_tarihi = COALESCE(karar_tarihi, now()),
        son_teslim_tarihi = COALESCE(son_teslim_tarihi, now())
      WHERE id = v_katilimci.id;

      SELECT count(*)
      INTO v_kalan_katilimci
      FROM public.kart_katilimcilari kk
      WHERE kk.kart_id = p_kart_id
        AND kk.durum <> 'tamamlandi';
    ELSE
      v_kalan_katilimci := 0;
    END IF;

    IF v_kalan_katilimci = 0 THEN
      v_yeni_durum := 'tamamlandi';
      v_hareket_etiketi := 'tamamlandi';
      v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));
      UPDATE public.kartlar
      SET
        durum = v_kart_rec.durum,
        kapanis_tarihi = COALESCE(kapanis_tarihi, now()),
        guncellenme_tarihi = now(),
        versiyon = COALESCE(versiyon, 1) + 1
      WHERE id = p_kart_id;
    ELSE
      v_yeni_durum := v_kart.durum::text;
      v_hareket_etiketi := 'gordu';
      UPDATE public.kartlar
      SET
        guncellenme_tarihi = now(),
        versiyon = COALESCE(versiyon, 1) + 1
      WHERE id = p_kart_id;
    END IF;

  ELSIF p_aksiyon = 'teslim_et' THEN
    SELECT kk.*
    INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_uid
    LIMIT 1;

    IF NOT FOUND AND NOT (v_kart.hedef_kullanici_id = v_uid OR v_yonetici_mi) THEN
      RAISE EXCEPTION 'Bu kartı onaya gönderme yetkiniz yok.';
    END IF;

    IF FOUND AND v_katilimci.durum = 'tamamlandi' THEN
      RAISE EXCEPTION 'Sizin göreviniz zaten onaylanıp kapatılmıştır.';
    END IF;

    v_gerekli_tur := COALESCE(
      CASE WHEN FOUND THEN v_katilimci.revize_turu ELSE NULL END,
      v_kart.revize_turu,
      0
    );

    IF COALESCE(v_kart.gorsel_zorunlu, false) THEN
      SELECT count(*)
      INTO v_gorsel_sayisi
      FROM public.kart_ekleri ke
      WHERE ke.kart_id = p_kart_id
        AND ke.yukleyen_id = v_uid
        AND COALESCE(ke.revize_turu, 0) >= v_gerekli_tur;

      IF v_gorsel_sayisi = 0 THEN
        IF v_gerekli_tur > 0 THEN
          RAISE EXCEPTION 'Revize sonrası tekrar onaya göndermek için en az 1 yeni kanıt görseli eklemelisiniz.' USING ERRCODE = 'P0001';
        ELSE
          RAISE EXCEPTION 'Bu kartı onaya göndermek için en az 1 kanıt görseli eklemelisiniz.' USING ERRCODE = 'P0001';
        END IF;
      END IF;
    END IF;

    IF FOUND THEN
      UPDATE public.kart_katilimcilari
      SET
        durum = 'teyit_bekliyor',
        son_teslim_tarihi = now(),
        revize_notu = NULL
      WHERE id = v_katilimci.id;
    END IF;

    v_yeni_durum := 'teyit_bekliyor';
    v_hareket_etiketi := 'teslim_edildi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'kisi_onayla' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Katılımcıyı onaylama yetkiniz yok.';
    END IF;

    IF p_hedef_katilimci_id IS NOT NULL THEN
      SELECT kk.* INTO v_katilimci
      FROM public.kart_katilimcilari kk
      WHERE kk.id = p_hedef_katilimci_id
        AND kk.kart_id = p_kart_id
      LIMIT 1;
    ELSE
      SELECT kk.* INTO v_katilimci
      FROM public.kart_katilimcilari kk
      WHERE kk.kart_id = p_kart_id
        AND kk.durum = 'teyit_bekliyor'
      ORDER BY kk.sira_no ASC
      LIMIT 1;
    END IF;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Onaylanacak katılımcı kaydı bulunamadı.';
    END IF;

    IF COALESCE(v_kart.kapanis_modu, 'herkes_ayri') = 'tek_kisi_yeterli' THEN
      UPDATE public.kart_katilimcilari
      SET
        durum = 'tamamlandi',
        karar = 'onaylandi',
        karar_tarihi = COALESCE(karar_tarihi, now()),
        revize_notu = NULL
      WHERE kart_id = p_kart_id;

      v_kalan_katilimci := 0;
    ELSE
      UPDATE public.kart_katilimcilari
      SET
        durum = 'tamamlandi',
        karar = 'onaylandi',
        karar_tarihi = now(),
        revize_notu = NULL
      WHERE id = v_katilimci.id;

      SELECT count(*)
      INTO v_kalan_katilimci
      FROM public.kart_katilimcilari
      WHERE kart_id = p_kart_id
        AND durum <> 'tamamlandi';
    END IF;

    IF v_kalan_katilimci = 0 THEN
      v_yeni_durum := 'tamamlandi';
      v_hareket_etiketi := 'tamamlandi';
      v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));
      UPDATE public.kartlar
      SET
        durum = v_kart_rec.durum,
        kapanis_tarihi = now(),
        guncellenme_tarihi = now(),
        versiyon = COALESCE(versiyon, 1) + 1
      WHERE id = p_kart_id;
    ELSE
      SELECT EXISTS (
        SELECT 1 FROM public.kart_katilimcilari
        WHERE kart_id = p_kart_id AND durum = 'teyit_bekliyor'
      ) INTO v_teyit_bekleyen_var;

      v_yeni_durum := CASE WHEN v_teyit_bekleyen_var THEN 'teyit_bekliyor' ELSE 'islemde' END;
      v_hareket_etiketi := 'kisi_onaylandi';
      v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

      SELECT k.ad_soyad INTO v_hedef_ad
      FROM public.kullanicilar k
      WHERE k.id = v_katilimci.kullanici_id
      LIMIT 1;

      IF v_temiz_not IS NULL AND v_hedef_ad IS NOT NULL THEN
        v_temiz_not := v_hedef_ad || ' teslimatı onaylandı';
      END IF;

      UPDATE public.kartlar
      SET
        durum = v_kart_rec.durum,
        guncellenme_tarihi = now(),
        versiyon = COALESCE(versiyon, 1) + 1
      WHERE id = p_kart_id;
    END IF;

  ELSIF p_aksiyon = 'revize_iste' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Revize isteme yetkiniz yok.';
    END IF;

    IF v_temiz_not IS NULL THEN
      RAISE EXCEPTION 'Revize isterken kısa bir açıklama yazmalısınız.' USING ERRCODE = 'P0001';
    END IF;

    IF p_hedef_katilimci_id IS NOT NULL THEN
      UPDATE public.kart_katilimcilari
      SET
        durum = 'revize_bekliyor',
        revize_notu = v_temiz_not,
        revize_turu = COALESCE(revize_turu, 0) + 1
      WHERE id = p_hedef_katilimci_id
        AND kart_id = p_kart_id;
    ELSE
      UPDATE public.kart_katilimcilari
      SET
        durum = 'revize_bekliyor',
        revize_notu = v_temiz_not,
        revize_turu = COALESCE(revize_turu, 0) + 1
      WHERE kart_id = p_kart_id
        AND durum = 'teyit_bekliyor';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.kart_katilimcilari
      WHERE kart_id = p_kart_id AND durum = 'teyit_bekliyor'
    ) INTO v_teyit_bekleyen_var;

    v_yeni_durum := CASE WHEN v_teyit_bekleyen_var THEN 'teyit_bekliyor' ELSE 'islemde' END;
    v_hareket_etiketi := 'revize_istendi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      son_revize_notu = v_temiz_not,
      revize_turu = COALESCE(revize_turu, 0) + 1,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'kapat' THEN
    IF v_kart.durum::text = 'ihtilafli' THEN
      RAISE EXCEPTION 'İhtilaflı kart kapatılamaz; önce yeniden onaya sunun veya geri çekin.' USING ERRCODE = 'P0001';
    END IF;

    IF v_baskasina_giden AND v_kart.kapanis::text IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN
      RAISE EXCEPTION 'Karşı onaylı kart tek taraflı kapatılamaz. Karşı tarafın onayı bekleniyor veya kartı geri çekebilirsiniz.' USING ERRCODE = 'P0001';
    END IF;

    IF NOT (v_yonetici_mi OR v_kart.hedef_kullanici_id = v_uid) THEN
      RAISE EXCEPTION 'Bu kartı kapatma yetkiniz yok.';
    END IF;

    IF COALESCE(v_kart.gorsel_zorunlu, false) AND NOT v_yonetici_mi THEN
      SELECT count(*)
      INTO v_gorsel_sayisi
      FROM public.kart_ekleri ke
      WHERE ke.kart_id = p_kart_id
        AND ke.yukleyen_id = v_uid
        AND COALESCE(ke.revize_turu, 0) >= COALESCE(v_kart.revize_turu, 0);

      IF v_gorsel_sayisi = 0 THEN
        RAISE EXCEPTION 'Bu kartı kapatmak için en az 1 kanıt görseli eklemelisiniz.' USING ERRCODE = 'P0001';
      END IF;
    END IF;

    UPDATE public.kart_katilimcilari
    SET
      durum = 'tamamlandi',
      karar = 'onaylandi',
      karar_tarihi = COALESCE(karar_tarihi, now()),
      revize_notu = NULL
    WHERE kart_id = p_kart_id
      AND durum <> 'tamamlandi';

    v_yeni_durum := 'tamamlandi';
    v_hareket_etiketi := 'tamamlandi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'geri_cek' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Bu kartı geri çekme yetkiniz yok.';
    END IF;

    v_yeni_durum := 'gecersiz_kilindi';
    v_hareket_etiketi := 'gecersiz_kilindi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = COALESCE(v_temiz_not, gecersiz_kilinma_gerekcesi, 'Gönderen tarafından geri çekildi'),
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'yeniden_ac' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Bu kartı yeniden onaya sunma yetkiniz yok.';
    END IF;

    IF v_kart.durum::text <> 'ihtilafli' THEN
      RAISE EXCEPTION 'Yalnızca ihtilaflı kart yeniden onaya sunulabilir.';
    END IF;

    UPDATE public.kart_katilimcilari
    SET
      karar = 'bekliyor',
      karar_tarihi = NULL,
      durum = 'acik'
    WHERE kart_id = p_kart_id
      AND karar = 'reddedildi';

    v_yeni_durum := 'teyit_bekliyor';
    v_hareket_etiketi := 'yeniden_acildi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = NULL,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'uygunum' THEN
    IF v_kart.kapanis::text <> 'havuz_secim' THEN
      RAISE EXCEPTION 'Bu kart havuz seçimi akışında değil.';
    END IF;

    INSERT INTO public.kart_katilimcilari (kart_id, kullanici_id, katilim_tipi, sira_no, karar, karar_tarihi, durum)
    VALUES (p_kart_id, v_uid, 'talip', 1, 'uygunum', now(), 'acik')
    ON CONFLICT DO NOTHING;

    UPDATE public.kart_katilimcilari
    SET karar = 'uygunum', karar_tarihi = now()
    WHERE kart_id = p_kart_id AND kullanici_id = v_uid;

    v_yeni_durum := 'islemde';
    v_hareket_etiketi := 'uygunum_bildirdi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'sec' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Havuz katılımcısı seçme yetkiniz yok.';
    END IF;

    SELECT kk.* INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.id = p_hedef_katilimci_id AND kk.kart_id = p_kart_id
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Seçilecek katılımcı bulunamadı.';
    END IF;

    UPDATE public.kart_katilimcilari
    SET karar = 'secildi', karar_tarihi = now(), durum = 'tamamlandi'
    WHERE id = p_hedef_katilimci_id;

    v_yeni_durum := 'tamamlandi';
    v_hareket_etiketi := 'tamamlandi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      hedef_kullanici_id = COALESCE(v_katilimci.kullanici_id, hedef_kullanici_id),
      ustlenen_kullanici_id = COALESCE(v_katilimci.kullanici_id, ustlenen_kullanici_id),
      durum = v_kart_rec.durum,
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'reddet' THEN
    IF v_temiz_not IS NULL THEN
      RAISE EXCEPTION 'İtiraz veya sorun bildirimi için gerekçe yazmanız zorunludur.' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.kart_katilimcilari
    SET karar = 'reddedildi', karar_tarihi = now()
    WHERE kart_id = p_kart_id AND kullanici_id = v_uid;

    v_yeni_durum := 'ihtilafli';
    v_hareket_etiketi := 'ihtilaf_acildi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = v_temiz_not,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'onayla' THEN
    SELECT kk.* INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_uid
      AND kk.katilim_tipi = 'onayci'
    ORDER BY kk.sira_no ASC
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.kart_katilimcilari
      SET karar = 'onaylandi', karar_tarihi = now(), durum = 'tamamlandi'
      WHERE id = v_katilimci.id;
    ELSIF NOT (v_kart.hedef_kullanici_id = v_uid OR v_yonetici_mi) THEN
      RAISE EXCEPTION 'Bu kartı onaylama yetkiniz yok.';
    END IF;

    SELECT count(*) FILTER (WHERE katilim_tipi = 'onayci'),
           count(*) FILTER (WHERE katilim_tipi = 'onayci' AND karar = 'onaylandi'),
           count(*) FILTER (WHERE katilim_tipi = 'onayci' AND karar <> 'onaylandi')
    INTO v_toplam_onayci, v_onaylayan_sayisi, v_bekleyen_onayci_sayisi
    FROM public.kart_katilimcilari
    WHERE kart_id = p_kart_id;

    IF v_kart.kapanis::text = 'cogunluk_onayi' AND v_toplam_onayci > 0 THEN
      v_esik_yuzde := COALESCE(v_kart.onay_esik_yuzde, 51);
      v_tamamlandi_mi := ((v_onaylayan_sayisi * 100.0) / v_toplam_onayci) >= v_esik_yuzde;
    ELSE
      v_tamamlandi_mi := (v_bekleyen_onayci_sayisi = 0);
    END IF;

    IF v_tamamlandi_mi THEN
      v_yeni_durum := 'tamamlandi';
      v_hareket_etiketi := 'tamamlandi';
    ELSE
      v_yeni_durum := 'teyit_bekliyor';
      v_hareket_etiketi := 'teyit_istendi';
    END IF;

    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      kapanis_tarihi = CASE WHEN v_yeni_durum = 'tamamlandi' THEN now() ELSE kapanis_tarihi END,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;
  END IF;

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
      p_kart_id,
      v_uid,
      'mobil',
      v_hareket_etiketi,
      COALESCE(
        v_temiz_not,
        CASE p_aksiyon
          WHEN 'gordum' THEN 'Duyuru görüldü'
          WHEN 'teslim_et' THEN 'Teslim edildi, onay bekleniyor'
          WHEN 'kisi_onayla' THEN 'Katılımcı onaylandı'
          WHEN 'revize_iste' THEN 'Revize istendi'
          WHEN 'onayla' THEN 'Onay kaydedildi'
          WHEN 'kapat' THEN 'Kart tamamlandı'
          WHEN 'reddet' THEN 'İtiraz edildi'
          WHEN 'yeniden_ac' THEN 'Kart yeniden onaya sunuldu'
          WHEN 'geri_cek' THEN 'Kart geri çekildi'
          WHEN 'sec' THEN 'Katılımcı seçildi'
          ELSE 'İşlem güncellendi'
        END
      ),
      v_yeni_durum = 'teyit_bekliyor',
      CASE
        WHEN v_yeni_durum = 'tamamlandi' THEN 'onaylandi'
        WHEN v_yeni_durum = 'teyit_bekliyor' THEN 'bekliyor'
        WHEN v_yeni_durum = 'ihtilafli' THEN 'itiraz'
        ELSE 'gerekmiyor'
      END
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  v_sonuc := jsonb_build_object(
    'kart_id', p_kart_id,
    'durum', v_yeni_durum,
    'aksiyon', p_aksiyon
  );

  IF p_istemci_islem_id IS NOT NULL THEN
    INSERT INTO public.islem_idempotency_kayitlari (
      istemci_islem_id,
      rpc_adi,
      sonuc
    )
    VALUES (
      p_istemci_islem_id,
      'kart_aksiyon_isle',
      v_sonuc
    )
    ON CONFLICT (istemci_islem_id) DO NOTHING;
  END IF;

  RETURN v_sonuc;
END;
$function$;

-- 5. RLS Politikalarının 7 Kademeli Yetki Motoruyla Eşitlenmesi
DROP POLICY IF EXISTS kart_ekleme ON public.kartlar;
CREATE POLICY kart_ekleme ON public.kartlar
  FOR INSERT
  WITH CHECK (
    gonderen_kullanici_id = public.aktif_kullanici_id()
    AND public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kart_olustur')
  );

DROP POLICY IF EXISTS kart_guncelleme ON public.kartlar;
CREATE POLICY kart_guncelleme ON public.kartlar
  FOR UPDATE
  USING (
    NOT public.panel_uyesi_mi(panel_id, ARRAY['mali_musavir_denetci'::public.panel_rolu])
    AND (
      gonderen_kullanici_id = public.aktif_kullanici_id()
      OR hedef_kullanici_id = public.aktif_kullanici_id()
      OR (
        public.panel_uyesi_mi(panel_id, NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
        AND public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'teslimat_onayla')
      )
    )
  );

DROP POLICY IF EXISTS kart_mahremiyet_okuma ON public.kartlar;
CREATE POLICY kart_mahremiyet_okuma ON public.kartlar
  FOR SELECT
  USING (
    gonderen_kullanici_id = public.aktif_kullanici_id()
    OR hedef_kullanici_id = public.aktif_kullanici_id()
    OR public.kart_katilimcisi_mi(id)
    OR (
      hedef_birim_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.birim_uyeleri bu
        WHERE bu.birim_id = kartlar.hedef_birim_id
          AND bu.kullanici_id = public.aktif_kullanici_id()
          AND bu.ayrilma_tarihi IS NULL
      )
    )
    OR (
      public.panel_uyesi_mi(panel_id, NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
      AND (
        public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'teslimat_onayla')
        OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_gor')
      )
    )
    OR (
      ortak_vitrin = true
      AND public.panel_uyesi_mi(panel_id, NULL::public.panel_rolu[], 'izole_topluluk'::public.iliski_halkasi)
    )
    OR (
      dis_baglanti_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.dis_baglantilar db
        WHERE db.id = kartlar.dis_baglanti_id
          AND db.hedef_kullanici_id = public.aktif_kullanici_id()
      )
    )
  );

DROP POLICY IF EXISTS finans_hareketleri_okuma ON public.finans_hareketleri;
CREATE POLICY finans_hareketleri_okuma ON public.finans_hareketleri
  FOR SELECT
  USING (
    (
      public.panel_uyesi_mi(panel_id, NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
      AND (
        public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_gor')
        OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_yaz')
      )
    )
    OR (
      dis_baglanti_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.dis_baglantilar db
        WHERE db.id = finans_hareketleri.dis_baglanti_id
          AND db.hedef_kullanici_id = public.aktif_kullanici_id()
      )
    )
    OR (
      kart_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.kartlar k
        WHERE k.id = finans_hareketleri.kart_id
          AND (
            k.hedef_kullanici_id = public.aktif_kullanici_id()
            OR k.gonderen_kullanici_id = public.aktif_kullanici_id()
          )
      )
    )
  );

DROP POLICY IF EXISTS finans_hareketleri_ekleme ON public.finans_hareketleri;
CREATE POLICY finans_hareketleri_ekleme ON public.finans_hareketleri
  FOR INSERT
  WITH CHECK (
    olusturan_kullanici_id = public.aktif_kullanici_id()
    AND public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_yaz')
  );

DROP POLICY IF EXISTS finans_hareketleri_guncelleme ON public.finans_hareketleri;
CREATE POLICY finans_hareketleri_guncelleme ON public.finans_hareketleri
  FOR UPDATE
  USING (
    public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_yaz')
    OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'ters_kayit')
  );

DROP POLICY IF EXISTS panel_uyelik_okuma ON public.panel_uyelikleri;
CREATE POLICY panel_uyelik_okuma ON public.panel_uyelikleri
  FOR SELECT
  USING (
    kullanici_id = public.aktif_kullanici_id()
    OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'uye_yonet')
    OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'teslimat_onayla')
    OR public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'kasa_gor')
  );

DROP POLICY IF EXISTS panel_davetleri_yonetim ON public.panel_davetleri;
CREATE POLICY panel_davetleri_yonetim ON public.panel_davetleri
  FOR ALL
  USING (public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'uye_yonet'))
  WITH CHECK (public.panel_yetkisi_var_mi(panel_id, public.aktif_kullanici_id(), 'uye_yonet'));

DROP POLICY IF EXISTS kart_katilimcilari_okuma ON public.kart_katilimcilari;
CREATE POLICY kart_katilimcilari_okuma ON public.kart_katilimcilari
  FOR SELECT
  USING (
    kullanici_id = public.aktif_kullanici_id()
    OR (
      dis_baglanti_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.dis_baglantilar db
        WHERE db.id = kart_katilimcilari.dis_baglanti_id
          AND db.hedef_kullanici_id = public.aktif_kullanici_id()
      )
    )
    OR (
      public.panel_uyesi_mi(public.kart_panel_id_getir(kart_id), NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
      AND (
        public.panel_yetkisi_var_mi(public.kart_panel_id_getir(kart_id), public.aktif_kullanici_id(), 'teslimat_onayla')
        OR public.panel_yetkisi_var_mi(public.kart_panel_id_getir(kart_id), public.aktif_kullanici_id(), 'kasa_gor')
      )
    )
  );

DROP POLICY IF EXISTS kart_katilimcilari_yazma ON public.kart_katilimcilari;
CREATE POLICY kart_katilimcilari_yazma ON public.kart_katilimcilari
  FOR ALL
  USING (
    NOT public.panel_uyesi_mi(public.kart_panel_id_getir(kart_id), ARRAY['mali_musavir_denetci'::public.panel_rolu])
    AND (
      kullanici_id = public.aktif_kullanici_id()
      OR (
        public.panel_uyesi_mi(public.kart_panel_id_getir(kart_id), NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
        AND public.panel_yetkisi_var_mi(public.kart_panel_id_getir(kart_id), public.aktif_kullanici_id(), 'teslimat_onayla')
      )
    )
  )
  WITH CHECK (
    NOT public.panel_uyesi_mi(public.kart_panel_id_getir(kart_id), ARRAY['mali_musavir_denetci'::public.panel_rolu])
    AND (
      kullanici_id = public.aktif_kullanici_id()
      OR (
        public.panel_uyesi_mi(public.kart_panel_id_getir(kart_id), NULL::public.panel_rolu[], 'ic_ekip'::public.iliski_halkasi)
        AND public.panel_yetkisi_var_mi(public.kart_panel_id_getir(kart_id), public.aktif_kullanici_id(), 'teslimat_onayla')
      )
    )
  );

DROP POLICY IF EXISTS kart_katilim_notlari_select_policy ON public.kart_katilim_notlari;
CREATE POLICY kart_katilim_notlari_select_policy ON public.kart_katilim_notlari
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.kartlar k
      JOIN public.paneller p ON p.id = k.panel_id
      JOIN public.panel_uyelikleri pu ON pu.panel_id = k.panel_id
      WHERE k.id = kart_katilim_notlari.kart_id
        AND pu.kullanici_id = public.aktif_kullanici_id()
        AND pu.ayrilma_tarihi IS NULL
        AND COALESCE(pu.engellendi_mi, false) = false
        AND (
          p.bag_tipi::text <> 'yildiz_panel'
          OR public.panel_yetkisi_var_mi(k.panel_id, pu.kullanici_id, 'teslimat_onayla')
          OR k.gonderen_kullanici_id = pu.kullanici_id
          OR k.hedef_kullanici_id = pu.kullanici_id
          OR EXISTS (
            SELECT 1
            FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = k.id
              AND kk.kullanici_id = pu.kullanici_id
          )
        )
    )
  );

DROP POLICY IF EXISTS kart_ekleri_yetkili_ekleme ON public.kart_ekleri;
CREATE POLICY kart_ekleri_yetkili_ekleme ON public.kart_ekleri
  FOR INSERT
  WITH CHECK (
    kvkk_onayli = true
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      JOIN public.kartlar ka ON ka.id = kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ku.id = kart_ekleri.yukleyen_id
        AND ka.panel_id = kart_ekleri.panel_id
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1 FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = ka.id AND kk.kullanici_id = ku.id
          )
          OR public.panel_yetkisi_var_mi(ka.panel_id, ku.id, 'teslimat_onayla')
        )
    )
  );

DROP POLICY IF EXISTS kart_ekleri_yetkili_secim ON public.kart_ekleri;
CREATE POLICY kart_ekleri_yetkili_secim ON public.kart_ekleri
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      JOIN public.kartlar ka ON ka.id = kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1 FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = ka.id AND kk.kullanici_id = ku.id
          )
          OR public.panel_yetkisi_var_mi(ka.panel_id, ku.id, 'teslimat_onayla')
          OR public.panel_yetkisi_var_mi(ka.panel_id, ku.id, 'kasa_gor')
        )
    )
  );

DROP POLICY IF EXISTS kart_ekleri_yetkili_silme ON public.kart_ekleri;
CREATE POLICY kart_ekleri_yetkili_silme ON public.kart_ekleri
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          kart_ekleri.yukleyen_id = ku.id
          OR public.panel_yetkisi_var_mi(kart_ekleri.panel_id, ku.id, 'teslimat_onayla')
        )
    )
  );

-- 6. Güvenlik İzinleri (PUBLIC & anon REVOKE, sadece authenticated GRANT)
REVOKE ALL ON FUNCTION public.panel_yetkisi_var_mi(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_yetkisi_var_mi(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uyelerini_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uyelerini_getir(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.aktif_baglamlarimi_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aktif_baglamlarimi_getir() TO authenticated;

REVOKE ALL ON FUNCTION public.gorulebilir_panel_etiketleri() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gorulebilir_panel_etiketleri() TO authenticated;

REVOKE ALL ON FUNCTION public.hiyerarsik_alt_panellerimi_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hiyerarsik_alt_panellerimi_getir(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.kurumsal_finans_detay_getir(uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kurumsal_finans_detay_getir(uuid, integer, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.finans_hareketi_ekle(uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_ekle(uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text, text, date) TO authenticated;

REVOKE ALL ON FUNCTION public.finans_hareketi_tahsil_et(uuid, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_tahsil_et(uuid, text, date) TO authenticated;

REVOKE ALL ON FUNCTION public.finans_hareketi_ters_kayit(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_ters_kayit(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_tahsilat_ozeti_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_tahsilat_ozeti_getir(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.toplu_kart_dagit(uuid, uuid, text, public.arketip_tipi, boolean, numeric, text, public.iliski_halkasi, uuid[], text, jsonb, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toplu_kart_dagit(uuid, uuid, text, public.arketip_tipi, boolean, numeric, text, public.iliski_halkasi, uuid[], text, jsonb, date) TO authenticated;

REVOKE ALL ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_ayarlari_guncelle(uuid, text, boolean, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_ayarlari_guncelle(uuid, text, boolean, text[], text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_sessiz_saat_guncelle(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_sessiz_saat_guncelle(uuid, boolean, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_koprusu_talep_et(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_koprusu_talep_et(uuid, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_koprusu_yanitla(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_koprusu_yanitla(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.sureli_davet_olustur(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sureli_davet_olustur(uuid, integer, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_davetlerini_listele(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetlerini_listele(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.sureli_davet_iptal_et(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sureli_davet_iptal_et(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uyeden_cikar(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uyeden_cikar(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.uye_unvan_guncelle(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.uye_unvan_guncelle(uuid, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
