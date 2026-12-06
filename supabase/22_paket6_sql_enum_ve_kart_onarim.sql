-- ============================================================================
-- Paket 6: Supabase ENUM / Kart / Davet Tam Onarımı
-- Tamamen idempotenttir, kendi kendine yeterlidir.
-- ============================================================================

-- A) public.create_isolated_card_v2(...) — Eski fonksiyonu çağırmadan ENUM-güvenli kayıt
DROP FUNCTION IF EXISTS public.create_isolated_card_v2(
  text, text, jsonb, uuid[], text, numeric, boolean
);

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
    IF p_target_member_ids IS NOT NULL THEN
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
    END IF;

    IF coalesce(array_length(v_uyeler, 1), 0) = 0 THEN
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

-- B) public.cemberden_panele_davet_et(...) — ENUM-güvenli rol ve bağlantı kontrolü
CREATE OR REPLACE FUNCTION public.cemberden_panele_davet_et(
  p_panel_id uuid,
  p_hedef_auth_user_id uuid,
  p_rol text DEFAULT 'katilimci',
  p_sapka_etiketi text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_benim_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_benim_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panele üye davet etme yetkiniz yok.';
  END IF;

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
    WHEN coalesce(p_rol, '') IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci')
      THEN p_rol
    ELSE 'katilimci'
  END;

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
$$;

-- C) public.panel_davetine_yanit_ver(...) — RETURNS text ve jsonb_populate_record ile ENUM-güvenli yazım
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

  SELECT p.ad INTO v_panel_adi
  FROM public.paneller p
  WHERE p.id = v_talep.panel_id AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel_adi IS NULL THEN
    RAISE EXCEPTION 'Panel artık aktif değil.';
  END IF;

  IF p_karar = 'kabul' THEN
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
        sapka_etiketi = COALESCE(v_talep.sapka_etiketi, sapka_etiketi),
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
        v_talep.sapka_etiketi,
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

-- D) public.evrensel_kart_olustur(...) — ENUM-güvenli jsonb_populate_record yazımı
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

REVOKE ALL ON FUNCTION public.create_isolated_card_v2(text, text, jsonb, uuid[], text, numeric, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_isolated_card_v2(text, text, jsonb, uuid[], text, numeric, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) TO authenticated;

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

NOTIFY pgrst, 'reload schema';
