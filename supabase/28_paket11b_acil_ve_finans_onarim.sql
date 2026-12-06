-- Paket 11B: Acil Kart ENUM Onarımı + Gelir/Gider v_kart Onarımı + İşletme Finans Genişletmesi
-- Tamamen idempotenttir.

-- ============================================================================
-- 1) public.evrensel_kart_olustur — bildirim_kademesi, arketip, kapanis ENUM güvenli onarım
-- ============================================================================
CREATE OR REPLACE FUNCTION public.evrensel_kart_olustur(
  p_panel_id uuid,
  p_baslik text,
  p_sablon_id uuid DEFAULT NULL,
  p_arketip text DEFAULT NULL,
  p_kapanis text DEFAULT NULL,
  p_mali_kritik boolean DEFAULT false,
  p_aciklama text DEFAULT NULL,
  p_ozel_alanlar jsonb DEFAULT '{}'::jsonb,
  p_tutar numeric DEFAULT NULL,
  p_para_birimi text DEFAULT 'TRY',
  p_hedef_kullanici_id uuid DEFAULT NULL,
  p_dis_baglanti_id uuid DEFAULT NULL,
  p_ust_kart_id uuid DEFAULT NULL,
  p_bagimli_kart_id uuid DEFAULT NULL,
  p_hedef_miktar numeric DEFAULT NULL,
  p_birim text DEFAULT NULL,
  p_onay_esik_yuzde integer DEFAULT NULL,
  p_ortak_vitrin boolean DEFAULT false,
  p_acil_mi boolean DEFAULT false,
  p_katilimcilar jsonb DEFAULT NULL,
  p_periyot_gun integer DEFAULT NULL,
  p_sonraki_tetik_zamani timestamptz DEFAULT NULL,
  p_istemci_islem_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_rol text;
  v_arketip text;
  v_kapanis text;
  v_kalip text;
  v_mali_kritik boolean;
  v_durum text := 'iletilen';
  v_bildirim_kademesi text;
  v_kademe_tip_oid oid;
  v_kademe_typtype "char";
  v_kart_rec public.kartlar;
  v_kart_id uuid;
  v_kendine_mi boolean;
  v_baskasina_mi boolean;
  v_eleman jsonb;
  v_sira integer := 0;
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
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol IS NULL THEN
    RAISE EXCEPTION 'Bu panelde kart oluşturma yetkiniz yok.';
  END IF;

  IF v_rol = 'mali_musavir_denetci' THEN
    RAISE EXCEPTION 'Salt-Okunur Denetim rolünde yeni kart oluşturulamaz.';
  END IF;

  IF NULLIF(btrim(COALESCE(p_baslik, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Kart başlığı boş bırakılamaz.';
  END IF;

  v_arketip := COALESCE(NULLIF(btrim(p_arketip), ''), 'surec_gorev');
  v_kapanis := COALESCE(NULLIF(btrim(p_kapanis), ''), 'tekil');
  v_mali_kritik := COALESCE(p_mali_kritik, false) OR (v_arketip = 'transfer_deger');

  v_kendine_mi :=
    p_dis_baglanti_id IS NULL
    AND (p_hedef_kullanici_id IS NULL OR p_hedef_kullanici_id = v_uid)
    AND (p_katilimcilar IS NULL OR jsonb_array_length(p_katilimcilar) = 0);

  IF v_kendine_mi AND v_kapanis IN ('ikili_mutabakat', 'pasif_onay') THEN
    v_kapanis := 'tekil';
  END IF;

  v_baskasina_mi :=
    p_dis_baglanti_id IS NOT NULL
    OR (p_hedef_kullanici_id IS NOT NULL AND p_hedef_kullanici_id <> v_uid);

  v_kalip := CASE
    WHEN v_mali_kritik OR v_arketip = 'transfer_deger' THEN 'tahsilat_odeme'
    WHEN v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') THEN 'onay_mutabakat'
    WHEN v_kapanis = 'havuz_secim' THEN 'karar_katilim'
    ELSE 'gorev_havuz'
  END;

  IF v_kapanis = 'ikili_mutabakat' AND v_mali_kritik AND v_baskasina_mi THEN
    v_durum := 'islemde';
  ELSIF v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') AND NOT v_kendine_mi THEN
    v_durum := 'teyit_bekliyor';
  ELSE
    v_durum := 'iletilen';
  END IF;

  -- bildirim_kademesi sütununun gerçek tipini ve geçerli ENUM değerini çöz
  SELECT a.atttypid, t.typtype
  INTO v_kademe_tip_oid, v_kademe_typtype
  FROM pg_attribute a
  INNER JOIN pg_class c ON c.oid = a.attrelid
  INNER JOIN pg_namespace n ON n.oid = c.relnamespace
  INNER JOIN pg_type t ON t.oid = a.atttypid
  WHERE n.nspname = 'public'
    AND c.relname = 'kartlar'
    AND a.attname = 'bildirim_kademesi'
    AND a.attnum > 0
    AND NOT a.attisdropped
  LIMIT 1;

  IF v_kademe_typtype = 'e' THEN
    IF COALESCE(p_acil_mi, false) THEN
      SELECT e.enumlabel
      INTO v_bildirim_kademesi
      FROM pg_enum e
      WHERE e.enumtypid = v_kademe_tip_oid
        AND e.enumlabel IN ('acil', 'kirmizi', 'kirmizi_acil', 'kritik', 'yuksek', 'standart')
      ORDER BY array_position(
        ARRAY['acil', 'kirmizi', 'kirmizi_acil', 'kritik', 'yuksek', 'standart']::text[],
        e.enumlabel::text
      )
      LIMIT 1;
    ELSE
      SELECT e.enumlabel
      INTO v_bildirim_kademesi
      FROM pg_enum e
      WHERE e.enumtypid = v_kademe_tip_oid
        AND e.enumlabel IN ('standart', 'normal', 'acil')
      ORDER BY array_position(
        ARRAY['standart', 'normal', 'acil']::text[],
        e.enumlabel::text
      )
      LIMIT 1;
    END IF;

    IF v_bildirim_kademesi IS NULL THEN
      SELECT e.enumlabel
      INTO v_bildirim_kademesi
      FROM pg_enum e
      WHERE e.enumtypid = v_kademe_tip_oid
      ORDER BY e.enumsortorder
      LIMIT 1;
    END IF;
  ELSE
    v_bildirim_kademesi := CASE WHEN COALESCE(p_acil_mi, false) THEN 'acil' ELSE 'standart' END;
  END IF;

  v_kart_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object(
      'kalip', v_kalip,
      'arketip', v_arketip,
      'kapanis', v_kapanis,
      'durum', v_durum,
      'bildirim_kademesi', v_bildirim_kademesi
    )
  );

  INSERT INTO public.kartlar (
    panel_id,
    gonderen_kullanici_id,
    hedef_kullanici_id,
    dis_baglanti_id,
    sablon_id,
    ust_kart_id,
    bagimli_kart_id,
    kalip,
    arketip,
    kapanis,
    mali_kritik,
    durum,
    baslik,
    aciklama,
    ozel_alanlar,
    tutar,
    para_birimi,
    hedef_miktar,
    birim,
    onay_esik_yuzde,
    ortak_vitrin,
    acil_mi,
    bildirim_kademesi
  )
  VALUES (
    p_panel_id,
    v_uid,
    COALESCE(p_hedef_kullanici_id, CASE WHEN p_dis_baglanti_id IS NULL THEN v_uid ELSE NULL END),
    p_dis_baglanti_id,
    p_sablon_id,
    p_ust_kart_id,
    p_bagimli_kart_id,
    v_kart_rec.kalip,
    v_kart_rec.arketip,
    v_kart_rec.kapanis,
    v_mali_kritik,
    v_kart_rec.durum,
    btrim(p_baslik),
    NULLIF(btrim(COALESCE(p_aciklama, '')), ''),
    COALESCE(p_ozel_alanlar, '{}'::jsonb),
    p_tutar,
    COALESCE(NULLIF(btrim(p_para_birimi), ''), 'TRY'),
    p_hedef_miktar,
    NULLIF(btrim(COALESCE(p_birim, '')), ''),
    p_onay_esik_yuzde,
    COALESCE(p_ortak_vitrin, false),
    COALESCE(p_acil_mi, false),
    v_kart_rec.bildirim_kademesi
  )
  RETURNING id INTO v_kart_id;

  IF p_katilimcilar IS NOT NULL AND jsonb_array_length(p_katilimcilar) > 0 THEN
    FOR v_eleman IN SELECT * FROM jsonb_array_elements(p_katilimcilar) LOOP
      v_sira := v_sira + 1;
      INSERT INTO public.kart_katilimcilari (
        kart_id,
        kullanici_id,
        dis_baglanti_id,
        katilim_tipi,
        sira_no,
        karar
      )
      VALUES (
        v_kart_id,
        NULLIF(v_eleman->>'kullanici_id', '')::uuid,
        NULLIF(v_eleman->>'dis_baglanti_id', '')::uuid,
        COALESCE(NULLIF(v_eleman->>'katilim_tipi', ''), 'onayci'),
        COALESCE(NULLIF(v_eleman->>'sira_no', '')::integer, v_sira),
        'bekliyor'
      );
    END LOOP;
  ELSIF v_kapanis = 'ikili_mutabakat' AND v_mali_kritik AND v_baskasina_mi THEN
    INSERT INTO public.kart_katilimcilari (
      kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar
    )
    VALUES
      (v_kart_id, p_hedef_kullanici_id, p_dis_baglanti_id, 'onayci', 1, 'bekliyor'),
      (v_kart_id, v_uid, NULL, 'onayci', 2, 'bekliyor');
  ELSIF v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') AND v_baskasina_mi THEN
    INSERT INTO public.kart_katilimcilari (
      kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar
    )
    VALUES (
      v_kart_id, p_hedef_kullanici_id, p_dis_baglanti_id, 'onayci', 1, 'bekliyor'
    );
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
      v_kart_id,
      v_uid,
      'mobil',
      'kart_olusturuldu',
      'Kart oluşturuldu: ' || btrim(p_baslik),
      v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi'),
      CASE
        WHEN v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN 'bekliyor'
        ELSE 'gerekmiyor'
      END
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN v_kart_id;
END;
$$;

-- ============================================================================
-- 2) İşletme Finans Genişletmesi + finans_hareketi_ekle (v_kart Korumalı)
-- ============================================================================
ALTER TABLE public.finans_hareketleri
  ADD COLUMN IF NOT EXISTS kategori text,
  ADD COLUMN IF NOT EXISTS muhatap text,
  ADD COLUMN IF NOT EXISTS belge_yolu text,
  ADD COLUMN IF NOT EXISTS kaydeden_kullanici_id uuid REFERENCES public.kullanicilar(id) ON DELETE SET NULL;

-- Mevcut tüm finans_hareketi_ekle overload'larını temizle
DO $$
DECLARE
  v_imza text;
BEGIN
  FOR v_imza IN
    SELECT oid::regprocedure::text
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname = 'finans_hareketi_ekle'
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || v_imza || ' CASCADE';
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
  p_belge_yolu text DEFAULT NULL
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
    AND coalesce(pu.engellendi_mi, false) = false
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

  -- Kritik onarım: kart_id yalnızca NULL değilse v_kart sorgulanır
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

  -- İdempotency kontrolü (tablo sütunu mevcutsa)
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

  IF v_kart_var THEN
    BEGIN
      UPDATE public.kartlar
      SET odenen_tutar = COALESCE(odenen_tutar, 0) + p_tutar,
          guncellenme_tarihi = now()
      WHERE id = v_kart.id;
    EXCEPTION WHEN undefined_column THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object('id', v_hareket_id, 'tekrar_islem', false);
END;
$$;

REVOKE ALL ON FUNCTION public.finans_hareketi_ekle(
  uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finans_hareketi_ekle(
  uuid, text, numeric, text, text, date, uuid, uuid, text, text, uuid, text, text
) TO authenticated;

-- ============================================================================
-- 3) Kurumsal Finans Detay ve Kanal Kırılımı RPC'si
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
      AND coalesce(pu.engellendi_mi, false) = false
      AND coalesce(p.aktif_mi, true) = true
      AND coalesce(p.finans_katmani_aktif, true) = true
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
      COALESCE(NULLIF(h.j->>'odeme_kanali', ''), 'diger') AS odeme_kanali,
      COALESCE((h.j->>'tutar')::numeric, 0) AS tutar,
      COALESCE((h.j->>'iptal_edildi')::boolean, false) AS iptal_edildi,
      COALESCE(
        NULLIF(left(h.j->>'islem_tarihi', 10), '')::date,
        CURRENT_DATE
      ) AS islem_tarihi,
      NULLIF(h.j->>'kategori', '') AS kategori,
      NULLIF(h.j->>'muhatap', '') AS muhatap,
      NULLIF(h.j->>'belge_yolu', '') AS belge_yolu,
      COALESCE(
        NULLIF(h.j->>'kaydeden_kullanici_id', '')::uuid,
        NULLIF(h.j->>'olusturan_kullanici_id', '')::uuid,
        NULLIF(h.j->>'yapan_kullanici_id', '')::uuid,
        NULLIF(h.j->>'kullanici_id', '')::uuid
      ) AS kaydeden_id,
      h.j->>'olusturulma_tarihi' AS olusturulma_tarihi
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
      AND islem_tarihi >= v_baslangic
    GROUP BY odeme_kanali
  ) k;

  WITH yetkili_paneller AS (
    SELECT p.id
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
      AND coalesce(p.aktif_mi, true) = true
      AND coalesce(p.finans_katmani_aktif, true) = true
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

-- ============================================================================
-- 4) Finans Fiş / Dekont Storage Politikaları ('kart-ekleri' bucket, finans/<panel_id>/...)
-- ============================================================================
DROP POLICY IF EXISTS "finans_belgeleri_storage_yukle" ON storage.objects;
CREATE POLICY "finans_belgeleri_storage_yukle"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'finans'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.panel_uyelikleri pu ON pu.kullanici_id = ku.id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND pu.panel_id = split_part(name, '/', 2)::uuid
        AND pu.ayrilma_tarihi IS NULL
        AND coalesce(pu.engellendi_mi, false) = false
        AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici', 'saha_gorevlisi')
    )
  );

DROP POLICY IF EXISTS "finans_belgeleri_storage_oku" ON storage.objects;
CREATE POLICY "finans_belgeleri_storage_oku"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'finans'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.panel_uyelikleri pu ON pu.kullanici_id = ku.id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND pu.panel_id = split_part(name, '/', 2)::uuid
        AND pu.ayrilma_tarihi IS NULL
        AND coalesce(pu.engellendi_mi, false) = false
        AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici', 'saha_gorevlisi', 'mali_musavir_denetci')
    )
  );

DROP POLICY IF EXISTS "finans_belgeleri_storage_sil" ON storage.objects;
CREATE POLICY "finans_belgeleri_storage_sil"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'finans'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.panel_uyelikleri pu ON pu.kullanici_id = ku.id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND pu.panel_id = split_part(name, '/', 2)::uuid
        AND pu.ayrilma_tarihi IS NULL
        AND coalesce(pu.engellendi_mi, false) = false
        AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
    )
  );

-- ============================================================================
-- 5) Dar Kapsamlı E2E Test Temizleyici RPC (FK çocukları + '[E2E-TEST]%' koruması)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.e2e_test_kaydi_temizle(
  p_tablo text,
  p_kayit_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  ELSE
    RAISE EXCEPTION 'Desteklenmeyen temizlik hedefi: %', p_tablo;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.e2e_test_kaydi_temizle(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.e2e_test_kaydi_temizle(text, uuid) TO authenticated;

-- ============================================================================
-- 6) public.panel_uyelerini_getir — ozel_unvan ve unvan_rengi dahil onarım
-- ============================================================================
DROP FUNCTION IF EXISTS public.panel_uyelerini_getir(uuid);

CREATE OR REPLACE FUNCTION public.panel_uyelerini_getir(
  p_panel_id uuid
)
RETURNS TABLE (
  kullanici_id uuid,
  ad_soyad text,
  rol text,
  sapka_etiketi text,
  ozel_unvan text,
  unvan_rengi text,
  ben_mi boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_benim_rol IS NULL THEN
    RAISE EXCEPTION 'Bu panelin üyelerini görüntüleme yetkiniz yok.';
  END IF;

  v_yonetici_veya_ekip := v_benim_rol IN (
    'sahip',
    'yedek_sahip',
    'yonetici',
    'saha_gorevlisi',
    'mali_musavir_denetci'
  );

  RETURN QUERY
  SELECT
    pu.kullanici_id,
    COALESCE(ku.ad_soyad, 'Üye')::text AS ad_soyad,
    pu.rol::text AS rol,
    pu.sapka_etiketi::text AS sapka_etiketi,
    pu.ozel_unvan::text AS ozel_unvan,
    COALESCE(NULLIF(btrim(pu.unvan_rengi::text), ''), 'slate')::text AS unvan_rengi,
    (pu.kullanici_id = v_uid) AS ben_mi
  FROM public.panel_uyelikleri pu
  INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
  WHERE pu.panel_id = p_panel_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
    AND (
      v_bag_tipi <> 'yildiz_panel'
      OR v_yonetici_veya_ekip
      OR pu.kullanici_id = v_uid
      OR pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
    )
  ORDER BY
    (pu.kullanici_id = v_uid) DESC,
    CASE pu.rol::text
      WHEN 'sahip' THEN 1
      WHEN 'yedek_sahip' THEN 2
      WHEN 'yonetici' THEN 3
      WHEN 'saha_gorevlisi' THEN 4
      ELSE 5
    END,
    ku.ad_soyad ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.panel_uyelerini_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uyelerini_getir(uuid) TO authenticated;

-- ============================================================================
-- 7) public.create_isolated_card_v2 — custom_group için kendine-özel boş hedef desteği
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_isolated_card_v2(
  p_template text,
  p_title text,
  p_content jsonb DEFAULT '{}'::jsonb,
  p_target_member_ids uuid[] DEFAULT ARRAY[]::uuid[],
  p_kapanis text DEFAULT 'tekil',
  p_tutar numeric DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_title text;
  v_rec public.private_cards;
  v_kapanis text;
  v_es_id uuid;
  v_uyeler uuid[] := ARRAY[]::uuid[];
  v_aday uuid;
  v_card_id uuid;
  v_member_id uuid;
  v_hedef_verildi boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_template NOT IN ('spouse_only', 'family_plan', 'custom_group') THEN
    RAISE EXCEPTION 'Geçersiz izole kart şablonu.';
  END IF;

  v_clean_title := NULLIF(btrim(COALESCE(p_title, '')), '');
  IF v_clean_title IS NULL THEN
    RAISE EXCEPTION 'Kart başlığı boş bırakılamaz.';
  END IF;

  v_rec := jsonb_populate_record(
    NULL::public.private_cards,
    jsonb_build_object('template', p_template)
  );

  v_kapanis := CASE
    WHEN p_kapanis = 'ikili_mutabakat' THEN 'ikili_mutabakat'
    ELSE 'tekil'
  END;

  IF p_template = 'spouse_only' THEN
    SELECT
      CASE
        WHEN pc.requester_id = v_uid THEN pc.addressee_id
        ELSE pc.requester_id
      END
    INTO v_es_id
    FROM public.personal_connections pc
    WHERE pc.status::text = 'accepted'
      AND pc.relation_type::text = 'spouse'
      AND (pc.requester_id = v_uid OR pc.addressee_id = v_uid)
    ORDER BY pc.updated_at DESC
    LIMIT 1;

    IF v_es_id IS NULL THEN
      RAISE EXCEPTION 'Onaylı eş bağlantısı bulunamadı.';
    END IF;

    v_uyeler := ARRAY[v_es_id];
  ELSE
    v_hedef_verildi := coalesce(array_length(p_target_member_ids, 1), 0) > 0;
    IF v_hedef_verildi THEN
      FOREACH v_aday IN ARRAY p_target_member_ids LOOP
        IF v_aday IS NOT NULL AND v_aday <> v_uid AND NOT (v_aday = ANY(v_uyeler)) THEN
          IF EXISTS (
            SELECT 1
            FROM public.personal_connections pc
            WHERE pc.status::text = 'accepted'
              AND (
                (pc.requester_id = v_uid AND pc.addressee_id = v_aday)
                OR (pc.addressee_id = v_uid AND pc.requester_id = v_aday)
              )
          ) THEN
            v_uyeler := array_append(v_uyeler, v_aday);
          END IF;
        END IF;
      END LOOP;

      IF coalesce(array_length(v_uyeler, 1), 0) = 0 THEN
        RAISE EXCEPTION 'En az bir onaylı çember üyesi seçilmelidir.';
      END IF;
    ELSIF p_template <> 'custom_group' THEN
      RAISE EXCEPTION 'En az bir onaylı çember üyesi seçilmelidir.';
    END IF;
  END IF;

  INSERT INTO public.private_cards (
    creator_id,
    template,
    title,
    content,
    status,
    kapanis,
    tutar,
    acil_mi
  )
  VALUES (
    v_uid,
    v_rec.template,
    left(v_clean_title, 180),
    COALESCE(p_content, '{}'::jsonb),
    'active',
    v_kapanis,
    p_tutar,
    COALESCE(p_acil_mi, false)
  )
  RETURNING id INTO v_card_id;

  FOREACH v_member_id IN ARRAY v_uyeler LOOP
    INSERT INTO public.private_card_members (card_id, member_id)
    VALUES (v_card_id, v_member_id)
    ON CONFLICT DO NOTHING;
  END LOOP;

  RETURN v_card_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_isolated_card_v2(
  text, text, jsonb, uuid[], text, numeric, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_isolated_card_v2(
  text, text, jsonb, uuid[], text, numeric, boolean
) TO authenticated;

-- ============================================================================
-- 8) Yarım kalan önceki E2E test kartı artıklarını güvenli temizle (yalnızca '[E2E-TEST]%')
-- ============================================================================
DO $$
DECLARE
  v_test_idler uuid[];
BEGIN
  SELECT array_agg(id)
  INTO v_test_idler
  FROM public.kartlar
  WHERE baslik LIKE '[E2E-TEST]%';

  IF v_test_idler IS NOT NULL AND array_length(v_test_idler, 1) > 0 THEN
    BEGIN
      DELETE FROM public.kayit_hareketleri WHERE kart_id = ANY(v_test_idler);
    EXCEPTION WHEN undefined_table THEN NULL; END;
    BEGIN
      DELETE FROM public.kart_katilimcilari WHERE kart_id = ANY(v_test_idler);
    EXCEPTION WHEN undefined_table THEN NULL; END;
    BEGIN
      DELETE FROM public.kart_alt_maddeleri WHERE kart_id = ANY(v_test_idler);
    EXCEPTION WHEN undefined_table THEN NULL; END;
    BEGIN
      DELETE FROM public.kart_katilim_notlari WHERE kart_id = ANY(v_test_idler);
    EXCEPTION WHEN undefined_table THEN NULL; END;
    BEGIN
      DELETE FROM public.kart_ekleri WHERE kart_id = ANY(v_test_idler);
    EXCEPTION WHEN undefined_table THEN NULL; END;
    DELETE FROM public.kartlar WHERE id = ANY(v_test_idler);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
