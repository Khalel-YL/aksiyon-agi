-- Paket 12: Tam Sistem Bütünlüğü, İdempotency, Çoğunluk Onayı, Üye auth_user_id ve Realtime Yayını
-- Tamamen idempotenttir.

-- ============================================================================
-- 1) public.panel_uyelerini_getir — auth_user_id dahil güvenli güncelleme
-- ============================================================================
DROP FUNCTION IF EXISTS public.panel_uyelerini_getir(uuid);

CREATE OR REPLACE FUNCTION public.panel_uyelerini_getir(
  p_panel_id uuid
)
RETURNS TABLE (
  kullanici_id uuid,
  auth_user_id uuid,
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
    ku.auth_user_id,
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
-- 2) public.kartlar & public.evrensel_kart_olustur — Gerçek İdempotency
-- ============================================================================
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS istemci_islem_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS idx_kartlar_istemci_islem_id_uniq
  ON public.kartlar (istemci_islem_id)
  WHERE istemci_islem_id IS NOT NULL;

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

  IF p_istemci_islem_id IS NOT NULL THEN
    SELECT k.id
    INTO v_kart_id
    FROM public.kartlar k
    WHERE k.istemci_islem_id = p_istemci_islem_id
    LIMIT 1;

    IF v_kart_id IS NOT NULL THEN
      RETURN v_kart_id;
    END IF;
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
    bildirim_kademesi,
    istemci_islem_id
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
    v_kart_rec.bildirim_kademesi,
    p_istemci_islem_id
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

REVOKE ALL ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean, jsonb,
  integer, timestamptz, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean, jsonb,
  integer, timestamptz, uuid
) TO authenticated;

-- ============================================================================
-- 3) public.islem_idempotency_kayitlari & public.kart_aksiyon_isle (Çoğunluk Onayı + İdempotency)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.islem_idempotency_kayitlari (
  istemci_islem_id uuid PRIMARY KEY,
  rpc_adi text NOT NULL,
  sonuc jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.islem_idempotency_kayitlari ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.islem_idempotency_kayitlari FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.kart_aksiyon_isle(
  p_kart_id uuid,
  p_aksiyon text,
  p_beklenen_versiyon integer DEFAULT NULL,
  p_hedef_katilimci_id uuid DEFAULT NULL,
  p_not text DEFAULT NULL,
  p_istemci_islem_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF p_aksiyon NOT IN ('uygunum', 'sec', 'onayla', 'reddet', 'kapat', 'geri_cek', 'yeniden_ac') THEN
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

  IF p_beklenen_versiyon IS NOT NULL AND v_kart.versiyon IS NOT NULL AND v_kart.versiyon <> p_beklenen_versiyon THEN
    RAISE EXCEPTION 'Kart başka bir işlemle güncellendi (versiyon uyumsuzluğu).' USING ERRCODE = '40001';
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
    RAISE EXCEPTION 'Salt-Okunur Denetim rolünde işlem yapılamaz.';
  END IF;

  v_yonetici_mi := (
    v_kart.gonderen_kullanici_id = v_uid
    OR coalesce(v_rol, '') IN ('sahip', 'yedek_sahip', 'yonetici')
  );

  v_baskasina_giden := (
    v_kart.gonderen_kullanici_id = v_uid
    AND (
      (v_kart.hedef_kullanici_id IS NOT NULL AND v_kart.hedef_kullanici_id <> v_uid)
      OR v_kart.dis_baglanti_id IS NOT NULL
    )
  );

  v_temiz_not := NULLIF(btrim(COALESCE(p_not, '')), '');

  -- A) KAPAT
  IF p_aksiyon = 'kapat' THEN
    IF v_kart.durum::text = 'ihtilafli' THEN
      RAISE EXCEPTION 'İhtilaflı kart kapatılamaz; önce yeniden onaya sunun veya geri çekin.' USING ERRCODE = 'P0001';
    END IF;

    IF v_baskasina_giden AND v_kart.kapanis::text IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN
      RAISE EXCEPTION 'Karşı onaylı kart tek taraflı kapatılamaz. Karşı tarafın onayı bekleniyor veya kartı geri çekebilirsiniz.' USING ERRCODE = 'P0001';
    END IF;

    IF NOT (v_yonetici_mi OR v_kart.hedef_kullanici_id = v_uid) THEN
      RAISE EXCEPTION 'Bu kartı kapatma yetkiniz yok.';
    END IF;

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

  -- B) ONAYLA
  ELSIF p_aksiyon = 'onayla' THEN
    IF v_kart.durum::text = 'ihtilafli' THEN
      RAISE EXCEPTION 'İhtilaflı kart onaylanamaz.' USING ERRCODE = 'P0001';
    END IF;

    IF v_kart.durum::text IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi') THEN
      RAISE EXCEPTION 'Bu kart zaten kapatılmış.';
    END IF;

    SELECT kk.*
    INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_uid
    ORDER BY (kk.karar = 'onaylandi') ASC, kk.sira_no ASC NULLS LAST
    LIMIT 1;

    IF FOUND THEN
      IF v_katilimci.karar = 'onaylandi' THEN
        RAISE EXCEPTION 'Onayınız zaten kaydedildi, karşı tarafın işlemi bekleniyor.' USING ERRCODE = 'P0001';
      END IF;

      IF v_kart.kapanis::text IN ('kademeli_onay', 'ikili_mutabakat') AND v_katilimci.sira_no IS NOT NULL THEN
        IF EXISTS (
          SELECT 1
          FROM public.kart_katilimcilari prev
          WHERE prev.kart_id = p_kart_id
            AND prev.katilim_tipi = 'onayci'
            AND prev.sira_no < v_katilimci.sira_no
            AND prev.karar <> 'onaylandi'
        ) THEN
          RAISE EXCEPTION 'Önceki onay adımı tamamlanmadan bu adım onaylanamaz.' USING ERRCODE = 'P0001';
        END IF;
      END IF;

      UPDATE public.kart_katilimcilari
      SET karar = 'onaylandi', karar_tarihi = now()
      WHERE id = v_katilimci.id;

      IF v_kart.kapanis::text = 'cogunluk_onayi' THEN
        SELECT
          count(*),
          count(*) FILTER (WHERE karar = 'onaylandi')
        INTO v_toplam_onayci, v_onaylayan_sayisi
        FROM public.kart_katilimcilari
        WHERE kart_id = p_kart_id
          AND katilim_tipi = 'onayci';

        v_esik_yuzde := GREATEST(1, LEAST(100, COALESCE(v_kart.onay_esik_yuzde, 51)));
        v_tamamlandi_mi := (
          v_toplam_onayci > 0
          AND (v_onaylayan_sayisi * 100.0 / v_toplam_onayci) >= v_esik_yuzde
        );
      ELSE
        SELECT count(*)
        INTO v_bekleyen_onayci_sayisi
        FROM public.kart_katilimcilari
        WHERE kart_id = p_kart_id
          AND katilim_tipi = 'onayci'
          AND karar <> 'onaylandi';

        v_tamamlandi_mi := (v_bekleyen_onayci_sayisi = 0);
      END IF;

      IF v_tamamlandi_mi THEN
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
        v_yeni_durum := 'teyit_bekliyor';
        v_hareket_etiketi := 'teyit_istendi';
        v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));
        UPDATE public.kartlar
        SET
          durum = v_kart_rec.durum,
          guncellenme_tarihi = now(),
          versiyon = COALESCE(versiyon, 1) + 1
        WHERE id = p_kart_id;
      END IF;
    ELSE
      IF NOT (v_kart.hedef_kullanici_id = v_uid OR v_yonetici_mi) THEN
        RAISE EXCEPTION 'Bu kartı onaylama yetkiniz yok.';
      END IF;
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
    END IF;

  -- C) REDDET / İTİRAZ
  ELSIF p_aksiyon = 'reddet' THEN
    IF v_kart.durum::text IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi') THEN
      RAISE EXCEPTION 'Kapanmış kartta itiraz edilemez.' USING ERRCODE = 'P0001';
    END IF;

    SELECT kk.*
    INTO v_katilimci
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_uid
    LIMIT 1;

    IF NOT FOUND AND NOT (v_kart.hedef_kullanici_id = v_uid OR v_yonetici_mi) THEN
      RAISE EXCEPTION 'Bu karta itiraz etme yetkiniz yok.';
    END IF;

    IF FOUND THEN
      UPDATE public.kart_katilimcilari
      SET karar = 'reddedildi', karar_tarihi = now()
      WHERE id = v_katilimci.id;
    END IF;

    v_yeni_durum := 'ihtilafli';
    v_hareket_etiketi := 'duzeltme_kaydi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = COALESCE(v_temiz_not, 'İtiraz edildi'),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  -- D) YENİDEN AÇ
  ELSIF p_aksiyon = 'yeniden_ac' THEN
    IF v_kart.durum::text <> 'ihtilafli' THEN
      RAISE EXCEPTION 'Yalnızca ihtilaflı kartlar yeniden onaya sunulabilir.' USING ERRCODE = 'P0001';
    END IF;

    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'İhtilaflı kartı yalnızca gönderen veya panel yöneticisi yeniden açabilir.';
    END IF;

    UPDATE public.kart_katilimcilari
    SET karar = 'bekliyor', karar_tarihi = NULL
    WHERE kart_id = p_kart_id
      AND karar = 'reddedildi';

    v_yeni_durum := CASE
      WHEN v_kart.kapanis::text = 'tekil'
        OR (v_kart.kapanis::text = 'ikili_mutabakat' AND COALESCE(v_kart.mali_kritik, false))
      THEN 'islemde'
      ELSE 'teyit_bekliyor'
    END;
    v_hareket_etiketi := 'teyit_istendi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = NULL,
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  -- E) GERİ ÇEK
  ELSIF p_aksiyon = 'geri_cek' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Kartı yalnızca gönderen veya panel yöneticisi geri çekebilir.';
    END IF;

    v_yeni_durum := 'gecersiz_kilindi';
    v_hareket_etiketi := 'duzeltme_kaydi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));

    UPDATE public.kartlar
    SET
      durum = v_kart_rec.durum,
      gecersiz_kilinma_gerekcesi = COALESCE(v_temiz_not, 'Gönderen tarafından geri çekildi'),
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  -- F) UYGUNUM / SEÇ
  ELSIF p_aksiyon = 'uygunum' THEN
    INSERT INTO public.kart_katilimcilari (kart_id, kullanici_id, katilim_tipi, karar, karar_tarihi)
    VALUES (p_kart_id, v_uid, 'talip', 'uygunum', now())
    ON CONFLICT DO NOTHING;

    v_yeni_durum := 'islemde';
    v_hareket_etiketi := 'teyit_istendi';
    v_kart_rec := jsonb_populate_record(NULL::public.kartlar, jsonb_build_object('durum', v_yeni_durum));
    UPDATE public.kartlar
    SET durum = v_kart_rec.durum, guncellenme_tarihi = now(), versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  ELSIF p_aksiyon = 'sec' THEN
    IF NOT v_yonetici_mi THEN
      RAISE EXCEPTION 'Havuzdan seçim yetkiniz yok.';
    END IF;

    UPDATE public.kart_katilimcilari
    SET karar = CASE WHEN id = p_hedef_katilimci_id THEN 'secildi' ELSE 'elendi' END,
        karar_tarihi = now()
    WHERE kart_id = p_kart_id;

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
$$;

REVOKE ALL ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) TO authenticated;

-- ============================================================================
-- 4) Realtime Yayını — public.finans_hareketleri
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'finans_hareketleri'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'finans_hareketleri'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.finans_hareketleri;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
