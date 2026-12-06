-- ============================================================================
-- Paket 7: İzole Kart Aksiyon Eşitleme, Davet sapka_etiketi NOT NULL ve
-- Çapraz SQL Onarımı (İdempotent)
-- ============================================================================

-- A) public.panel_davetine_yanit_ver(p_talep_id uuid, p_karar text)
DROP FUNCTION IF EXISTS public.panel_davetine_yanit_ver(uuid, text);

CREATE OR REPLACE FUNCTION public.panel_davetine_yanit_ver(
  p_talep_id uuid,
  p_karar text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
      WHEN v_talep.rol IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci')
        THEN v_talep.rol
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
$$;

-- B) public.private_card_action(p_card_id uuid, p_action text, p_note text DEFAULT NULL)
DROP FUNCTION IF EXISTS public.private_card_action(uuid, text, text);

CREATE OR REPLACE FUNCTION public.private_card_action(
  p_card_id uuid,
  p_action text,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_card record;
  v_temiz_not text;
  v_yeni_durum text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_action NOT IN ('complete', 'confirm', 'approve', 'dispute', 'reject', 'reopen') THEN
    RAISE EXCEPTION 'Geçersiz izole kart aksiyonu.';
  END IF;

  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta erişim yetkiniz yok.';
  END IF;

  SELECT * INTO v_card
  FROM public.private_cards
  WHERE id = p_card_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'İzole kart bulunamadı.';
  END IF;

  v_temiz_not := NULLIF(btrim(COALESCE(p_note, '')), '');

  IF p_action IN ('complete', 'confirm', 'approve') THEN
    IF v_card.status = 'disputed' THEN
      RAISE EXCEPTION 'İhtilaflı kart doğrudan onaylanamaz. Önce yeniden onaya sunulmalıdır.' USING ERRCODE = 'P0001';
    END IF;

    IF v_card.kapanis = 'tekil' THEN
      v_yeni_durum := 'completed';
      UPDATE public.private_cards
      SET
        status = v_yeni_durum,
        completed_at = now(),
        completed_by = v_uid
      WHERE id = p_card_id;
    ELSE
      -- ikili_mutabakat
      IF v_card.status = 'active' THEN
        IF v_card.creator_id = v_uid THEN
          RAISE EXCEPTION 'Karşı onaylı kartı gönderen tek taraflı kapatamaz. Karşı tarafın onayı bekleniyor.' USING ERRCODE = 'P0001';
        END IF;

        IF COALESCE(v_card.tutar, 0) > 0 THEN
          v_yeni_durum := 'pending_confirm';
          UPDATE public.private_cards
          SET status = v_yeni_durum
          WHERE id = p_card_id;
        ELSE
          v_yeni_durum := 'completed';
          UPDATE public.private_cards
          SET
            status = v_yeni_durum,
            completed_at = now(),
            completed_by = v_uid
          WHERE id = p_card_id;
        END IF;
      ELSIF v_card.status = 'pending_confirm' THEN
        IF v_card.creator_id <> v_uid THEN
          RAISE EXCEPTION 'Onayınız zaten kaydedildi, gönderenin son onayı bekleniyor.' USING ERRCODE = 'P0001';
        END IF;

        v_yeni_durum := 'completed';
        UPDATE public.private_cards
        SET
          status = v_yeni_durum,
          completed_at = now(),
          completed_by = v_uid
        WHERE id = p_card_id;
      ELSE
        v_yeni_durum := v_card.status;
      END IF;
    END IF;

  ELSIF p_action IN ('dispute', 'reject') THEN
    IF v_card.status = 'completed' THEN
      RAISE EXCEPTION 'Tamamlanmış kartta itiraz edilemez.' USING ERRCODE = 'P0001';
    END IF;

    v_yeni_durum := 'disputed';
    UPDATE public.private_cards
    SET
      status = v_yeni_durum,
      itiraz_gerekcesi = left(COALESCE(v_temiz_not, 'İtiraz edildi'), 300)
    WHERE id = p_card_id;

  ELSIF p_action = 'reopen' THEN
    IF v_card.creator_id <> v_uid THEN
      RAISE EXCEPTION 'Kartı yalnızca oluşturan kişi yeniden açabilir.' USING ERRCODE = 'P0001';
    END IF;

    v_yeni_durum := 'active';
    UPDATE public.private_cards
    SET
      status = v_yeni_durum,
      itiraz_gerekcesi = NULL,
      completed_at = NULL,
      completed_by = NULL
    WHERE id = p_card_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'card_id', p_card_id,
    'status', v_yeni_durum
  );
END;
$$;

-- C) public.kart_aksiyon_isle(...) — ENUM-güvenli durum yazımı doğrulaması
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

REVOKE ALL ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.private_card_action(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_action(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_aksiyon_isle(uuid, text, integer, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
