-- Paket 18: "Gördüm / Duyuru" Kart Modu (İdempotent)
-- 1) kartlar tablosuna duyuru_modu sütunu eklenir
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS duyuru_modu boolean NOT NULL DEFAULT false;

-- 2) evrensel_kart_olustur (25 parametreli eski imza temizlenir, 26 parametreli yeni imza kurulur)
DROP FUNCTION IF EXISTS public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamp with time zone, uuid, boolean, text
);

CREATE OR REPLACE FUNCTION public.evrensel_kart_olustur(
  p_panel_id uuid,
  p_baslik text,
  p_sablon_id uuid DEFAULT NULL::uuid,
  p_arketip text DEFAULT NULL::text,
  p_kapanis text DEFAULT NULL::text,
  p_mali_kritik boolean DEFAULT false,
  p_aciklama text DEFAULT NULL::text,
  p_ozel_alanlar jsonb DEFAULT '{}'::jsonb,
  p_tutar numeric DEFAULT NULL::numeric,
  p_para_birimi text DEFAULT 'TRY'::text,
  p_hedef_kullanici_id uuid DEFAULT NULL::uuid,
  p_dis_baglanti_id uuid DEFAULT NULL::uuid,
  p_ust_kart_id uuid DEFAULT NULL::uuid,
  p_bagimli_kart_id uuid DEFAULT NULL::uuid,
  p_hedef_miktar numeric DEFAULT NULL::numeric,
  p_birim text DEFAULT NULL::text,
  p_onay_esik_yuzde integer DEFAULT NULL::integer,
  p_ortak_vitrin boolean DEFAULT false,
  p_acil_mi boolean DEFAULT false,
  p_katilimcilar jsonb DEFAULT NULL::jsonb,
  p_periyot_gun integer DEFAULT NULL::integer,
  p_sonraki_tetik_zamani timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_istemci_islem_id uuid DEFAULT NULL::uuid,
  p_gorsel_zorunlu boolean DEFAULT false,
  p_kapanis_modu text DEFAULT 'herkes_ayri'::text,
  p_duyuru_modu boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid;
  v_rol text;
  v_arketip text;
  v_kapanis text;
  v_kapanis_modu text;
  v_duyuru_modu boolean := COALESCE(p_duyuru_modu, false);
  v_gorsel_zorunlu boolean;
  v_kalip text;
  v_mali_kritik boolean;
  v_finans_yonu text;
  v_durum text := 'iletilen';
  v_bildirim_kademesi text;
  v_kademe_tip_oid oid;
  v_kademe_typtype "char";
  v_kart_rec public.kartlar;
  v_kart_id uuid;
  v_kendine_mi boolean;
  v_baskasina_mi boolean;
  v_coklu_katilimci_mi boolean;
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
  v_kapanis := CASE
    WHEN v_duyuru_modu THEN 'tekil'
    ELSE COALESCE(NULLIF(btrim(p_kapanis), ''), 'tekil')
  END;
  v_kapanis_modu := CASE
    WHEN v_duyuru_modu THEN 'herkes_ayri'
    WHEN COALESCE(p_kapanis_modu, 'herkes_ayri') = 'tek_kisi_yeterli' THEN 'tek_kisi_yeterli'
    ELSE 'herkes_ayri'
  END;
  v_gorsel_zorunlu := CASE
    WHEN v_duyuru_modu THEN false
    ELSE COALESCE(p_gorsel_zorunlu, false)
  END;
  v_mali_kritik := (NOT v_duyuru_modu) AND (COALESCE(p_mali_kritik, false) OR (v_arketip = 'transfer_deger'));

  v_finans_yonu := CASE
    WHEN NOT v_mali_kritik THEN 'gelir'
    WHEN COALESCE(p_ozel_alanlar->>'alt_tur', '') = 'odeme_gider' THEN 'gider'
    ELSE 'gelir'
  END;

  v_coklu_katilimci_mi := (p_katilimcilar IS NOT NULL AND jsonb_array_length(p_katilimcilar) > 0);

  v_kendine_mi :=
    p_dis_baglanti_id IS NULL
    AND (p_hedef_kullanici_id IS NULL OR p_hedef_kullanici_id = v_uid)
    AND NOT v_coklu_katilimci_mi;

  IF v_kendine_mi AND v_kapanis IN ('ikili_mutabakat', 'pasif_onay') THEN
    v_kapanis := 'tekil';
  END IF;

  v_baskasina_mi :=
    p_dis_baglanti_id IS NOT NULL
    OR (p_hedef_kullanici_id IS NOT NULL AND p_hedef_kullanici_id <> v_uid)
    OR v_coklu_katilimci_mi;

  v_kalip := CASE
    WHEN v_duyuru_modu THEN 'bilgi_duyuru'
    WHEN v_mali_kritik OR v_arketip = 'transfer_deger' THEN 'tahsilat_odeme'
    WHEN v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') THEN 'onay_mutabakat'
    WHEN v_kapanis = 'havuz_secim' THEN 'karar_katilim'
    ELSE 'gorev_havuz'
  END;

  IF v_duyuru_modu THEN
    v_durum := 'iletilen';
  ELSIF v_coklu_katilimci_mi THEN
    v_durum := 'iletilen';
  ELSIF v_kapanis = 'ikili_mutabakat' AND v_mali_kritik AND v_baskasina_mi THEN
    v_durum := 'islemde';
  ELSIF v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') AND NOT v_kendine_mi THEN
    v_durum := 'teyit_bekliyor';
  ELSE
    v_durum := 'iletilen';
  END IF;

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
      'bildirim_kademesi', v_bildirim_kademesi,
      'finans_yonu', v_finans_yonu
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
    bildirim_kademesi,
    istemci_islem_id,
    gorsel_zorunlu,
    kapanis_modu,
    duyuru_modu
  )
  VALUES (
    p_panel_id,
    v_uid,
    COALESCE(
      p_hedef_kullanici_id,
      CASE
        WHEN p_dis_baglanti_id IS NULL AND NOT v_coklu_katilimci_mi THEN v_uid
        ELSE NULL
      END
    ),
    p_dis_baglanti_id,
    p_sablon_id,
    p_ust_kart_id,
    p_bagimli_kart_id,
    v_kart_rec.kalip,
    v_kart_rec.arketip,
    v_kart_rec.kapanis,
    v_mali_kritik,
    v_kart_rec.finans_yonu,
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
    p_istemci_islem_id,
    v_gorsel_zorunlu,
    v_kapanis_modu,
    v_duyuru_modu
  )
  RETURNING id INTO v_kart_id;

  IF v_coklu_katilimci_mi THEN
    FOR v_eleman IN SELECT * FROM jsonb_array_elements(p_katilimcilar) LOOP
      v_sira := v_sira + 1;
      INSERT INTO public.kart_katilimcilari (
        kart_id,
        kullanici_id,
        dis_baglanti_id,
        katilim_tipi,
        sira_no,
        karar,
        durum
      )
      VALUES (
        v_kart_id,
        NULLIF(v_eleman->>'kullanici_id', '')::uuid,
        NULLIF(v_eleman->>'dis_baglanti_id', '')::uuid,
        COALESCE(NULLIF(v_eleman->>'katilim_tipi', ''), 'onayci'),
        COALESCE(NULLIF(v_eleman->>'sira_no', '')::integer, v_sira),
        'bekliyor',
        'acik'
      );
    END LOOP;
  ELSIF v_duyuru_modu AND p_hedef_kullanici_id IS NOT NULL AND p_hedef_kullanici_id <> v_uid THEN
    INSERT INTO public.kart_katilimcilari (
      kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar, durum
    )
    VALUES (
      v_kart_id, p_hedef_kullanici_id, p_dis_baglanti_id, 'onayci', 1, 'bekliyor', 'acik'
    );
  ELSIF v_kapanis = 'ikili_mutabakat' AND v_mali_kritik AND v_baskasina_mi THEN
    INSERT INTO public.kart_katilimcilari (
      kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar, durum
    )
    VALUES
      (v_kart_id, p_hedef_kullanici_id, p_dis_baglanti_id, 'onayci', 1, 'bekliyor', 'acik'),
      (v_kart_id, v_uid, NULL, 'onayci', 2, 'bekliyor', 'acik');
  ELSIF v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') AND v_baskasina_mi THEN
    INSERT INTO public.kart_katilimcilari (
      kart_id, kullanici_id, dis_baglanti_id, katilim_tipi, sira_no, karar, durum
    )
    VALUES (
      v_kart_id, p_hedef_kullanici_id, p_dis_baglanti_id, 'onayci', 1, 'bekliyor', 'acik'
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
      (NOT v_duyuru_modu) AND v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi'),
      CASE
        WHEN (NOT v_duyuru_modu) AND v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN 'bekliyor'
        ELSE 'gerekmiyor'
      END
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN v_kart_id;
END;
$function$;

-- 3) kart_aksiyon_isle: 'gordum' aksiyonu ile Duyuru Modu tek tık okundu kapanışı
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
SET search_path TO 'public'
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

  v_yonetici_mi := v_rol IN ('sahip', 'yedek_sahip', 'yonetici') OR v_kart.gonderen_kullanici_id = v_uid;
  v_baskasina_giden := (v_kart.gonderen_kullanici_id = v_uid)
    AND v_kart.hedef_kullanici_id IS NOT NULL
    AND v_kart.hedef_kullanici_id <> v_uid;
  v_temiz_not := NULLIF(btrim(COALESCE(p_not, '')), '');

  -- 0) GÖRDÜM (Duyuru Modu)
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

  -- A) TESLİM ET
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

  -- B) KİŞİ ONAYLA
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

  -- C) REVİZE İSTE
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

  -- D) KAPAT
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

  -- E) GERİ ÇEK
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

  -- F) YENİDEN AÇ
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

  -- G) UYGUNUM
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

  -- H) SEÇ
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

  -- I) REDDET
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

  -- J) ONAYLA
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

NOTIFY pgrst, 'reload schema';
