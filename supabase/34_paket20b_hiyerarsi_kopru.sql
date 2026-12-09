-- Paket 20B: Kurumsal Hiyerarsi, Yetki Bazli Kasa Izolasyonu ve Gercek Kopru Onay Akisi
-- Idempotent migration (DROP + CREATE OR REPLACE)

-- 1. panel_koprusu_talep_et:
--    - Kisisel panellerle kopru kurulmasini engelle
--    - Hedef panelde ayni kullanici yonetici olsa bile talebi ALWAYS 'beklemede' ac
CREATE OR REPLACE FUNCTION public.panel_koprusu_talep_et(
  p_kaynak_panel_id uuid,
  p_hedef_panel_id uuid,
  p_kopru_tipi text DEFAULT 'operasyonel'::text,
  p_aciklama text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

  IF NOT public.panel_uyesi_mi(p_kaynak_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[]) THEN
    RAISE EXCEPTION 'Köprü talebi için kaynak panelde yönetici olmalısınız.' USING ERRCODE = '42501';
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

-- 2. hiyerarsik_alt_panellerimi_getir:
--    Yalnizca cagiran kullanici ust panelde yonetici ise (sahip / yedek_sahip)
--    aktif onayli 'hiyerarsik' alt panelleri dondurur.
CREATE OR REPLACE FUNCTION public.hiyerarsik_alt_panellerimi_getir(
  p_ust_panel_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := public.aktif_kullanici_id();
  v_sonuc jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR p_ust_panel_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  IF NOT public.panel_uyesi_mi(p_ust_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[]) THEN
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

-- 3. kurumsal_finans_ozeti_getir:
--    p_panel_id IS NULL iken asla alakasiz panelleri birlestirmez.
--    p_alt_birimler_dahil = true ve yonetici ise yalnizca hiyerarsik alt birimleri ekler.
DROP FUNCTION IF EXISTS public.kurumsal_finans_ozeti_getir(uuid, integer);
DROP FUNCTION IF EXISTS public.kurumsal_finans_ozeti_getir(uuid, integer, boolean);

CREATE OR REPLACE FUNCTION public.kurumsal_finans_ozeti_getir(
  p_panel_id uuid DEFAULT NULL::uuid,
  p_donem_gun integer DEFAULT 30,
  p_alt_birimler_dahil boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
    v_yonetici_mi := public.panel_uyesi_mi(p_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[]);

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

-- 4. kurumsal_finans_detay_getir:
--    Ayni p_panel_id + p_alt_birimler_dahil izolasyonu
DROP FUNCTION IF EXISTS public.kurumsal_finans_detay_getir(uuid, integer);
DROP FUNCTION IF EXISTS public.kurumsal_finans_detay_getir(uuid, integer, boolean);

CREATE OR REPLACE FUNCTION public.kurumsal_finans_detay_getir(
  p_panel_id uuid DEFAULT NULL::uuid,
  p_donem_gun integer DEFAULT 30,
  p_alt_birimler_dahil boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
    v_yonetici_mi := public.panel_uyesi_mi(p_panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[]);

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
