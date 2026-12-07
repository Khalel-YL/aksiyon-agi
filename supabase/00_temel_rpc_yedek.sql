-- 00_temel_rpc_yedek.sql
-- Canlıda çalışan ancak repoda tanımı bulunmayan 4 temel RPC'nin idempotent repo yedeği.
-- Mevcut canlı imzaları ve davranışları birebir korur.

-- ============================================================================
-- 1) public.aktif_baglamlarimi_getir()
-- ============================================================================
CREATE OR REPLACE FUNCTION public.aktif_baglamlarimi_getir()
RETURNS TABLE (
  panel_id uuid,
  panel_adi text,
  panel_tipi public.panel_tipi,
  ust_panel_id uuid,
  rol public.panel_rolu,
  halka public.iliski_halkasi,
  finans_katmani_aktif boolean,
  aktif_arketipler public.arketip_tipi[],
  pasif_onay_saat integer,
  sapka_etiketi text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS panel_id,
    p.ad::text AS panel_adi,
    p.tip AS panel_tipi,
    p.ust_panel_id,
    pu.rol,
    pu.halka,
    COALESCE(p.finans_katmani_aktif, true) AS finans_katmani_aktif,
    p.aktif_arketipler,
    p.pasif_onay_saat,
    pu.sapka_etiketi::text AS sapka_etiketi
  FROM public.panel_uyelikleri pu
  INNER JOIN public.paneller p ON p.id = pu.panel_id
  WHERE pu.kullanici_id = public.aktif_kullanici_id()
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
    AND COALESCE(p.aktif_mi, true) = true
    AND p.kapatildi_tarih IS NULL
  ORDER BY p.olusturulma_tarihi DESC;
$$;

REVOKE ALL ON FUNCTION public.aktif_baglamlarimi_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aktif_baglamlarimi_getir() TO authenticated;

-- ============================================================================
-- 2) public.create_isolated_card(...)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_isolated_card(
  p_template public.card_template_enum,
  p_title text,
  p_content jsonb DEFAULT '{}'::jsonb,
  p_target_member_ids uuid[] DEFAULT ARRAY[]::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_title text;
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

  v_clean_title := NULLIF(btrim(COALESCE(p_title, '')), '');
  IF v_clean_title IS NULL THEN
    RAISE EXCEPTION 'Kart başlığı boş bırakılamaz.';
  END IF;

  IF p_template::text = 'spouse_only' THEN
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
    v_hedef_verildi := COALESCE(array_length(p_target_member_ids, 1), 0) > 0;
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

      IF COALESCE(array_length(v_uyeler, 1), 0) = 0 THEN
        RAISE EXCEPTION 'En az bir onaylı çember üyesi seçilmelidir.';
      END IF;
    ELSIF p_template::text = 'family_plan' THEN
      RAISE EXCEPTION 'En az bir onaylı çember üyesi seçilmelidir.';
    END IF;
  END IF;

  INSERT INTO public.private_cards (
    creator_id,
    template,
    title,
    content
  )
  VALUES (
    v_uid,
    p_template,
    left(v_clean_title, 180),
    COALESCE(p_content, '{}'::jsonb)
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

REVOKE ALL ON FUNCTION public.create_isolated_card(
  public.card_template_enum, text, jsonb, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_isolated_card(
  public.card_template_enum, text, jsonb, uuid[]
) TO authenticated;

-- ============================================================================
-- 3) public.panel_kod_onizle(p_panel_kodu text)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.panel_kod_onizle(
  p_panel_kodu text
)
RETURNS TABLE (
  panel_adi text,
  bag_tipi public.bag_tipi,
  etiket_basligi text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_temiz_kod text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  v_temiz_kod := upper(btrim(COALESCE(p_panel_kodu, '')));
  IF v_temiz_kod = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.ad::text AS panel_adi,
    p.bag_tipi,
    p.etiket_basligi::text AS etiket_basligi
  FROM public.paneller p
  WHERE upper(btrim(p.panel_kodu)) = v_temiz_kod
    AND p.aktif_mi = true
    AND p.kapatildi_tarih IS NULL
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.panel_kod_onizle(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_kod_onizle(text) TO authenticated;

-- ============================================================================
-- 4) public.zamanli_tetikleyicileri_isle(p_panel_id uuid DEFAULT NULL::uuid)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.zamanli_tetikleyicileri_isle(
  p_panel_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pasif_muhurlenen integer := 0;
  v_periyodik_uretilen integer := 0;
  v_sayac_uretilen integer := 0;
  v_tamamlandi_rec public.kartlar;
  v_iletilen_rec public.kartlar;
  v_has_periyot_kolon boolean := false;
  v_has_sonraki_tetik_kolon boolean := false;
  v_kaynak record;
  v_kaynak_json jsonb;
  v_periyot_gun integer;
  v_sonraki_tetik timestamptz;
  v_yeni_tetik timestamptz;
  v_yeni_kart_id uuid;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF p_panel_id IS NULL OR NOT public.panel_uyesi_mi(p_panel_id) THEN
      RAISE EXCEPTION 'Bu panel için zamanlı tetikleyici çalıştırma yetkiniz yok.';
    END IF;
  END IF;

  v_tamamlandi_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object('durum', 'tamamlandi')
  );
  v_iletilen_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object('durum', 'iletilen')
  );

  -- 1) Pasif onay mühürleme
  WITH guncellenen AS (
    UPDATE public.kartlar k
    SET
      durum = v_tamamlandi_rec.durum,
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(k.versiyon, 1) + 1
    WHERE k.kapanis::text = 'pasif_onay'
      AND k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi', 'ihtilafli')
      AND k.pasif_onay_bitis IS NOT NULL
      AND k.pasif_onay_bitis <= now()
      AND (p_panel_id IS NULL OR k.panel_id = p_panel_id)
    RETURNING k.id
  )
  SELECT count(*)::integer INTO v_pasif_muhurlenen FROM guncellenen;

  -- 2) Periyodik döngü üretimi (kolon veya ozel_alanlar destekli)
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'kartlar'
      AND c.column_name = 'periyot_gun'
  ) INTO v_has_periyot_kolon;

  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'kartlar'
      AND c.column_name = 'sonraki_tetik_zamani'
  ) INTO v_has_sonraki_tetik_kolon;

  FOR v_kaynak IN
    SELECT k.*
    FROM public.kartlar k
    WHERE (p_panel_id IS NULL OR k.panel_id = p_panel_id)
      AND k.durum::text NOT IN ('gecersiz_kilindi', 'arsivlendi')
      AND (
        COALESCE((to_jsonb(k)->>'periyot_gun')::integer, 0) > 0
        OR COALESCE((k.ozel_alanlar->>'periyot_gun')::integer, 0) > 0
      )
      AND COALESCE(
        NULLIF(to_jsonb(k)->>'sonraki_tetik_zamani', '')::timestamptz,
        NULLIF(k.ozel_alanlar->>'sonraki_tetik_zamani', '')::timestamptz
      ) IS NOT NULL
      AND COALESCE(
        NULLIF(to_jsonb(k)->>'sonraki_tetik_zamani', '')::timestamptz,
        NULLIF(k.ozel_alanlar->>'sonraki_tetik_zamani', '')::timestamptz
      ) <= now()
  LOOP
    v_kaynak_json := to_jsonb(v_kaynak);
    v_periyot_gun := GREATEST(
      COALESCE(
        NULLIF(v_kaynak_json->>'periyot_gun', '')::integer,
        NULLIF(v_kaynak.ozel_alanlar->>'periyot_gun', '')::integer,
        1
      ),
      1
    );
    v_sonraki_tetik := COALESCE(
      NULLIF(v_kaynak_json->>'sonraki_tetik_zamani', '')::timestamptz,
      NULLIF(v_kaynak.ozel_alanlar->>'sonraki_tetik_zamani', '')::timestamptz,
      now()
    );
    v_yeni_tetik := GREATEST(v_sonraki_tetik, now()) + make_interval(days => v_periyot_gun);

    INSERT INTO public.kartlar (
      panel_id,
      gonderen_kullanici_id,
      hedef_kullanici_id,
      dis_baglanti_id,
      sablon_id,
      ust_kart_id,
      kalip,
      arketip,
      kapanis,
      mali_kritik,
      finans_yonu,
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
      v_kaynak.panel_id,
      v_kaynak.gonderen_kullanici_id,
      v_kaynak.hedef_kullanici_id,
      v_kaynak.dis_baglanti_id,
      v_kaynak.sablon_id,
      v_kaynak.id,
      v_kaynak.kalip,
      v_kaynak.arketip,
      v_kaynak.kapanis,
      COALESCE(v_kaynak.mali_kritik, false),
      v_kaynak.finans_yonu,
      v_iletilen_rec.durum,
      v_kaynak.baslik,
      v_kaynak.aciklama,
      COALESCE(v_kaynak.ozel_alanlar, '{}'::jsonb) || jsonb_build_object('kaynak_periyot_kart_id', v_kaynak.id),
      v_kaynak.tutar,
      COALESCE(v_kaynak.para_birimi, 'TRY'),
      v_kaynak.hedef_miktar,
      v_kaynak.birim,
      v_kaynak.onay_esik_yuzde,
      COALESCE(v_kaynak.ortak_vitrin, false),
      COALESCE(v_kaynak.acil_mi, false),
      v_kaynak.bildirim_kademesi
    )
    RETURNING id INTO v_yeni_kart_id;

    IF v_has_sonraki_tetik_kolon THEN
      EXECUTE 'UPDATE public.kartlar SET sonraki_tetik_zamani = $1, guncellenme_tarihi = now() WHERE id = $2'
        USING v_yeni_tetik, v_kaynak.id;
    ELSE
      UPDATE public.kartlar
      SET
        ozel_alanlar = COALESCE(ozel_alanlar, '{}'::jsonb) || jsonb_build_object('sonraki_tetik_zamani', v_yeni_tetik),
        guncellenme_tarihi = now()
      WHERE id = v_kaynak.id;
    END IF;

    v_periyodik_uretilen := v_periyodik_uretilen + 1;
  END LOOP;

  -- 3) Sayaç eşiği üretimi
  FOR v_kaynak IN
    SELECT k.*
    FROM public.kartlar k
    WHERE (p_panel_id IS NULL OR k.panel_id = p_panel_id)
      AND k.arketip::text = 'varlik_dongu'
      AND k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
      AND k.hedef_miktar IS NOT NULL
      AND k.hedef_miktar > 0
      AND COALESCE(k.tamamlanan_miktar, 0) >= k.hedef_miktar
      AND COALESCE(k.ozel_alanlar->>'sayac_tetiklendi', 'false') <> 'true'
  LOOP
    INSERT INTO public.kartlar (
      panel_id,
      gonderen_kullanici_id,
      hedef_kullanici_id,
      dis_baglanti_id,
      sablon_id,
      ust_kart_id,
      kalip,
      arketip,
      kapanis,
      mali_kritik,
      durum,
      baslik,
      aciklama,
      ozel_alanlar,
      para_birimi,
      ortak_vitrin,
      acil_mi,
      bildirim_kademesi
    )
    VALUES (
      v_kaynak.panel_id,
      v_kaynak.gonderen_kullanici_id,
      v_kaynak.hedef_kullanici_id,
      v_kaynak.dis_baglanti_id,
      v_kaynak.sablon_id,
      v_kaynak.id,
      v_kaynak.kalip,
      v_kaynak.arketip,
      v_kaynak.kapanis,
      false,
      v_iletilen_rec.durum,
      v_kaynak.baslik || ' — Bakım Eşiği Doldu',
      'Sayaç hedefine ulaşıldı (' || COALESCE(v_kaynak.tamamlanan_miktar::text, '0') || ' / ' || v_kaynak.hedef_miktar::text || COALESCE(' ' || v_kaynak.birim, '') || ').',
      COALESCE(v_kaynak.ozel_alanlar, '{}'::jsonb) || jsonb_build_object('kaynak_sayac_kart_id', v_kaynak.id),
      COALESCE(v_kaynak.para_birimi, 'TRY'),
      COALESCE(v_kaynak.ortak_vitrin, false),
      COALESCE(v_kaynak.acil_mi, false),
      v_kaynak.bildirim_kademesi
    );

    UPDATE public.kartlar
    SET
      ozel_alanlar = COALESCE(ozel_alanlar, '{}'::jsonb) || jsonb_build_object('sayac_tetiklendi', true),
      guncellenme_tarihi = now()
    WHERE id = v_kaynak.id;

    v_sayac_uretilen := v_sayac_uretilen + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'pasif_onay_muhurlenen', v_pasif_muhurlenen,
    'periyodik_uretilen', v_periyodik_uretilen,
    'sayac_uretilen', v_sayac_uretilen,
    'islem_zamani', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.zamanli_tetikleyicileri_isle(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zamanli_tetikleyicileri_isle(uuid) TO authenticated;
