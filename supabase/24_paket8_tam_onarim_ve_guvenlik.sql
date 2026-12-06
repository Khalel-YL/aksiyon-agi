-- Paket 8 ön temizlik: Dönüş tipi çakışmalarını (42P13) engelle
DROP FUNCTION IF EXISTS public.panel_uye_rol_guncelle(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.kopru_karti_aktar(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.sureli_davet_ile_katil(text, text);
DROP FUNCTION IF EXISTS public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text);
DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date);
DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean);
DROP FUNCTION IF EXISTS public.panel_tahsilat_ozeti_getir(uuid);
DROP FUNCTION IF EXISTS public.sureli_davet_olustur(uuid, integer, integer, text);
DROP FUNCTION IF EXISTS public.panel_davetlerini_listele(uuid);
DROP FUNCTION IF EXISTS public.sureli_davet_iptal_et(uuid);
DROP FUNCTION IF EXISTS public.panel_sessiz_saat_guncelle(uuid, boolean, text, text);
DROP FUNCTION IF EXISTS public.kart_yanit_notu_kaydet(uuid, text, text);
DROP FUNCTION IF EXISTS public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean);
DROP FUNCTION IF EXISTS public.izole_kart_push_tokenlarini_getir(uuid);
-- Paket 8: SQL Overload Temizliği, ENUM/yedek_sahip Onarımı, Yıldız Panel Mahremiyeti ve Push RPC Onarımları
-- Tamamen idempotenttir.

-- ============================================================================
-- A. OVERLOAD ÇAKIŞMASINI KESİN BİTİR (evrensel_kart_olustur & kart_aksiyon_isle)
-- ============================================================================
DO $$
DECLARE
  v_sig text;
BEGIN
  FOR v_sig IN
    SELECT oid::regprocedure::text
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname IN ('evrensel_kart_olustur', 'kart_aksiyon_isle')
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || v_sig || ' CASCADE';
  END LOOP;
END $$;

-- Kanonik public.evrensel_kart_olustur (23 parametre, p_istemci_islem_id dahil)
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

  v_kart_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object(
      'kalip', v_kalip,
      'durum', v_durum,
      'bildirim_kademesi', CASE WHEN COALESCE(p_acil_mi, false) THEN 'acil' ELSE 'standart' END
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
    v_arketip,
    v_kapanis,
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

-- Kanonik public.kart_aksiyon_isle (6 parametre, p_istemci_islem_id dahil)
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
  v_yeni_durum text;
  v_hareket_etiketi text;
  v_temiz_not text;
  v_kart_rec public.kartlar;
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
    IF v_kart.durum::text = 'ihtilafli' THEN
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
      WHEN v_kart.kapanis = 'tekil'
        OR (v_kart.kapanis = 'ikili_mutabakat' AND COALESCE(v_kart.mali_kritik, false))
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

  RETURN jsonb_build_object(
    'kart_id', p_kart_id,
    'durum', v_yeni_durum,
    'aksiyon', p_aksiyon
  );
END;
$$;

-- ============================================================================
-- B. ENUM VE yedek_sahip ONARIMLARI
-- ============================================================================

-- 1) panel_uye_rol_guncelle (ENUM-güvenli)
DROP FUNCTION IF EXISTS public.panel_uye_rol_guncelle(uuid, uuid, text);
CREATE OR REPLACE FUNCTION public.panel_uye_rol_guncelle(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid,
  p_yeni_rol text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_hedef_rol text;
  v_uye_rec public.panel_uyelikleri;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_yeni_rol NOT IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci') THEN
    RAISE EXCEPTION 'Geçersiz rol seçimi.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_benim_rol, '') NOT IN ('sahip', 'yedek_sahip') THEN
    RAISE EXCEPTION 'Üye rolünü yalnızca panel sahibi veya yedek sahip değiştirebilir.';
  END IF;

  SELECT pu.rol::text INTO v_hedef_rol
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

  v_uye_rec := jsonb_populate_record(
    NULL::public.panel_uyelikleri,
    jsonb_build_object('rol', p_yeni_rol)
  );

  UPDATE public.panel_uyelikleri
  SET rol = v_uye_rec.rol
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$$;

-- 2) kopru_karti_aktar (ENUM-güvenli durum & bildirim_kademesi)
DROP FUNCTION IF EXISTS public.kopru_karti_aktar(uuid, uuid, text);
CREATE OR REPLACE FUNCTION public.kopru_karti_aktar(
  p_kaynak_kart_id uuid,
  p_hedef_panel_id uuid,
  p_not text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_kaynak record;
  v_rol text;
  v_hedef_kullanici_id uuid;
  v_yeni_kart_id uuid;
  v_temiz_not text;
  v_aciklama text;
  v_kart_rec public.kartlar;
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

  SELECT * INTO v_kaynak
  FROM public.kartlar
  WHERE id = p_kaynak_kart_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kaynak kart bulunamadı.';
  END IF;

  SELECT pu.rol::text INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_kaynak.panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_kaynak.gonderen_kullanici_id IS DISTINCT FROM v_uid
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu kartı bağlı panele aktarma yetkiniz yok.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.panel_kopruleri pk
    WHERE pk.durum = 'aktif'
      AND (
        (pk.kaynak_panel_id = v_kaynak.panel_id AND pk.hedef_panel_id = p_hedef_panel_id)
        OR (pk.hedef_panel_id = v_kaynak.panel_id AND pk.kaynak_panel_id = p_hedef_panel_id)
      )
  ) THEN
    RAISE EXCEPTION 'Seçilen paneller arasında aktif bir köprü bulunmuyor.';
  END IF;

  SELECT pu.kullanici_id INTO v_hedef_kullanici_id
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_hedef_panel_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
    AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
  ORDER BY CASE pu.rol::text WHEN 'sahip' THEN 1 WHEN 'yedek_sahip' THEN 2 ELSE 3 END
  LIMIT 1;

  IF v_hedef_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Hedef panelde yetkili yönetici bulunamadı.';
  END IF;

  v_temiz_not := NULLIF(btrim(COALESCE(p_not, '')), '');
  v_aciklama := COALESCE(
    CASE
      WHEN v_temiz_not IS NOT NULL AND v_kaynak.aciklama IS NOT NULL THEN v_kaynak.aciklama || E'\n\nKöprü Notu: ' || v_temiz_not
      WHEN v_temiz_not IS NOT NULL THEN 'Köprü Notu: ' || v_temiz_not
      ELSE v_kaynak.aciklama
    END,
    ''
  );

  v_kart_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object(
      'durum', 'teyit_bekliyor',
      'bildirim_kademesi', CASE WHEN COALESCE(v_kaynak.acil_mi, false) THEN 'acil' ELSE 'standart' END
    )
  );

  INSERT INTO public.kartlar (
    panel_id,
    gonderen_kullanici_id,
    hedef_kullanici_id,
    ust_kart_id,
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
    acil_mi,
    bildirim_kademesi
  )
  VALUES (
    p_hedef_panel_id,
    v_uid,
    v_hedef_kullanici_id,
    p_kaynak_kart_id,
    v_kaynak.kalip,
    COALESCE(v_kaynak.arketip, 'surec_gorev'),
    'ikili_mutabakat',
    COALESCE(v_kaynak.mali_kritik, false),
    v_kart_rec.durum,
    v_kaynak.baslik,
    NULLIF(v_aciklama, ''),
    COALESCE(v_kaynak.ozel_alanlar, '{}'::jsonb),
    v_kaynak.tutar,
    COALESCE(v_kaynak.para_birimi, 'TRY'),
    COALESCE(v_kaynak.acil_mi, false),
    v_kart_rec.bildirim_kademesi
  )
  RETURNING id INTO v_yeni_kart_id;

  INSERT INTO public.kart_katilimcilari (
    kart_id, kullanici_id, katilim_tipi, sira_no, karar
  )
  VALUES (
    v_yeni_kart_id, v_hedef_kullanici_id, 'onayci', 1, 'bekliyor'
  );

  BEGIN
    INSERT INTO public.kayit_hareketleri (
      kart_id, yapan_kullanici_id, kanal, aksiyon_etiketi, aciklama_notu,
      onay_gerektirir_mi, karsi_onay_durumu
    )
    VALUES (
      v_yeni_kart_id, v_uid, 'mobil', 'kart_olusturuldu',
      'Köprü ile aktarıldı: ' || v_kaynak.baslik, true, 'bekliyor'
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'kart_id', v_yeni_kart_id,
    'hedef_kullanici_id', v_hedef_kullanici_id
  );
END;
$$;

-- 3) sureli_davet_ile_katil (sapka_etiketi NOT NULL koruması + ENUM-güvenli rol)
DROP FUNCTION IF EXISTS public.sureli_davet_ile_katil(text, text);
CREATE OR REPLACE FUNCTION public.sureli_davet_ile_katil(
  p_davet_kodu text,
  p_sapka_etiketi text DEFAULT NULL
)
RETURNS TABLE(
  panel_id uuid,
  panel_adi text,
  zaten_uyeydi boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_temiz_kod text;
  v_temiz_etiket text;
  v_son_etiket text;
  v_davet public.panel_davetleri;
  v_panel public.paneller;
  v_zorunlu boolean;
  v_mevcut_uyelik uuid;
  v_uye_rec public.panel_uyelikleri;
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

  v_temiz_kod := upper(btrim(coalesce(p_davet_kodu, '')));
  IF v_temiz_kod = '' THEN
    RAISE EXCEPTION 'Davet kodu boş olamaz.';
  END IF;

  SELECT *
  INTO v_davet
  FROM public.panel_davetleri pd
  WHERE pd.davet_kodu = v_temiz_kod
  FOR UPDATE;

  IF v_davet.id IS NULL THEN
    RAISE EXCEPTION 'Bu davet kodu bulunamadı veya geçersiz.';
  END IF;

  IF NOT v_davet.aktif THEN
    RAISE EXCEPTION 'Bu davet bağlantısı yönetici tarafından iptal edilmiş.';
  END IF;

  IF v_davet.bitis_tarihi <= now() THEN
    RAISE EXCEPTION 'Bu davet bağlantısının süresi dolmuş.';
  END IF;

  IF v_davet.maks_kullanim IS NOT NULL AND v_davet.kullanim_sayisi >= v_davet.maks_kullanim THEN
    RAISE EXCEPTION 'Bu davet bağlantısının kullanım limiti dolmuş.';
  END IF;

  SELECT *
  INTO v_panel
  FROM public.paneller p
  WHERE p.id = v_davet.panel_id
    AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel.id IS NULL THEN
    RAISE EXCEPTION 'Davete ait panel artık aktif değil.';
  END IF;

  SELECT pu.id
  INTO v_mevcut_uyelik
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel.id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_mevcut_uyelik IS NOT NULL THEN
    RETURN QUERY SELECT CAST(v_panel.id AS uuid), CAST(v_panel.ad AS text), CAST(true AS boolean);
    RETURN;
  END IF;

  v_temiz_etiket := NULLIF(btrim(coalesce(p_sapka_etiketi, '')), '');
  v_zorunlu := v_panel.etiket_basligi IS NOT NULL
    AND btrim(v_panel.etiket_basligi) <> ''
    AND lower(btrim(v_panel.etiket_basligi)) <> 'isteğe bağlı';

  IF v_zorunlu AND v_temiz_etiket IS NULL THEN
    RAISE EXCEPTION 'Bu panel için "%" bilgisi zorunludur.', btrim(v_panel.etiket_basligi);
  END IF;

  v_son_etiket := COALESCE(
    v_temiz_etiket,
    CASE WHEN v_panel.tip::text = 'kisisel' THEN 'ev_aile' ELSE 'is_mesai' END
  );

  v_uye_rec := jsonb_populate_record(
    NULL::public.panel_uyelikleri,
    jsonb_build_object('rol', 'katilimci')
  );

  IF EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = v_panel.id
      AND pu.kullanici_id = v_kullanici_id
  ) THEN
    UPDATE public.panel_uyelikleri
    SET rol = v_uye_rec.rol,
        sapka_etiketi = COALESCE(v_temiz_etiket, sapka_etiketi, v_son_etiket),
        ayrilma_tarihi = NULL,
        engellendi_mi = false
    WHERE public.panel_uyelikleri.panel_id = v_panel.id
      AND public.panel_uyelikleri.kullanici_id = v_kullanici_id;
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
      v_panel.id,
      v_kullanici_id,
      v_uye_rec.rol,
      v_son_etiket,
      false,
      true,
      false,
      false
    );
  END IF;

  UPDATE public.panel_davetleri pd
  SET kullanim_sayisi = kullanim_sayisi + 1
  WHERE pd.id = v_davet.id;

  RETURN QUERY SELECT CAST(v_panel.id AS uuid), CAST(v_panel.ad AS text), CAST(false AS boolean);
END;
$$;

-- 4) 05, 06, 07 yönetici kontrollü RPC'leri yedek_sahip + pu.rol::text ile güncelle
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
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu işlem için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date);
DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean);

CREATE OR REPLACE FUNCTION public.toplu_tahsilat_karti_olustur(
  p_panel_id uuid,
  p_hedef_kullanici_idleri uuid[],
  p_baslik text,
  p_aciklama text,
  p_tutar numeric,
  p_para_birimi text DEFAULT 'TRY',
  p_iban text DEFAULT NULL,
  p_alici_adi text DEFAULT NULL,
  p_banka_adi text DEFAULT NULL,
  p_vade_tarihi date DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
)
RETURNS TABLE(
  olusturulan_adet integer,
  toplu_dagitim_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Toplu tahsilat göndermek için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

CREATE OR REPLACE FUNCTION public.panel_tahsilat_ozeti_getir(
  p_panel_id uuid
)
RETURNS TABLE(
  toplu_dagitim_id uuid,
  baslik text,
  vade_tarihi date,
  olusturma_tarihi timestamptz,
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
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Tahsilat özetini görüntülemek için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

CREATE OR REPLACE FUNCTION public.sureli_davet_olustur(
  p_panel_id uuid,
  p_sure_dakika integer,
  p_maks_kullanim integer DEFAULT NULL,
  p_etiket text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Davet oluşturmak için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

CREATE OR REPLACE FUNCTION public.panel_davetlerini_listele(
  p_panel_id uuid
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panel davetlerini görüntülemek için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

CREATE OR REPLACE FUNCTION public.sureli_davet_iptal_et(
  p_davet_id uuid
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Daveti iptal etmek için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

DROP FUNCTION IF EXISTS public.panel_sessiz_saat_guncelle(uuid, boolean, text, text);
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
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panel sessiz saat ayarını değiştirmek için panel sahibi veya yöneticisi olmanız gerekir.';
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
$$;

-- ============================================================================
-- C. YILDIZ PANEL MAHREMİYETİ (RLS SERTLEŞTİRME)
-- ============================================================================

-- 1) kart_katilim_notlari SELECT politikası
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
        AND coalesce(pu.engellendi_mi, false) = false
        AND (
          p.bag_tipi::text <> 'yildiz_panel'
          OR pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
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

-- 2) kart_yanit_notu_kaydet RPC
CREATE OR REPLACE FUNCTION public.kart_yanit_notu_kaydet(
  p_kart_id uuid,
  p_durum text,
  p_not_metni text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_temiz_not text := btrim(COALESCE(p_not_metni, ''));
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.kartlar k
    JOIN public.paneller p ON p.id = k.panel_id
    JOIN public.panel_uyelikleri pu ON pu.panel_id = k.panel_id
    WHERE k.id = p_kart_id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
      AND (
        p.bag_tipi::text <> 'yildiz_panel'
        OR pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
        OR k.gonderen_kullanici_id = v_kullanici_id
        OR k.hedef_kullanici_id = v_kullanici_id
        OR EXISTS (
          SELECT 1
          FROM public.kart_katilimcilari kk
          WHERE kk.kart_id = k.id
            AND kk.kullanici_id = v_kullanici_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'Bu karta yanıt notu ekleme yetkiniz yok.';
  END IF;

  INSERT INTO public.kart_katilim_notlari (kart_id, kullanici_id, durum, not_metni)
  VALUES (
    p_kart_id,
    v_kullanici_id,
    COALESCE(NULLIF(btrim(p_durum), ''), 'yanit'),
    v_temiz_not
  )
  ON CONFLICT (kart_id, kullanici_id) DO UPDATE
  SET durum = EXCLUDED.durum,
      not_metni = EXCLUDED.not_metni,
      guncellenme_tarihi = now();
END;
$$;

-- 3) kullanici_kart_alt_maddeye_erisebilir_mi
CREATE OR REPLACE FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(p_kart_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.kartlar k
    JOIN public.paneller p ON p.id = k.panel_id
    JOIN public.kullanicilar u ON u.auth_user_id = auth.uid()
    WHERE k.id = p_kart_id
      AND u.aktif_mi = true
      AND (
        k.gonderen_kullanici_id = u.id
        OR k.hedef_kullanici_id = u.id
        OR EXISTS (
          SELECT 1
          FROM public.kart_katilimcilari kk
          WHERE kk.kart_id = k.id
            AND kk.kullanici_id = u.id
        )
        OR EXISTS (
          SELECT 1
          FROM public.panel_uyelikleri pu
          WHERE pu.panel_id = k.panel_id
            AND pu.kullanici_id = u.id
            AND pu.ayrilma_tarihi IS NULL
            AND coalesce(pu.engellendi_mi, false) = false
            AND (
              p.bag_tipi::text <> 'yildiz_panel'
              OR pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
            )
        )
      )
  );
$$;

-- ============================================================================
-- D. PUSH BİLDİRİM RPC ONARIMLARI
-- ============================================================================

-- 1) hedef_push_tokenlarini_getir (çemberden kurumsal panel davetini de kapsa)
DROP FUNCTION IF EXISTS public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean);
CREATE OR REPLACE FUNCTION public.hedef_push_tokenlarini_getir(
  p_hedef_kullanici_idleri uuid[] DEFAULT NULL,
  p_panel_id uuid DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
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
  v_gonderen_id uuid;
  v_su_an_tr timestamp;
  v_su_an_saat time;
  v_hafta_sonu_mu boolean;
  v_panel_sessiz_aktif boolean := false;
  v_panel_sessiz_baslangic time := '22:00'::time;
  v_panel_sessiz_bitis time := '08:00'::time;
  v_panel_sessizde_mi boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_gonderen_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_gonderen_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  IF p_panel_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.panel_id = p_panel_id
        AND pu.kullanici_id = v_gonderen_id
        AND pu.ayrilma_tarihi IS NULL
        AND coalesce(pu.engellendi_mi, false) = false
    ) THEN
      RAISE EXCEPTION 'Bu panel için bildirim alıcısı sorgulama yetkiniz yok.';
    END IF;

    SELECT
      coalesce(p.sessiz_saat_aktif, false),
      coalesce(p.sessiz_baslangic, '22:00'::time),
      coalesce(p.sessiz_bitis, '08:00'::time)
    INTO v_panel_sessiz_aktif, v_panel_sessiz_baslangic, v_panel_sessiz_bitis
    FROM public.paneller p
    WHERE p.id = p_panel_id
      AND p.aktif_mi = true
    LIMIT 1;
  END IF;

  v_su_an_tr := now() AT TIME ZONE 'Europe/Istanbul';
  v_su_an_saat := v_su_an_tr::time;
  v_hafta_sonu_mu := EXTRACT(ISODOW FROM v_su_an_tr) IN (6, 7);

  IF v_panel_sessiz_aktif AND v_panel_sessiz_baslangic <> v_panel_sessiz_bitis THEN
    IF v_panel_sessiz_baslangic < v_panel_sessiz_bitis THEN
      v_panel_sessizde_mi := v_su_an_saat >= v_panel_sessiz_baslangic AND v_su_an_saat < v_panel_sessiz_bitis;
    ELSE
      v_panel_sessizde_mi := v_su_an_saat >= v_panel_sessiz_baslangic OR v_su_an_saat < v_panel_sessiz_bitis;
    END IF;
  END IF;

  RETURN QUERY
  WITH hedef_kullanicilar AS (
    SELECT DISTINCT ku.id
    FROM public.kullanicilar ku
    WHERE p_hedef_kullanici_idleri IS NOT NULL
      AND coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) > 0
      AND ku.id = ANY(p_hedef_kullanici_idleri)
      AND ku.id <> v_gonderen_id
      AND ku.aktif_mi = true
      AND (
        p_panel_id IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.panel_uyelikleri pu
          WHERE pu.panel_id = p_panel_id
            AND pu.kullanici_id = ku.id
            AND pu.ayrilma_tarihi IS NULL
            AND coalesce(pu.engellendi_mi, false) = false
        )
        OR EXISTS (
          SELECT 1
          FROM public.panel_davet_talepleri pdt
          WHERE pdt.panel_id = p_panel_id
            AND pdt.hedef_kullanici_id = ku.id
            AND pdt.durum = 'beklemede'
        )
      )
    UNION
    SELECT DISTINCT pu.kullanici_id
    FROM public.panel_uyelikleri pu
    INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
    WHERE (p_hedef_kullanici_idleri IS NULL OR coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) = 0)
      AND p_panel_id IS NOT NULL
      AND pu.panel_id = p_panel_id
      AND pu.kullanici_id <> v_gonderen_id
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
  )
  SELECT
    t.kullanici_id,
    t.expo_push_token,
    t.platform,
    CASE
      WHEN coalesce(p_acil_mi, false) = true THEN false
      WHEN v_panel_sessizde_mi THEN true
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
  FROM hedef_kullanicilar hk
  INNER JOIN public.kullanicilar ku ON ku.id = hk.id
  INNER JOIN public.kullanici_push_tokenlari t ON t.kullanici_id = ku.id
  WHERE t.aktif = true;
END;
$$;

-- 2) izole_kart_push_tokenlarini_getir (acil_mi desteği)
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
  v_acil_mi boolean := false;
  v_su_an_tr timestamp;
  v_su_an_saat time;
  v_hafta_sonu_mu boolean;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT coalesce(c.acil_mi, false)
  INTO v_acil_mi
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
  LIMIT 1;

  IF NOT FOUND THEN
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
      WHEN coalesce(v_acil_mi, false) = true THEN false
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

-- ============================================================================
-- YETKİLER VE ŞEMA YENİLEME
-- ============================================================================
REVOKE ALL ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamptz, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamptz, uuid
) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kopru_karti_aktar(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kopru_karti_aktar(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.sureli_davet_ile_katil(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sureli_davet_ile_katil(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_tahsilat_ozeti_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_tahsilat_ozeti_getir(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.sureli_davet_olustur(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sureli_davet_olustur(uuid, integer, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_davetlerini_listele(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetlerini_listele(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.sureli_davet_iptal_et(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sureli_davet_iptal_et(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_sessiz_saat_guncelle(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_sessiz_saat_guncelle(uuid, boolean, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_yanit_notu_kaydet(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_yanit_notu_kaydet(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.izole_kart_push_tokenlarini_getir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.izole_kart_push_tokenlarini_getir(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
