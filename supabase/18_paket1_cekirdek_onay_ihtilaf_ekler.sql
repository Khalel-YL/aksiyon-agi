-- ============================================================================
-- Paket 1: Çekirdek Onay Kilidi, Gerekçeli İhtilaf, Yeniden Açma & Ekler RLS
-- Tamamen idempotenttir.
-- ============================================================================

-- 0) Gerekli sütun güvenceleri
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS gecersiz_kilinma_gerekcesi text NULL,
  ADD COLUMN IF NOT EXISTS kapanis_tarihi timestamptz NULL;

-- ============================================================================
-- 1) public.evrensel_kart_olustur(...)
-- ============================================================================
DROP FUNCTION IF EXISTS public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamptz
);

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
  p_sonraki_tetik_zamani timestamptz DEFAULT NULL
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
    v_kalip,
    v_arketip,
    v_kapanis,
    v_mali_kritik,
    v_durum,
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
    CASE WHEN COALESCE(p_acil_mi, false) THEN 'acil' ELSE 'standart' END
  )
  RETURNING id INTO v_kart_id;

  -- Katılımcı kayıtları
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
    -- 2 kademeli mali onay: 1. hedef (Ödemeyi Yaptım), 2. gönderen (Ödemeyi Onayla)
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

  -- Hareket kaydı (korumalı)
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
-- 2) public.kart_aksiyon_isle(...)
-- ============================================================================
DROP FUNCTION IF EXISTS public.kart_aksiyon_isle(uuid, text, integer, uuid, text);

CREATE OR REPLACE FUNCTION public.kart_aksiyon_isle(
  p_kart_id uuid,
  p_aksiyon text,
  p_beklenen_versiyon integer DEFAULT NULL,
  p_hedef_katilimci_id uuid DEFAULT NULL,
  p_not text DEFAULT NULL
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
  v_yeni_durum text;
  v_hareket_etiketi text;
  v_temiz_not text;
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
    IF v_kart.durum = 'ihtilafli' THEN
      RAISE EXCEPTION 'İhtilaflı kart kapatılamaz; önce yeniden onaya sunun veya geri çekin.' USING ERRCODE = 'P0001';
    END IF;

    IF v_baskasina_giden AND v_kart.kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN
      RAISE EXCEPTION 'Karşı onaylı kart tek taraflı kapatılamaz. Karşı tarafın onayı bekleniyor veya kartı geri çekebilirsiniz.' USING ERRCODE = 'P0001';
    END IF;

    IF NOT (v_yonetici_mi OR v_kart.hedef_kullanici_id = v_uid) THEN
      RAISE EXCEPTION 'Bu kartı kapatma yetkiniz yok.';
    END IF;

    v_yeni_durum := 'tamamlandi';
    v_hareket_etiketi := 'tamamlandi';

    UPDATE public.kartlar
    SET
      durum = v_yeni_durum,
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  -- B) ONAYLA
  ELSIF p_aksiyon = 'onayla' THEN
    IF v_kart.durum = 'ihtilafli' THEN
      RAISE EXCEPTION 'İhtilaflı kart onaylanamaz.' USING ERRCODE = 'P0001';
    END IF;

    IF v_kart.durum IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi') THEN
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

      IF v_kart.kapanis IN ('kademeli_onay', 'ikili_mutabakat') AND v_katilimci.sira_no IS NOT NULL THEN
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

      SELECT count(*)
      INTO v_bekleyen_onayci_sayisi
      FROM public.kart_katilimcilari
      WHERE kart_id = p_kart_id
        AND katilim_tipi = 'onayci'
        AND karar <> 'onaylandi';

      IF v_bekleyen_onayci_sayisi = 0 THEN
        v_yeni_durum := 'tamamlandi';
        v_hareket_etiketi := 'tamamlandi';
        UPDATE public.kartlar
        SET
          durum = v_yeni_durum,
          kapanis_tarihi = now(),
          guncellenme_tarihi = now(),
          versiyon = COALESCE(versiyon, 1) + 1
        WHERE id = p_kart_id;
      ELSE
        v_yeni_durum := 'teyit_bekliyor';
        v_hareket_etiketi := 'teyit_istendi';
        UPDATE public.kartlar
        SET
          durum = v_yeni_durum,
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
      UPDATE public.kartlar
      SET
        durum = v_yeni_durum,
        kapanis_tarihi = now(),
        guncellenme_tarihi = now(),
        versiyon = COALESCE(versiyon, 1) + 1
      WHERE id = p_kart_id;
    END IF;

  -- C) REDDET / İTİRAZ
  ELSIF p_aksiyon = 'reddet' THEN
    IF v_kart.durum IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi') THEN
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

    UPDATE public.kartlar
    SET
      durum = v_yeni_durum,
      gecersiz_kilinma_gerekcesi = COALESCE(v_temiz_not, 'İtiraz edildi'),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;

  -- D) YENİDEN AÇ
  ELSIF p_aksiyon = 'yeniden_ac' THEN
    IF v_kart.durum <> 'ihtilafli' THEN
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
      WHEN v_kart.kapanis = 'tekil'
        OR (v_kart.kapanis = 'ikili_mutabakat' AND COALESCE(v_kart.mali_kritik, false))
      THEN 'islemde'
      ELSE 'teyit_bekliyor'
    END;
    v_hareket_etiketi := 'teyit_istendi';

    UPDATE public.kartlar
    SET
      durum = v_yeni_durum,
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

    UPDATE public.kartlar
    SET
      durum = v_yeni_durum,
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
    UPDATE public.kartlar
    SET durum = v_yeni_durum, guncellenme_tarihi = now(), versiyon = COALESCE(versiyon, 1) + 1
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
    UPDATE public.kartlar
    SET
      durum = v_yeni_durum,
      kapanis_tarihi = now(),
      guncellenme_tarihi = now(),
      versiyon = COALESCE(versiyon, 1) + 1
    WHERE id = p_kart_id;
  END IF;

  -- Hareket kaydı (korumalı)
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

  RETURN jsonb_build_object(
    'kart_id', p_kart_id,
    'durum', v_yeni_durum,
    'aksiyon', p_aksiyon
  );
END;
$$;

-- ============================================================================
-- 3) kart_ekleri & storage.objects RLS ve RPC Düzeltmeleri
-- ============================================================================
DROP POLICY IF EXISTS "kart_ekleri_yetkili_secim" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_secim"
  ON public.kart_ekleri
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = public.kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = ka.id
              AND kk.kullanici_id = ku.id
          )
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_storage_yukle" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_yukle"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = split_part(name, '/', 2)::uuid
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ka.panel_id = split_part(name, '/', 1)::uuid
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = ka.id
              AND kk.kullanici_id = ku.id
          )
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_storage_oku" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_oku"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = split_part(name, '/', 2)::uuid
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ka.panel_id = split_part(name, '/', 1)::uuid
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.kart_katilimcilari kk
            WHERE kk.kart_id = ka.id
              AND kk.kullanici_id = ku.id
          )
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
          )
        )
    )
  );

CREATE OR REPLACE FUNCTION public.kart_eki_kaydet(
  p_kart_id uuid,
  p_ek_tipi text,
  p_dosya_yolu text,
  p_dosya_boyutu integer,
  p_mime_tipi text,
  p_kvkk_onayli boolean,
  p_sansur_uygulandi boolean,
  p_saklama_gun integer DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  kart_id uuid,
  panel_id uuid,
  yukleyen_id uuid,
  ek_tipi text,
  dosya_yolu text,
  dosya_boyutu integer,
  mime_tipi text,
  kvkk_onayli boolean,
  sansur_uygulandi boolean,
  exif_temizlendi boolean,
  saklama_bitis_tarihi timestamptz,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_gonderen_id uuid;
  v_hedef_id uuid;
  v_rol text;
  v_katilimci_mi boolean := false;
  v_panel_saklama_gun integer;
  v_hedef_saklama_gun integer;
  v_saklama_bitis timestamptz;
  v_ek_tipi text;
  v_dosya_yolu text;
  v_mime_tipi text;
  v_yeni_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF coalesce(p_kvkk_onayli, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'KVKK onayı işaretlenmeden görsel veya belge eklenemez.';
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

  SELECT ka.panel_id, ka.gonderen_kullanici_id, ka.hedef_kullanici_id, p.ek_saklama_gun
  INTO v_panel_id, v_gonderen_id, v_hedef_id, v_panel_saklama_gun
  FROM public.kartlar ka
  INNER JOIN public.paneller p ON p.id = ka.panel_id
  WHERE ka.id = p_kart_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'İlgili aksiyon kartı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_kullanici_id
  )
  INTO v_katilimci_mi;

  IF v_gonderen_id IS DISTINCT FROM v_kullanici_id
     AND v_hedef_id IS DISTINCT FROM v_kullanici_id
     AND NOT v_katilimci_mi
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu karta dosya ekleme yetkiniz bulunmuyor.';
  END IF;

  v_ek_tipi := lower(btrim(coalesce(p_ek_tipi, 'foto')));
  IF v_ek_tipi NOT IN ('dekont', 'foto', 'belge') THEN
    RAISE EXCEPTION 'Geçersiz ek tipi. dekont, foto veya belge seçiniz.';
  END IF;

  v_dosya_yolu := NULLIF(btrim(coalesce(p_dosya_yolu, '')), '');
  IF v_dosya_yolu IS NULL THEN
    RAISE EXCEPTION 'Dosya yolu boş olamaz.';
  END IF;

  v_mime_tipi := COALESCE(NULLIF(lower(btrim(coalesce(p_mime_tipi, ''))), ''), 'image/jpeg');
  v_hedef_saklama_gun := COALESCE(p_saklama_gun, v_panel_saklama_gun, 90);

  IF v_hedef_saklama_gun > 0 THEN
    v_saklama_bitis := now() + make_interval(days => v_hedef_saklama_gun);
  ELSE
    v_saklama_bitis := NULL;
  END IF;

  INSERT INTO public.kart_ekleri (
    kart_id, panel_id, yukleyen_id, ek_tipi, dosya_yolu, dosya_boyutu,
    mime_tipi, kvkk_onayli, sansur_uygulandi, exif_temizlendi, saklama_bitis_tarihi
  )
  VALUES (
    p_kart_id, v_panel_id, v_kullanici_id, v_ek_tipi, v_dosya_yolu, p_dosya_boyutu,
    v_mime_tipi, true, coalesce(p_sansur_uygulandi, false), true, v_saklama_bitis
  )
  RETURNING public.kart_ekleri.id INTO v_yeni_id;

  RETURN QUERY
  SELECT
    ke.id, ke.kart_id, ke.panel_id, ke.yukleyen_id,
    CAST(ke.ek_tipi AS text), CAST(ke.dosya_yolu AS text), ke.dosya_boyutu,
    CAST(ke.mime_tipi AS text), ke.kvkk_onayli, ke.sansur_uygulandi,
    ke.exif_temizlendi, ke.saklama_bitis_tarihi, ke.olusturma_tarihi
  FROM public.kart_ekleri ke
  WHERE ke.id = v_yeni_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.kart_eklerini_listele(
  p_kart_id uuid
)
RETURNS TABLE(
  id uuid,
  kart_id uuid,
  panel_id uuid,
  yukleyen_id uuid,
  yukleyen_ad_soyad text,
  ek_tipi text,
  dosya_yolu text,
  dosya_boyutu integer,
  mime_tipi text,
  kvkk_onayli boolean,
  sansur_uygulandi boolean,
  exif_temizlendi boolean,
  saklama_bitis_tarihi timestamptz,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_gonderen_id uuid;
  v_hedef_id uuid;
  v_rol text;
  v_katilimci_mi boolean := false;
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

  SELECT ka.panel_id, ka.gonderen_kullanici_id, ka.hedef_kullanici_id
  INTO v_panel_id, v_gonderen_id, v_hedef_id
  FROM public.kartlar ka
  WHERE ka.id = p_kart_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'İlgili aksiyon kartı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.kart_katilimcilari kk
    WHERE kk.kart_id = p_kart_id
      AND kk.kullanici_id = v_kullanici_id
  )
  INTO v_katilimci_mi;

  IF v_gonderen_id IS DISTINCT FROM v_kullanici_id
     AND v_hedef_id IS DISTINCT FROM v_kullanici_id
     AND NOT v_katilimci_mi
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu kartın eklerini görüntüleme yetkiniz bulunmuyor.';
  END IF;

  RETURN QUERY
  SELECT
    ke.id, ke.kart_id, ke.panel_id, ke.yukleyen_id,
    CAST(ku.ad_soyad AS text), CAST(ke.ek_tipi AS text), CAST(ke.dosya_yolu AS text),
    ke.dosya_boyutu, CAST(ke.mime_tipi AS text), ke.kvkk_onayli,
    ke.sansur_uygulandi, ke.exif_temizlendi, ke.saklama_bitis_tarihi, ke.olusturma_tarihi
  FROM public.kart_ekleri ke
  INNER JOIN public.kullanicilar ku ON ku.id = ke.yukleyen_id
  WHERE ke.kart_id = p_kart_id
  ORDER BY ke.olusturma_tarihi DESC;
END;
$$;

-- ============================================================================
-- 4) Realtime Yayını (Idempotent)
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'kart_ekleri'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kart_ekleri;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'kart_katilimcilari'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kart_katilimcilari;
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamptz
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamptz
) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_eki_kaydet(uuid, text, text, integer, text, boolean, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_eki_kaydet(uuid, text, text, integer, text, boolean, boolean, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_eklerini_listele(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_eklerini_listele(uuid) TO authenticated;
