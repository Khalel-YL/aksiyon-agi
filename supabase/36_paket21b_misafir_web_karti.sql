-- Paket 21B: Uygulamasız Misafir Web Kartı, Telefon Normalizasyonu ve Geçmiş Eşleştirme
-- Idempotent migration (güvenle tekrar çalıştırılabilir)

ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS misafir_alici_adi text,
  ADD COLUMN IF NOT EXISTS misafir_alici_telefon text,
  ADD COLUMN IF NOT EXISTS misafir_erisim_kodu text,
  ADD COLUMN IF NOT EXISTS misafir_durum text NOT NULL DEFAULT 'yok',
  ADD COLUMN IF NOT EXISTS misafir_gorulme_sayisi integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS misafir_ilk_gorulme_tarihi timestamptz,
  ADD COLUMN IF NOT EXISTS misafir_onay_tarihi timestamptz,
  ADD COLUMN IF NOT EXISTS misafir_onay_notu text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'kartlar_misafir_durum_check'
      AND conrelid = 'public.kartlar'::regclass
  ) THEN
    ALTER TABLE public.kartlar
      ADD CONSTRAINT kartlar_misafir_durum_check
      CHECK (misafir_durum IN ('yok', 'gonderildi', 'goruldu', 'onaylandi'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'kartlar_misafir_erisim_kodu_key'
      AND conrelid = 'public.kartlar'::regclass
  ) THEN
    ALTER TABLE public.kartlar
      ADD CONSTRAINT kartlar_misafir_erisim_kodu_key
      UNIQUE (misafir_erisim_kodu);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kartlar_misafir_telefon
  ON public.kartlar (misafir_alici_telefon)
  WHERE misafir_alici_telefon IS NOT NULL;

-- Telefon numarasını son 10 hane (5XXXXXXXXX) formatına normalize eder
CREATE OR REPLACE FUNCTION public.telefon_son10_normalize(p_telefon text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $function$
DECLARE
  v_rakamlar text;
BEGIN
  v_rakamlar := regexp_replace(COALESCE(p_telefon, ''), '\D', '', 'g');
  IF length(v_rakamlar) < 10 THEN
    RETURN NULL;
  END IF;
  RETURN right(v_rakamlar, 10);
END;
$function$;

-- Eski 29 parametreli imzayı temizle (overload çakışmasını önlemek için)
DROP FUNCTION IF EXISTS public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean, jsonb,
  integer, timestamptz, uuid, boolean, text, boolean, timestamptz, text, text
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
  p_sonraki_tetik_zamani timestamptz DEFAULT NULL::timestamptz,
  p_istemci_islem_id uuid DEFAULT NULL::uuid,
  p_gorsel_zorunlu boolean DEFAULT false,
  p_kapanis_modu text DEFAULT 'herkes_ayri'::text,
  p_duyuru_modu boolean DEFAULT false,
  p_sonraki_takip_tarihi timestamptz DEFAULT NULL::timestamptz,
  p_sonraki_takip_notu text DEFAULT NULL::text,
  p_varlik_etiketi text DEFAULT NULL::text,
  p_misafir_alici_adi text DEFAULT NULL::text,
  p_misafir_alici_telefon text DEFAULT NULL::text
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
  v_takip_durumu text := CASE WHEN p_sonraki_takip_tarihi IS NOT NULL THEN 'planlandi' ELSE 'yok' END;
  v_varlik text := NULLIF(btrim(COALESCE(p_varlik_etiketi, '')), '');
  v_takip_notu text := NULLIF(btrim(COALESCE(p_sonraki_takip_notu, '')), '');
  v_misafir_adi text := NULLIF(btrim(COALESCE(p_misafir_alici_adi, '')), '');
  v_misafir_tel_raw text := NULLIF(btrim(COALESCE(p_misafir_alici_telefon, '')), '');
  v_misafir_tel_norm text := public.telefon_son10_normalize(p_misafir_alici_telefon);
  v_misafir_mi boolean := false;
  v_misafir_kod text := NULL;
  v_misafir_durum text := 'yok';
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

  v_misafir_mi := (v_misafir_adi IS NOT NULL OR v_misafir_tel_raw IS NOT NULL);
  IF v_misafir_mi THEN
    v_misafir_kod := encode(extensions.gen_random_bytes(16), 'hex');
    v_misafir_durum := 'gonderildi';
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
    WHEN v_duyuru_modu OR v_misafir_mi THEN false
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
    NOT v_misafir_mi
    AND p_dis_baglanti_id IS NULL
    AND (p_hedef_kullanici_id IS NULL OR p_hedef_kullanici_id = v_uid)
    AND NOT v_coklu_katilimci_mi;

  IF v_kendine_mi AND v_kapanis IN ('ikili_mutabakat', 'pasif_onay') THEN
    v_kapanis := 'tekil';
  END IF;

  v_baskasina_mi :=
    v_misafir_mi
    OR p_dis_baglanti_id IS NOT NULL
    OR (p_hedef_kullanici_id IS NOT NULL AND p_hedef_kullanici_id <> v_uid)
    OR v_coklu_katilimci_mi;

  v_kalip := CASE
    WHEN v_duyuru_modu THEN 'bilgi_duyuru'
    WHEN v_mali_kritik OR v_arketip = 'transfer_deger' THEN 'tahsilat_odeme'
    WHEN v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi', 'pasif_onay') THEN 'onay_mutabakat'
    WHEN v_kapanis = 'havuz_secim' THEN 'karar_katilim'
    ELSE 'gorev_havuz'
  END;

  IF v_misafir_mi THEN
    v_durum := 'iletilen';
  ELSIF v_duyuru_modu THEN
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
    duyuru_modu,
    sonraki_takip_tarihi,
    sonraki_takip_notu,
    sonraki_takip_durumu,
    varlik_etiketi,
    misafir_alici_adi,
    misafir_alici_telefon,
    misafir_erisim_kodu,
    misafir_durum
  )
  VALUES (
    p_panel_id,
    v_uid,
    CASE
      WHEN v_misafir_mi THEN NULL
      ELSE COALESCE(
        p_hedef_kullanici_id,
        CASE
          WHEN p_dis_baglanti_id IS NULL AND NOT v_coklu_katilimci_mi THEN v_uid
          ELSE NULL
        END
      )
    END,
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
    v_duyuru_modu,
    p_sonraki_takip_tarihi,
    v_takip_notu,
    v_takip_durumu,
    v_varlik,
    v_misafir_adi,
    COALESCE(v_misafir_tel_norm, v_misafir_tel_raw),
    v_misafir_kod,
    v_misafir_durum
  )
  RETURNING id INTO v_kart_id;

  IF NOT v_misafir_mi THEN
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
      CASE
        WHEN v_misafir_mi THEN 'Misafir web kartı oluşturuldu: ' || btrim(p_baslik)
        ELSE 'Kart oluşturuldu: ' || btrim(p_baslik)
      END,
      (NOT v_misafir_mi) AND (NOT v_duyuru_modu) AND v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi'),
      CASE
        WHEN (NOT v_misafir_mi) AND (NOT v_duyuru_modu) AND v_kapanis IN ('ikili_mutabakat', 'kademeli_onay', 'cogunluk_onayi') THEN 'bekliyor'
        ELSE 'gerekmiyor'
      END
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN v_kart_id;
END;
$function$;

-- Oturum açmış kullanıcının telefon numarasıyla geçmiş misafir kartlarını eşleştirir
CREATE OR REPLACE FUNCTION public.misafir_gecmis_kartlarimi_eslestir()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_uid uuid;
  v_telefon text;
  v_tel_norm text;
  v_eslesen_idler uuid[] := ARRAY[]::uuid[];
  v_kart_id uuid;
BEGIN
  IF v_auth_uid IS NULL THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  SELECT k.id, k.telefon_e164
  INTO v_uid, v_telefon
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_auth_uid
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  IF NULLIF(btrim(COALESCE(v_telefon, '')), '') IS NULL THEN
    SELECT u.phone
    INTO v_telefon
    FROM auth.users u
    WHERE u.id = v_auth_uid
    LIMIT 1;
  END IF;

  v_tel_norm := public.telefon_son10_normalize(v_telefon);
  IF v_tel_norm IS NULL THEN
    RETURN jsonb_build_object('eslesen_adet', 0, 'kart_idler', '[]'::jsonb);
  END IF;

  FOR v_kart_id IN
    UPDATE public.kartlar k
    SET hedef_kullanici_id = v_uid,
        guncellenme_tarihi = now()
    WHERE k.hedef_kullanici_id IS NULL
      AND k.gonderen_kullanici_id <> v_uid
      AND k.misafir_alici_telefon IS NOT NULL
      AND public.telefon_son10_normalize(k.misafir_alici_telefon) = v_tel_norm
    RETURNING k.id
  LOOP
    v_eslesen_idler := array_append(v_eslesen_idler, v_kart_id);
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
        'misafir_hesap_eslesti',
        'Geçmiş misafir web kartı telefon numarası ile kullanıcı hesabına bağlandı.',
        false,
        'gerekmiyor'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'eslesen_adet', COALESCE(array_length(v_eslesen_idler, 1), 0),
    'kart_idler', to_jsonb(v_eslesen_idler)
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.telefon_son10_normalize(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.misafir_gecmis_kartlarimi_eslestir() TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.kartlar, public.kayit_hareketleri, public.bildirim_gunlugu TO service_role;
GRANT SELECT ON public.kullanicilar, public.paneller, public.kart_alt_maddeleri, public.kart_ekleri, public.kullanici_push_tokenlari TO service_role;

NOTIFY pgrst, 'reload schema';
