-- 31_paket14_vadeli_finans_ve_sade_ozet.sql
-- Paket 14: Vadeli (Bekleyen) Gelir/Gider Altyapısı ve 3 Katmanlı Sade Kurumsal Özet
-- Tamamen idempotenttir ve mevcut 13 parametreli finans_hareketi_ekle çağrılarıyla %100 geriye uyumludur.

-- ============================================================================
-- 1) public.finans_hareketleri şema genişletmesi (durum & vade_tarihi)
-- ============================================================================
ALTER TABLE public.finans_hareketleri
  ADD COLUMN IF NOT EXISTS durum text NOT NULL DEFAULT 'gerceklesti',
  ADD COLUMN IF NOT EXISTS vade_tarihi date NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    WHERE c.conname = 'finans_hareketleri_durum_check'
      AND c.conrelid = 'public.finans_hareketleri'::regclass
  ) THEN
    ALTER TABLE public.finans_hareketleri
      ADD CONSTRAINT finans_hareketleri_durum_check
      CHECK (durum IN ('gerceklesti', 'bekliyor'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finans_hareketleri_panel_durum_vade
  ON public.finans_hareketleri (panel_id, durum, vade_tarihi)
  WHERE iptal_edildi = FALSE;

-- ============================================================================
-- 2) public.finans_hareketi_ekle — overload temizliği + p_durum & p_vade_tarihi
-- ============================================================================
DO $$
DECLARE
  v_proc record;
BEGIN
  FOR v_proc IN
    SELECT p.oid::regprocedure AS imza
    FROM pg_proc p
    INNER JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'finans_hareketi_ekle'
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s CASCADE', v_proc.imza);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.finans_hareketi_ekle(
  p_panel_id uuid,
  p_yon text,
  p_tutar numeric,
  p_kategori text DEFAULT NULL,
  p_odeme_kanali text DEFAULT 'havale_eft',
  p_islem_tarihi date DEFAULT NULL,
  p_kart_id uuid DEFAULT NULL,
  p_dis_baglanti_id uuid DEFAULT NULL,
  p_aciklama text DEFAULT NULL,
  p_para_birimi text DEFAULT 'TRY',
  p_istemci_islem_id uuid DEFAULT NULL,
  p_muhatap text DEFAULT NULL,
  p_belge_yolu text DEFAULT NULL,
  p_durum text DEFAULT 'gerceklesti',
  p_vade_tarihi date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol IS NULL OR v_rol NOT IN ('sahip', 'yedek_sahip', 'yonetici', 'saha_gorevlisi') THEN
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
$$;

REVOKE ALL ON FUNCTION public.finans_hareketi_ekle(
  uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text, text, date
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_ekle(
  uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text, text, date
) TO authenticated;

-- ============================================================================
-- 3) Yeni RPC: public.finans_hareketi_tahsil_et
-- ============================================================================
CREATE OR REPLACE FUNCTION public.finans_hareketi_tahsil_et(
  p_hareket_id uuid,
  p_odeme_kanali text DEFAULT NULL,
  p_islem_tarihi date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_hareket.panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol IS NULL OR v_rol NOT IN ('sahip', 'yedek_sahip', 'yonetici', 'saha_gorevlisi') THEN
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
$$;

REVOKE ALL ON FUNCTION public.finans_hareketi_tahsil_et(uuid, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_tahsil_et(uuid, text, date) TO authenticated;

-- ============================================================================
-- 4) public.kurumsal_finans_ozeti_getir — Gerçekleşen + Vadeli + Bekleyenler
-- ============================================================================
CREATE OR REPLACE FUNCTION public.kurumsal_finans_ozeti_getir(
  p_panel_id uuid DEFAULT NULL,
  p_donem_gun integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_gun integer := GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_baslangic date := CURRENT_DATE - GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_panel_idleri uuid[] := ARRAY[]::uuid[];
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

  SELECT COALESCE(array_agg(p.id), ARRAY[]::uuid[])
  INTO v_panel_idleri
  FROM public.paneller p
  INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
  WHERE pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
    AND COALESCE(p.aktif_mi, true) = true
    AND p.kapatildi_tarih IS NULL
    AND COALESCE(p.finans_katmani_aktif, true) = true
    AND p.tip::text <> 'kisisel'
    AND (p_panel_id IS NULL OR p.id = p_panel_id);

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

  -- Bölüm A: Gerçekleşen Gelir, Gider, Net Kasa ve 90g Trend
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

  -- Bölüm B: Açık Mali Kartlar + Bekleyen Vadeli Defter Kayıtları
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

  -- Bölüm D: Panel Kırılımı (net_nakit gerçekleşenlerden; bekleyen_tahsilat kartlar + vadeli defterden)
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
      ORDER BY yp.ad ASC
    ),
    '[]'::jsonb
  )
  INTO v_panel_kirilimi
  FROM yetkili_paneller yp
  LEFT JOIN panel_nakit pn ON pn.panel_id = yp.id
  LEFT JOIN panel_alacak_kart pak ON pak.panel_id = yp.id
  LEFT JOIN panel_alacak_defter pad ON pad.panel_id = yp.id;

  -- Bölüm E: Son Hareketler (LIMIT 25)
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

  -- Bölüm F: Bekleyen Vadeli Defter Kayıtları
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
$$;

REVOKE ALL ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer) TO authenticated;

-- ============================================================================
-- 5) public.kurumsal_finans_detay_getir — kanal kırılımında yalnızca gerçekleşenler
-- ============================================================================
CREATE OR REPLACE FUNCTION public.kurumsal_finans_detay_getir(
  p_panel_id uuid DEFAULT NULL,
  p_donem_gun integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_baslangic date := CURRENT_DATE - GREATEST(COALESCE(p_donem_gun, 30), 1);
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

  WITH yetkili_paneller AS (
    SELECT p.id
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  ham AS (
    SELECT
      fh.id,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN yetkili_paneller yp ON yp.id = fh.panel_id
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

  WITH yetkili_paneller AS (
    SELECT p.id
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  ham AS (
    SELECT fh.id, to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN yetkili_paneller yp ON yp.id = fh.panel_id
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
$$;

REVOKE ALL ON FUNCTION public.kurumsal_finans_detay_getir(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kurumsal_finans_detay_getir(uuid, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
