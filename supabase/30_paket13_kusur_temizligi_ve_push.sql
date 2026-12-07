-- 30_paket13_kusur_temizligi_ve_push.sql
-- Paket 13: Gizli SQL kusur onarımları, arşiv/etiket/katılım güvenlik sertleştirmesi,
-- finans_yonu güvenli yazımı ve okuma onarımı, yedek_sahip yetki eşitlemesi.
-- Tamamen idempotenttir.

-- ============================================================================
-- 1) public.panel_yasam_dongusu_islem — toplam_kayit & acik_kayit eklendi
-- ============================================================================
CREATE OR REPLACE FUNCTION public.panel_yasam_dongusu_islem(
  p_panel_id uuid,
  p_islem text,
  p_gerekce text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_panel public.paneller;
  v_rol text;
  v_islem text;
  v_kart_sayisi integer := 0;
  v_acik_kart_sayisi integer := 0;
  v_finans_sayisi integer := 0;
  v_kalici_silinebilir boolean := false;
  v_toplam_kayit integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  v_uid := public.aktif_kullanici_id();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  SELECT *
  INTO v_panel
  FROM public.paneller p
  WHERE p.id = p_panel_id
  LIMIT 1;

  IF v_panel.id IS NULL THEN
    RAISE EXCEPTION 'Panel bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  v_islem := lower(btrim(COALESCE(p_islem, '')));

  IF v_islem = 'durum_kontrol' THEN
    IF v_rol IS NULL AND NOT public.panel_uyesi_mi(p_panel_id) THEN
      RAISE EXCEPTION 'Bu panelin durumunu görüntüleme yetkiniz yok.';
    END IF;
  ELSE
    IF COALESCE(v_rol, '') NOT IN ('sahip', 'yedek_sahip') THEN
      RAISE EXCEPTION 'Bu işlem yalnızca panel sahibi veya yedek sahibi tarafından yapılabilir.';
    END IF;
  END IF;

  SELECT count(*)::integer
  INTO v_kart_sayisi
  FROM public.kartlar k
  WHERE k.panel_id = p_panel_id;

  SELECT count(*)::integer
  INTO v_acik_kart_sayisi
  FROM public.kartlar k
  WHERE k.panel_id = p_panel_id
    AND k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi');

  SELECT count(*)::integer
  INTO v_finans_sayisi
  FROM public.finans_hareketleri fh
  WHERE fh.panel_id = p_panel_id;

  v_toplam_kayit := v_kart_sayisi + v_finans_sayisi;
  v_kalici_silinebilir := (v_kart_sayisi = 0 AND v_finans_sayisi = 0);

  IF v_islem = 'durum_kontrol' THEN
    RETURN jsonb_build_object(
      'panel_id', p_panel_id,
      'sonuc_tipi', 'durum_kontrol',
      'durum', CASE WHEN COALESCE(v_panel.aktif_mi, true) THEN 'aktif' ELSE 'arsivlendi' END,
      'kalici_silinebilir_mi', v_kalici_silinebilir,
      'kart_sayisi', v_kart_sayisi,
      'finans_hareket_sayisi', v_finans_sayisi,
      'acik_kart_sayisi', v_acik_kart_sayisi,
      'toplam_kayit', v_toplam_kayit,
      'acik_kayit', v_acik_kart_sayisi,
      'mesaj', CASE
        WHEN v_kalici_silinebilir THEN 'Panelde kayıt bulunmuyor; kalıcı olarak silinebilir.'
        ELSE 'Panelde kayıt bulunduğu için kalıcı silme yerine arşivleme yapılabilir.'
      END
    );
  ELSIF v_islem = 'arsivle' THEN
    UPDATE public.paneller
    SET
      aktif_mi = false,
      kapatildi_tarih = now()
    WHERE id = p_panel_id;

    RETURN jsonb_build_object(
      'panel_id', p_panel_id,
      'sonuc_tipi', 'arsivlendi',
      'durum', 'arsivlendi',
      'kalici_silinebilir_mi', v_kalici_silinebilir,
      'toplam_kayit', v_toplam_kayit,
      'acik_kayit', v_acik_kart_sayisi,
      'mesaj', 'Panel arşivlendi.'
    );
  ELSIF v_islem = 'geri_ac' THEN
    UPDATE public.paneller
    SET
      aktif_mi = true,
      kapatildi_tarih = NULL
    WHERE id = p_panel_id;

    RETURN jsonb_build_object(
      'panel_id', p_panel_id,
      'sonuc_tipi', 'geri_acildi',
      'durum', 'geri_acildi',
      'kalici_silinebilir_mi', v_kalici_silinebilir,
      'toplam_kayit', v_toplam_kayit,
      'acik_kayit', v_acik_kart_sayisi,
      'mesaj', 'Panel yeniden aktif edildi.'
    );
  ELSIF v_islem = 'sil' THEN
    IF NOT v_kalici_silinebilir THEN
      RAISE EXCEPTION 'Kayıt veya finans hareketi bulunan panel kalıcı olarak silinemez. Bunun yerine arşivleyebilirsiniz.';
    END IF;

    DELETE FROM public.panel_davet_talepleri WHERE panel_id = p_panel_id;
    DELETE FROM public.panel_davetleri WHERE panel_id = p_panel_id;
    DELETE FROM public.panel_kopruleri WHERE kaynak_panel_id = p_panel_id OR hedef_panel_id = p_panel_id;
    DELETE FROM public.panel_uyelikleri WHERE panel_id = p_panel_id;
    DELETE FROM public.paneller WHERE id = p_panel_id;

    RETURN jsonb_build_object(
      'panel_id', p_panel_id,
      'sonuc_tipi', 'silindi',
      'durum', 'silindi',
      'kalici_silinebilir_mi', true,
      'toplam_kayit', 0,
      'acik_kayit', 0,
      'mesaj', 'Panel kalıcı olarak silindi.'
    );
  ELSE
    RAISE EXCEPTION 'Geçersiz yaşam döngüsü işlemi: %', p_islem;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.panel_yasam_dongusu_islem(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_yasam_dongusu_islem(uuid, text, text) TO authenticated;

-- ============================================================================
-- 2) public.arsiv_panellerimi_getir — panel_kodu + yalnızca sahip/yedek_sahip
-- ============================================================================
DROP FUNCTION IF EXISTS public.arsiv_panellerimi_getir();

CREATE OR REPLACE FUNCTION public.arsiv_panellerimi_getir()
RETURNS TABLE (
  id uuid,
  panel_kodu text,
  ad text,
  tip text,
  bag_tipi text,
  arsivlenme_tarihi timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.panel_kodu::text AS panel_kodu,
    p.ad::text AS ad,
    p.tip::text AS tip,
    p.bag_tipi::text AS bag_tipi,
    p.kapatildi_tarih AS arsivlenme_tarihi
  FROM public.panel_uyelikleri pu
  INNER JOIN public.paneller p ON p.id = pu.panel_id
  WHERE pu.kullanici_id = public.aktif_kullanici_id()
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
    AND pu.rol IN ('sahip'::public.panel_rolu, 'yedek_sahip'::public.panel_rolu)
    AND COALESCE(p.aktif_mi, TRUE) = FALSE
  ORDER BY p.kapatildi_tarih DESC NULLS LAST, p.olusturulma_tarihi DESC;
$$;

REVOKE ALL ON FUNCTION public.arsiv_panellerimi_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arsiv_panellerimi_getir() TO authenticated;

-- ============================================================================
-- 3) public.gorulebilir_panel_etiketleri & public.ortak_panel_kisilerini_getir
--    (Yıldız Panel koruması + mali_musavir_denetci desteği)
-- ============================================================================
DROP FUNCTION IF EXISTS public.gorulebilir_panel_etiketleri();

CREATE OR REPLACE FUNCTION public.gorulebilir_panel_etiketleri()
RETURNS TABLE (
  panel_id uuid,
  kullanici_id uuid,
  sapka_etiketi text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  v_uid := public.aktif_kullanici_id();
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pu_hedef.panel_id,
    pu_hedef.kullanici_id,
    pu_hedef.sapka_etiketi::text AS sapka_etiketi
  FROM public.panel_uyelikleri pu_ben
  INNER JOIN public.paneller p ON p.id = pu_ben.panel_id
  INNER JOIN public.panel_uyelikleri pu_hedef ON pu_hedef.panel_id = pu_ben.panel_id
  WHERE pu_ben.kullanici_id = v_uid
    AND pu_ben.ayrilma_tarihi IS NULL
    AND COALESCE(pu_ben.engellendi_mi, false) = false
    AND COALESCE(p.aktif_mi, true) = true
    AND pu_hedef.ayrilma_tarihi IS NULL
    AND COALESCE(pu_hedef.engellendi_mi, false) = false
    AND (
      p.bag_tipi::text <> 'yildiz_panel'
      OR pu_ben.rol IN (
        'sahip'::public.panel_rolu,
        'yedek_sahip'::public.panel_rolu,
        'saha_gorevlisi'::public.panel_rolu,
        'mali_musavir_denetci'::public.panel_rolu
      )
      OR pu_ben.rol::text = 'yonetici'
      OR pu_hedef.kullanici_id = v_uid
      OR pu_hedef.rol IN ('sahip'::public.panel_rolu, 'yedek_sahip'::public.panel_rolu)
      OR pu_hedef.rol::text = 'yonetici'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.gorulebilir_panel_etiketleri() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gorulebilir_panel_etiketleri() TO authenticated;

DROP FUNCTION IF EXISTS public.ortak_panel_kisilerini_getir();

CREATE OR REPLACE FUNCTION public.ortak_panel_kisilerini_getir()
RETURNS TABLE (
  kullanici_id uuid,
  ad_soyad text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  v_uid := public.aktif_kullanici_id();
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT DISTINCT
    ku.id AS kullanici_id,
    COALESCE(ku.ad_soyad, 'Üye')::text AS ad_soyad
  FROM public.panel_uyelikleri pu_ben
  INNER JOIN public.paneller p ON p.id = pu_ben.panel_id
  INNER JOIN public.panel_uyelikleri pu_hedef ON pu_hedef.panel_id = pu_ben.panel_id
  INNER JOIN public.kullanicilar ku ON ku.id = pu_hedef.kullanici_id AND ku.aktif_mi = true
  WHERE pu_ben.kullanici_id = v_uid
    AND pu_ben.ayrilma_tarihi IS NULL
    AND COALESCE(pu_ben.engellendi_mi, false) = false
    AND COALESCE(p.aktif_mi, true) = true
    AND pu_hedef.ayrilma_tarihi IS NULL
    AND COALESCE(pu_hedef.engellendi_mi, false) = false
    AND (
      p.bag_tipi::text <> 'yildiz_panel'
      OR pu_ben.rol IN (
        'sahip'::public.panel_rolu,
        'yedek_sahip'::public.panel_rolu,
        'saha_gorevlisi'::public.panel_rolu,
        'mali_musavir_denetci'::public.panel_rolu
      )
      OR pu_ben.rol::text = 'yonetici'
      OR pu_hedef.kullanici_id = v_uid
      OR pu_hedef.rol IN ('sahip'::public.panel_rolu, 'yedek_sahip'::public.panel_rolu)
      OR pu_hedef.rol::text = 'yonetici'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.ortak_panel_kisilerini_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ortak_panel_kisilerini_getir() TO authenticated;

-- ============================================================================
-- 4) public.koda_gore_panele_katil — aktif panel, engel ve varsayılan şapka
-- ============================================================================
DROP FUNCTION IF EXISTS public.koda_gore_panele_katil(text, text);

CREATE OR REPLACE FUNCTION public.koda_gore_panele_katil(
  p_panel_kodu text,
  p_sapka_etiketi text DEFAULT NULL
)
RETURNS TABLE (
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
  v_panel public.paneller;
  v_mevcut public.panel_uyelikleri;
  v_temiz_etiket text;
  v_zorunlu boolean;
  v_son_etiket text;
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

  v_temiz_kod := upper(btrim(COALESCE(p_panel_kodu, '')));
  IF v_temiz_kod = '' THEN
    RAISE EXCEPTION 'Panel kodu boş olamaz.';
  END IF;

  SELECT *
  INTO v_panel
  FROM public.paneller p
  WHERE upper(btrim(p.panel_kodu)) = v_temiz_kod
    AND p.aktif_mi = true
    AND p.kapatildi_tarih IS NULL
  LIMIT 1;

  IF v_panel.id IS NULL THEN
    RAISE EXCEPTION 'Bu koda ait aktif bir panel bulunamadı.';
  END IF;

  SELECT *
  INTO v_mevcut
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel.id
    AND pu.kullanici_id = v_kullanici_id
  LIMIT 1;

  IF v_mevcut.id IS NOT NULL AND COALESCE(v_mevcut.engellendi_mi, false) = true THEN
    RAISE EXCEPTION 'Bu panelde erişiminiz kısıtlanmış.';
  END IF;

  IF v_mevcut.id IS NOT NULL AND v_mevcut.ayrilma_tarihi IS NULL THEN
    RETURN QUERY SELECT v_panel.id, v_panel.ad::text, true;
    RETURN;
  END IF;

  v_temiz_etiket := NULLIF(btrim(COALESCE(p_sapka_etiketi, '')), '');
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

  IF v_mevcut.id IS NOT NULL THEN
    UPDATE public.panel_uyelikleri
    SET
      rol = v_uye_rec.rol,
      sapka_etiketi = COALESCE(v_temiz_etiket, sapka_etiketi, v_son_etiket),
      ayrilma_tarihi = NULL,
      engellendi_mi = false
    WHERE id = v_mevcut.id;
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

  RETURN QUERY SELECT v_panel.id, v_panel.ad::text, false;
END;
$$;

REVOKE ALL ON FUNCTION public.koda_gore_panele_katil(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.koda_gore_panele_katil(text, text) TO authenticated;

-- ============================================================================
-- 5) public.evrensel_kart_olustur — 23 parametreli kanonik sürüm + finans_yonu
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
  v_finans_yonu text;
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

  v_finans_yonu := CASE
    WHEN NOT v_mali_kritik THEN 'gelir'
    WHEN COALESCE(p_ozel_alanlar->>'alt_tur', '') = 'odeme_gider' THEN 'gider'
    ELSE 'gelir'
  END;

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
-- 6) public.kurumsal_finans_ozeti_getir — finans_yonu NULL olan mali kart onarımı
-- ============================================================================
CREATE OR REPLACE FUNCTION public.kurumsal_finans_ozeti_getir(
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
  v_gun integer := GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_baslangic date := CURRENT_DATE - GREATEST(COALESCE(p_donem_gun, 30), 1);
  v_aktif_panel_sayisi integer := 0;
  v_donem_gelir numeric := 0;
  v_donem_gider numeric := 0;
  v_net_nakit numeric := 0;
  v_hareket_sayisi integer := 0;
  v_bekleyen_tahsilat numeric := 0;
  v_bekleyen_odeme numeric := 0;
  v_vadesi_gecen_tutar numeric := 0;
  v_vadesi_gecen_adet integer := 0;
  v_vadesiz_acik_alacak numeric := 0;
  v_planli_alacak_30 numeric := 0;
  v_planli_odeme_30 numeric := 0;
  v_planli_alacak_60 numeric := 0;
  v_planli_odeme_60 numeric := 0;
  v_planli_alacak_90 numeric := 0;
  v_planli_odeme_90 numeric := 0;
  v_gunluk_trend numeric := 0;
  v_veri_guveni text := 'dusuk';
  v_panel_kirilimi jsonb := '[]'::jsonb;
  v_son_hareketler jsonb := '[]'::jsonb;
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
    SELECT p.id, p.ad
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND p.kapatildi_tarih IS NULL
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND p.tip::text <> 'kisisel'
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  )
  SELECT count(*)::integer INTO v_aktif_panel_sayisi FROM yetkili_paneller;

  -- Bölüm A: Dönem içi nakit akışı (finans_hareketleri)
  WITH yetkili_paneller AS (
    SELECT p.id, p.ad
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND p.kapatildi_tarih IS NULL
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND p.tip::text <> 'kisisel'
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  ham_hareketler AS (
    SELECT
      fh.id,
      fh.panel_id,
      yp.ad AS panel_adi,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN yetkili_paneller yp ON yp.id = fh.panel_id
  ),
  norm_hareketler AS (
    SELECT
      h.id,
      h.panel_id,
      h.panel_adi,
      NULLIF(h.j->>'kart_id', '')::uuid AS kart_id,
      COALESCE(NULLIF(h.j->>'yon', ''), 'gelir') AS yon,
      COALESCE(NULLIF(h.j->>'kategori', ''), 'Diğer') AS kategori,
      COALESCE((h.j->>'tutar')::numeric, 0) AS tutar,
      COALESCE(NULLIF(h.j->>'para_birimi', ''), 'TRY') AS para_birimi,
      COALESCE(NULLIF(h.j->>'odeme_kanali', ''), 'havale_eft') AS odeme_kanali,
      COALESCE(NULLIF(left(h.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE) AS islem_tarihi,
      NULLIF(h.j->>'aciklama', '') AS aciklama,
      COALESCE((h.j->>'iptal_edildi')::boolean, false) AS iptal_edildi,
      h.j->>'olusturulma_tarihi' AS olusturulma_tarihi
    FROM ham_hareketler h
  )
  SELECT
    COALESCE(SUM(CASE WHEN NOT iptal_edildi AND islem_tarihi >= v_baslangic AND yon = 'gelir' THEN tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN NOT iptal_edildi AND islem_tarihi >= v_baslangic AND yon = 'gider' THEN tutar ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE NOT iptal_edildi AND islem_tarihi >= v_baslangic), 0)::integer
  INTO v_donem_gelir, v_donem_gider, v_hareket_sayisi
  FROM norm_hareketler;

  v_net_nakit := v_donem_gelir - v_donem_gider;
  v_gunluk_trend := ROUND(v_net_nakit / v_gun, 2);
  v_veri_guveni := CASE
    WHEN v_hareket_sayisi >= 10 THEN 'yuksek'
    WHEN v_hareket_sayisi >= 3 THEN 'orta'
    ELSE 'dusuk'
  END;

  -- Bölüm B: Açık mali kartlar (finans_yonu NULL olan eski mali kartlar güvenli eşlenir)
  WITH yetkili_paneller AS (
    SELECT p.id
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND p.kapatildi_tarih IS NULL
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND p.tip::text <> 'kisisel'
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  acik_mali_kartlar AS (
    SELECT
      k.panel_id,
      COALESCE(
        k.finans_yonu::text,
        CASE
          WHEN COALESCE(k.mali_kritik, false) OR k.kalip::text = 'tahsilat_odeme' THEN 'gelir'
          ELSE NULL
        END
      ) AS etkin_yon,
      GREATEST(COALESCE(k.tutar, 0) - COALESCE(k.odenen_tutar, 0), 0) AS kalan_tutar,
      k.vade_tarihi
    FROM public.kartlar k
    INNER JOIN yetkili_paneller yp ON yp.id = k.panel_id
    WHERE k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
      AND COALESCE(k.tutar, 0) > 0
      AND (
        COALESCE(k.mali_kritik, false) = true
        OR k.kalip::text = 'tahsilat_odeme'
        OR k.finans_yonu IS NOT NULL
      )
  )
  SELECT
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN kalan_tutar > 0 AND vade_tarihi IS NOT NULL AND vade_tarihi < CURRENT_DATE THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE kalan_tutar > 0 AND vade_tarihi IS NOT NULL AND vade_tarihi < CURRENT_DATE), 0)::integer,
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NULL THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 30 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 30 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 60 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 60 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gelir' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 90 THEN kalan_tutar ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN etkin_yon = 'gider' AND vade_tarihi IS NOT NULL AND vade_tarihi <= CURRENT_DATE + 90 THEN kalan_tutar ELSE 0 END), 0)
  INTO
    v_bekleyen_tahsilat,
    v_bekleyen_odeme,
    v_vadesi_gecen_tutar,
    v_vadesi_gecen_adet,
    v_vadesiz_acik_alacak,
    v_planli_alacak_30,
    v_planli_odeme_30,
    v_planli_alacak_60,
    v_planli_odeme_60,
    v_planli_alacak_90,
    v_planli_odeme_90
  FROM acik_mali_kartlar
  WHERE etkin_yon IN ('gelir', 'gider');

  -- Bölüm C: Panel kırılımı
  WITH yetkili_paneller AS (
    SELECT p.id, p.ad
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND p.kapatildi_tarih IS NULL
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND p.tip::text <> 'kisisel'
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  panel_nakit AS (
    SELECT
      fh.panel_id,
      COALESCE(SUM(
        CASE
          WHEN NOT COALESCE((to_jsonb(fh)->>'iptal_edildi')::boolean, false)
            AND COALESCE(NULLIF(left(to_jsonb(fh)->>'islem_tarihi', 10), '')::date, CURRENT_DATE) >= v_baslangic
          THEN
            CASE WHEN COALESCE(NULLIF(to_jsonb(fh)->>'yon', ''), 'gelir') = 'gelir'
              THEN COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0)
              ELSE -COALESCE((to_jsonb(fh)->>'tutar')::numeric, 0)
            END
          ELSE 0
        END
      ), 0) AS net_nakit
    FROM public.finans_hareketleri fh
    INNER JOIN yetkili_paneller yp ON yp.id = fh.panel_id
    GROUP BY fh.panel_id
  ),
  panel_alacak AS (
    SELECT
      k.panel_id,
      COALESCE(SUM(
        CASE
          WHEN COALESCE(
            k.finans_yonu::text,
            CASE
              WHEN COALESCE(k.mali_kritik, false) OR k.kalip::text = 'tahsilat_odeme' THEN 'gelir'
              ELSE NULL
            END
          ) = 'gelir'
          THEN GREATEST(COALESCE(k.tutar, 0) - COALESCE(k.odenen_tutar, 0), 0)
          ELSE 0
        END
      ), 0) AS bekleyen_tahsilat
    FROM public.kartlar k
    INNER JOIN yetkili_paneller yp ON yp.id = k.panel_id
    WHERE k.durum::text NOT IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
      AND COALESCE(k.tutar, 0) > 0
      AND (
        COALESCE(k.mali_kritik, false) = true
        OR k.kalip::text = 'tahsilat_odeme'
        OR k.finans_yonu IS NOT NULL
      )
    GROUP BY k.panel_id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'panel_id', yp.id,
        'panel_adi', yp.ad,
        'net_nakit', COALESCE(pn.net_nakit, 0),
        'bekleyen_tahsilat', COALESCE(pa.bekleyen_tahsilat, 0)
      )
      ORDER BY yp.ad ASC
    ),
    '[]'::jsonb
  )
  INTO v_panel_kirilimi
  FROM yetkili_paneller yp
  LEFT JOIN panel_nakit pn ON pn.panel_id = yp.id
  LEFT JOIN panel_alacak pa ON pa.panel_id = yp.id;

  -- Bölüm D: Son hareketler (50 adet)
  WITH yetkili_paneller AS (
    SELECT p.id, p.ad
    FROM public.paneller p
    INNER JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
      AND COALESCE(p.aktif_mi, true) = true
      AND p.kapatildi_tarih IS NULL
      AND COALESCE(p.finans_katmani_aktif, true) = true
      AND p.tip::text <> 'kisisel'
      AND (p_panel_id IS NULL OR p.id = p_panel_id)
  ),
  ham AS (
    SELECT
      fh.id,
      fh.panel_id,
      yp.ad AS panel_adi,
      to_jsonb(fh) AS j
    FROM public.finans_hareketleri fh
    INNER JOIN yetkili_paneller yp ON yp.id = fh.panel_id
  ),
  norm AS (
    SELECT
      h.id,
      h.panel_id,
      h.panel_adi,
      NULLIF(h.j->>'kart_id', '')::uuid AS kart_id,
      COALESCE(NULLIF(h.j->>'yon', ''), 'gelir') AS yon,
      COALESCE(NULLIF(h.j->>'kategori', ''), 'Diğer') AS kategori,
      COALESCE((h.j->>'tutar')::numeric, 0) AS tutar,
      COALESCE(NULLIF(h.j->>'para_birimi', ''), 'TRY') AS para_birimi,
      COALESCE(NULLIF(h.j->>'odeme_kanali', ''), 'havale_eft') AS odeme_kanali,
      COALESCE(NULLIF(left(h.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE) AS islem_tarihi,
      NULLIF(h.j->>'aciklama', '') AS aciklama,
      COALESCE((h.j->>'iptal_edildi')::boolean, false) AS iptal_edildi
    FROM ham h
    ORDER BY
      COALESCE(NULLIF(left(h.j->>'islem_tarihi', 10), '')::date, CURRENT_DATE) DESC,
      h.id DESC
    LIMIT 50
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', n.id,
        'panel_id', n.panel_id,
        'panel_adi', n.panel_adi,
        'kart_id', n.kart_id,
        'yon', n.yon,
        'kategori', n.kategori,
        'tutar', n.tutar,
        'para_birimi', n.para_birimi,
        'odeme_kanali', n.odeme_kanali,
        'islem_tarihi', n.islem_tarihi,
        'aciklama', n.aciklama,
        'iptal_edildi', n.iptal_edildi
      )
      ORDER BY n.islem_tarihi DESC, n.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_son_hareketler
  FROM norm n;

  RETURN jsonb_build_object(
    'aktif_finans_panel_sayisi', v_aktif_panel_sayisi,
    'donem_gun', v_gun,
    'donem_gelir', v_donem_gelir,
    'donem_gider', v_donem_gider,
    'net_nakit', v_net_nakit,
    'bekleyen_tahsilat', v_bekleyen_tahsilat,
    'bekleyen_odeme', v_bekleyen_odeme,
    'vadesi_gecen_tutar', v_vadesi_gecen_tutar,
    'vadesi_gecen_adet', v_vadesi_gecen_adet,
    'vadesiz_acik_alacak', v_vadesiz_acik_alacak,
    'ongoru', jsonb_build_object(
      'veri_guveni', v_veri_guveni,
      'gunluk_trend_hizi', v_gunluk_trend,
      'gun_30', jsonb_build_object(
        'planli_alacak', v_planli_alacak_30,
        'planli_odeme', v_planli_odeme_30,
        'tahmini_net', (v_planli_alacak_30 - v_planli_odeme_30) + ROUND(v_gunluk_trend * 30, 2)
      ),
      'gun_60', jsonb_build_object(
        'planli_alacak', v_planli_alacak_60,
        'planli_odeme', v_planli_odeme_60,
        'tahmini_net', (v_planli_alacak_60 - v_planli_odeme_60) + ROUND(v_gunluk_trend * 60, 2)
      ),
      'gun_90', jsonb_build_object(
        'planli_alacak', v_planli_alacak_90,
        'planli_odeme', v_planli_odeme_90,
        'tahmini_net', (v_planli_alacak_90 - v_planli_odeme_90) + ROUND(v_gunluk_trend * 90, 2)
      )
    ),
    'panel_kirilimi', v_panel_kirilimi,
    'son_hareketler', v_son_hareketler
  );
END;
$$;

REVOKE ALL ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kurumsal_finans_ozeti_getir(uuid, integer) TO authenticated;

-- ============================================================================
-- 7) yedek_sahip Yetki Eşitlemesi (SQL 09 & SQL 17)
-- ============================================================================
DROP POLICY IF EXISTS "kart_ekleri_yetkili_ekleme" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_ekleme"
  ON public.kart_ekleri
  FOR INSERT
  TO authenticated
  WITH CHECK (
    kvkk_onayli = true
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = public.kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ku.id = public.kart_ekleri.yukleyen_id
        AND ka.panel_id = public.kart_ekleri.panel_id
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
              AND COALESCE(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_yetkili_silme" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_silme"
  ON public.kart_ekleri
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          public.kart_ekleri.yukleyen_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = public.kart_ekleri.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND COALESCE(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_storage_sil" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_sil"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND (
      owner = auth.uid()
      OR (
        split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
        AND EXISTS (
          SELECT 1
          FROM public.kullanicilar ku
          INNER JOIN public.panel_uyelikleri pu ON pu.kullanici_id = ku.id
          WHERE ku.auth_user_id = auth.uid()
            AND ku.aktif_mi = true
            AND pu.panel_id = split_part(name, '/', 1)::uuid
            AND pu.ayrilma_tarihi IS NULL
            AND COALESCE(pu.engellendi_mi, false) = false
            AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
        )
      )
    )
  );

CREATE OR REPLACE FUNCTION public.kart_eki_sil(
  p_ek_id uuid
)
RETURNS TABLE(
  id uuid,
  dosya_yolu text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_yukleyen_id uuid;
  v_dosya_yolu text;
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

  SELECT ke.panel_id, ke.yukleyen_id, ke.dosya_yolu
  INTO v_panel_id, v_yukleyen_id, v_dosya_yolu
  FROM public.kart_ekleri ke
  WHERE ke.id = p_ek_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'Silinecek ek kaydı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_yukleyen_id IS DISTINCT FROM v_kullanici_id
     AND COALESCE(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu eki yalnızca yükleyen kişi veya panel yöneticisi kalıcı olarak silebilir.';
  END IF;

  DELETE FROM public.kart_ekleri
  WHERE public.kart_ekleri.id = p_ek_id;

  RETURN QUERY
  SELECT p_ek_id, CAST(v_dosya_yolu AS text);
END;
$$;

REVOKE ALL ON FUNCTION public.kart_eki_sil(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_eki_sil(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.kart_alt_maddeleri_ekle(uuid, text[]);
CREATE OR REPLACE FUNCTION public.kart_alt_maddeleri_ekle(
  p_kart_id uuid,
  p_maddeler text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_mevcut_maks integer := 0;
  v_madde text;
  v_temiz text;
BEGIN
  SELECT id INTO v_kullanici_id
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid()
    AND aktif_mi = true
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.kartlar k
    LEFT JOIN public.panel_uyelikleri pu
      ON pu.panel_id = k.panel_id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
      AND COALESCE(pu.engellendi_mi, false) = false
    WHERE k.id = p_kart_id
      AND (
        k.gonderen_kullanici_id = v_kullanici_id
        OR pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
      )
  ) THEN
    RAISE EXCEPTION 'Bu karta alt madde ekleme yetkiniz yok.';
  END IF;

  SELECT COALESCE(MAX(sira_no), 0)
  INTO v_mevcut_maks
  FROM public.kart_alt_maddeleri
  WHERE kart_id = p_kart_id;

  IF p_maddeler IS NULL OR array_length(p_maddeler, 1) IS NULL THEN
    RETURN;
  END IF;

  FOREACH v_madde IN ARRAY p_maddeler LOOP
    v_temiz := btrim(COALESCE(v_madde, ''));
    IF length(v_temiz) > 0 THEN
      v_mevcut_maks := v_mevcut_maks + 1;
      INSERT INTO public.kart_alt_maddeleri (
        kart_id,
        baslik,
        tamamlandi,
        sira_no
      )
      VALUES (
        p_kart_id,
        left(v_temiz, 160),
        false,
        v_mevcut_maks
      );
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.kart_alt_maddeleri_ekle(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_alt_maddeleri_ekle(uuid, text[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
