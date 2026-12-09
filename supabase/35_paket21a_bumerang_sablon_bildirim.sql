-- Paket 21A: Bumerang Takip, Varlik/Plaka Karnesi, Kart Sablonlari ve Akilli Bildirim Gunlugu
-- Idempotent migration (IF NOT EXISTS, CREATE OR REPLACE)

-- 1. kartlar tablosuna Bumerang Takip, Varlik Etiketi ve Erteleme sutunlari
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS sonraki_takip_tarihi timestamptz,
  ADD COLUMN IF NOT EXISTS sonraki_takip_notu text,
  ADD COLUMN IF NOT EXISTS sonraki_takip_durumu text NOT NULL DEFAULT 'yok',
  ADD COLUMN IF NOT EXISTS varlik_etiketi text,
  ADD COLUMN IF NOT EXISTS erteleme_hatirlatma_tarihi timestamptz;

CREATE INDEX IF NOT EXISTS idx_kartlar_sonraki_takip
  ON public.kartlar (sonraki_takip_tarihi)
  WHERE sonraki_takip_durumu = 'planlandi' AND sonraki_takip_tarihi IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kartlar_varlik_etiketi
  ON public.kartlar (varlik_etiketi)
  WHERE varlik_etiketi IS NOT NULL;

-- 2. evrensel_kart_olustur RPC'sine opsiyonel Bumerang + Varlik parametreleri ekle (%100 geriye uyumlu)
DROP FUNCTION IF EXISTS public.evrensel_kart_olustur(
  uuid, text, uuid, text, text, boolean, text, jsonb, numeric, text,
  uuid, uuid, uuid, uuid, numeric, text, integer, boolean, boolean,
  jsonb, integer, timestamp with time zone, uuid, boolean, text, boolean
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
  p_duyuru_modu boolean DEFAULT false,
  p_sonraki_takip_tarihi timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_sonraki_takip_notu text DEFAULT NULL::text,
  p_varlik_etiketi text DEFAULT NULL::text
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
    duyuru_modu,
    sonraki_takip_tarihi,
    sonraki_takip_notu,
    sonraki_takip_durumu,
    varlik_etiketi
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
    v_duyuru_modu,
    p_sonraki_takip_tarihi,
    v_takip_notu,
    v_takip_durumu,
    v_varlik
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

-- 3. Bumerang Takip & Hatirlatma Erteleme RPC'leri
CREATE OR REPLACE FUNCTION public.kart_sonraki_takip_guncelle(
  p_kart_id uuid,
  p_tarih timestamptz DEFAULT NULL,
  p_not text DEFAULT NULL,
  p_durum text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_kart record;
  v_yeni_durum text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_kart FROM public.kartlar WHERE id = p_kart_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kart bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    v_kart.gonderen_kullanici_id = v_uid
    OR v_kart.hedef_kullanici_id = v_uid
    OR public.panel_uyesi_mi(v_kart.panel_id)
  ) THEN
    RAISE EXCEPTION 'Bu kartta takip güncelleme yetkiniz yok.' USING ERRCODE = '42501';
  END IF;

  v_yeni_durum := COALESCE(
    NULLIF(btrim(COALESCE(p_durum, '')), ''),
    CASE WHEN p_tarih IS NOT NULL THEN 'planlandi' ELSE 'yok' END
  );

  IF v_yeni_durum NOT IN ('yok', 'planlandi', 'hatirlatildi', 'yeni_kart_acildi') THEN
    RAISE EXCEPTION 'Geçersiz takip durumu: %', v_yeni_durum USING ERRCODE = '22023';
  END IF;

  UPDATE public.kartlar
  SET
    sonraki_takip_tarihi = p_tarih,
    sonraki_takip_notu = NULLIF(btrim(COALESCE(p_not, '')), ''),
    sonraki_takip_durumu = v_yeni_durum,
    guncellenme_tarihi = now()
  WHERE id = p_kart_id;

  RETURN jsonb_build_object(
    'ok', true,
    'kart_id', p_kart_id,
    'sonraki_takip_durumu', v_yeni_durum,
    'sonraki_takip_tarihi', p_tarih
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.kart_hatirlatma_ertele(
  p_kart_id uuid,
  p_hatirlatma_tarihi timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_kart record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_kart FROM public.kartlar WHERE id = p_kart_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kart bulunamadı.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    v_kart.gonderen_kullanici_id = v_uid
    OR v_kart.hedef_kullanici_id = v_uid
    OR public.panel_uyesi_mi(v_kart.panel_id)
  ) THEN
    RAISE EXCEPTION 'Bu kartta hatırlatma kurma yetkiniz yok.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.kartlar
  SET
    erteleme_hatirlatma_tarihi = p_hatirlatma_tarihi,
    guncellenme_tarihi = now()
  WHERE id = p_kart_id;

  RETURN jsonb_build_object(
    'ok', true,
    'kart_id', p_kart_id,
    'erteleme_hatirlatma_tarihi', p_hatirlatma_tarihi
  );
END;
$function$;

-- 4. kart_sablonlari tablosunu kullanici & panel sablonlari icin genislet + RLS + RPC
ALTER TABLE public.kart_sablonlari
  ADD COLUMN IF NOT EXISTS olusturan_id uuid REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS alt_tur text,
  ADD COLUMN IF NOT EXISTS varsayilan_baslik text,
  ADD COLUMN IF NOT EXISTS varsayilan_not text,
  ADD COLUMN IF NOT EXISTS varsayilan_adimlar jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS varsayilan_ozel_alanlar jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS gorsel_zorunlu boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS varsayilan_takip_gun integer;

DROP POLICY IF EXISTS kart_sablonlari_okuma ON public.kart_sablonlari;
DROP POLICY IF EXISTS kart_sablonlari_yazma ON public.kart_sablonlari;
DROP POLICY IF EXISTS kart_sablonlari_ekleme ON public.kart_sablonlari;
DROP POLICY IF EXISTS kart_sablonlari_silme ON public.kart_sablonlari;

CREATE POLICY kart_sablonlari_okuma ON public.kart_sablonlari
  FOR SELECT
  USING (
    (panel_id IS NULL AND olusturan_id IS NULL)
    OR olusturan_id = public.aktif_kullanici_id()
    OR (panel_id IS NOT NULL AND public.panel_uyesi_mi(panel_id))
  );

CREATE POLICY kart_sablonlari_ekleme ON public.kart_sablonlari
  FOR INSERT
  WITH CHECK (
    olusturan_id = public.aktif_kullanici_id()
    AND (
      (kapsam = 'bireysel' AND panel_id IS NULL)
      OR (kapsam = 'kurumsal' AND panel_id IS NOT NULL AND public.panel_uyesi_mi(panel_id))
    )
  );

CREATE POLICY kart_sablonlari_silme ON public.kart_sablonlari
  FOR DELETE
  USING (
    olusturan_id = public.aktif_kullanici_id()
    OR (
      panel_id IS NOT NULL
      AND olusturan_id IS NOT NULL
      AND public.panel_uyesi_mi(panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[])
    )
  );

CREATE OR REPLACE FUNCTION public.kart_sablonlarimi_getir(
  p_kapsam text DEFAULT 'bireysel',
  p_panel_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_sonuc jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', ks.id,
        'olusturan_id', ks.olusturan_id,
        'panel_id', ks.panel_id,
        'kapsam', ks.kapsam,
        'ad', ks.ad,
        'arketip', ks.arketip::text,
        'alt_tur', ks.alt_tur,
        'varsayilan_baslik', ks.varsayilan_baslik,
        'varsayilan_not', ks.varsayilan_not,
        'varsayilan_adimlar', COALESCE(ks.varsayilan_adimlar, '[]'::jsonb),
        'varsayilan_ozel_alanlar', COALESCE(ks.varsayilan_ozel_alanlar, '{}'::jsonb),
        'gorsel_zorunlu', COALESCE(ks.gorsel_zorunlu, false),
        'varsayilan_takip_gun', ks.varsayilan_takip_gun,
        'olusturulma_tarihi', ks.olusturulma_tarihi
      )
      ORDER BY ks.olusturulma_tarihi DESC
    ),
    '[]'::jsonb
  )
  INTO v_sonuc
  FROM public.kart_sablonlari ks
  WHERE ks.aktif = true
    AND ks.olusturan_id IS NOT NULL
    AND ks.kapsam = COALESCE(NULLIF(btrim(p_kapsam), ''), 'bireysel')
    AND (
      (ks.kapsam = 'bireysel' AND ks.olusturan_id = v_uid AND ks.panel_id IS NULL)
      OR (
        ks.kapsam = 'kurumsal'
        AND ks.panel_id IS NOT NULL
        AND (p_panel_id IS NULL OR ks.panel_id = p_panel_id)
        AND public.panel_uyesi_mi(ks.panel_id)
      )
    );

  RETURN v_sonuc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.kart_sablonu_kaydet(
  p_kapsam text,
  p_panel_id uuid DEFAULT NULL,
  p_ad text DEFAULT NULL,
  p_arketip text DEFAULT 'surec_gorev',
  p_alt_tur text DEFAULT NULL,
  p_varsayilan_baslik text DEFAULT NULL,
  p_varsayilan_not text DEFAULT NULL,
  p_varsayilan_adimlar jsonb DEFAULT '[]'::jsonb,
  p_varsayilan_ozel_alanlar jsonb DEFAULT '{}'::jsonb,
  p_gorsel_zorunlu boolean DEFAULT false,
  p_varsayilan_takip_gun integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_kapsam text := CASE WHEN p_kapsam = 'kurumsal' THEN 'kurumsal' ELSE 'bireysel' END;
  v_ad text := NULLIF(btrim(COALESCE(p_ad, '')), '');
  v_rec public.kart_sablonlari;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.' USING ERRCODE = '42501';
  END IF;

  IF v_ad IS NULL THEN
    RAISE EXCEPTION 'Şablon adı boş bırakılamaz.' USING ERRCODE = '22023';
  END IF;

  IF v_kapsam = 'kurumsal' THEN
    IF p_panel_id IS NULL OR NOT public.panel_uyesi_mi(p_panel_id) THEN
      RAISE EXCEPTION 'Kurumsal şablon için geçerli bir panel üyeliği gereklidir.' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.kart_sablonlari (
    olusturan_id,
    panel_id,
    kapsam,
    ad,
    arketip,
    varsayilan_kapanis,
    mali_kritik,
    alan_semasi,
    alt_tur,
    varsayilan_baslik,
    varsayilan_not,
    varsayilan_adimlar,
    varsayilan_ozel_alanlar,
    gorsel_zorunlu,
    varsayilan_takip_gun
  )
  VALUES (
    v_uid,
    CASE WHEN v_kapsam = 'kurumsal' THEN p_panel_id ELSE NULL END,
    v_kapsam,
    v_ad,
    COALESCE(NULLIF(btrim(p_arketip), ''), 'surec_gorev')::public.arketip_tipi,
    'tekil'::public.kapanis_kurali,
    (p_arketip = 'transfer_deger'),
    '[]'::jsonb,
    NULLIF(btrim(COALESCE(p_alt_tur, '')), ''),
    NULLIF(btrim(COALESCE(p_varsayilan_baslik, '')), ''),
    NULLIF(btrim(COALESCE(p_varsayilan_not, '')), ''),
    COALESCE(p_varsayilan_adimlar, '[]'::jsonb),
    COALESCE(p_varsayilan_ozel_alanlar, '{}'::jsonb),
    COALESCE(p_gorsel_zorunlu, false),
    p_varsayilan_takip_gun
  )
  RETURNING * INTO v_rec;

  RETURN jsonb_build_object(
    'id', v_rec.id,
    'olusturan_id', v_rec.olusturan_id,
    'panel_id', v_rec.panel_id,
    'kapsam', v_rec.kapsam,
    'ad', v_rec.ad,
    'arketip', v_rec.arketip::text,
    'alt_tur', v_rec.alt_tur,
    'varsayilan_baslik', v_rec.varsayilan_baslik,
    'varsayilan_not', v_rec.varsayilan_not,
    'varsayilan_adimlar', COALESCE(v_rec.varsayilan_adimlar, '[]'::jsonb),
    'varsayilan_ozel_alanlar', COALESCE(v_rec.varsayilan_ozel_alanlar, '{}'::jsonb),
    'gorsel_zorunlu', COALESCE(v_rec.gorsel_zorunlu, false),
    'varsayilan_takip_gun', v_rec.varsayilan_takip_gun,
    'olusturulma_tarihi', v_rec.olusturulma_tarihi
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.kart_sablonu_sil(
  p_sablon_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_silinen integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.kart_sablonlari ks
  WHERE ks.id = p_sablon_id
    AND ks.olusturan_id IS NOT NULL
    AND (
      ks.olusturan_id = v_uid
      OR (
        ks.panel_id IS NOT NULL
        AND public.panel_uyesi_mi(ks.panel_id, ARRAY['sahip', 'yedek_sahip']::public.panel_rolu[])
      )
    );

  GET DIAGNOSTICS v_silinen = ROW_COUNT;
  RETURN v_silinen > 0;
END;
$function$;

-- 5. Akilli Bildirim Motoru icin bildirim_gunlugu (tekillestirme + sabah brifing kuyrugu)
CREATE TABLE IF NOT EXISTS public.bildirim_gunlugu (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  kart_id uuid REFERENCES public.kartlar(id) ON DELETE CASCADE,
  asama text NOT NULL,
  durum text NOT NULL DEFAULT 'gonderildi',
  ozet_metni text,
  olusturulma_tarihi timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bildirim_gunlugu ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bildirim_gunlugu_kendi ON public.bildirim_gunlugu;
CREATE POLICY bildirim_gunlugu_kendi ON public.bildirim_gunlugu
  FOR SELECT
  USING (kullanici_id = public.aktif_kullanici_id());

CREATE INDEX IF NOT EXISTS idx_bildirim_gunlugu_kart_asama
  ON public.bildirim_gunlugu (kullanici_id, kart_id, asama, olusturulma_tarihi DESC);

CREATE INDEX IF NOT EXISTS idx_bildirim_gunlugu_brifing_bekleyen
  ON public.bildirim_gunlugu (kullanici_id, durum)
  WHERE durum = 'bekliyor_brifing';
