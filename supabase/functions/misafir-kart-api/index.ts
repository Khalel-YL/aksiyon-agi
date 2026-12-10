import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function jsonYanit(durum: number, govde: Record<string, unknown>) {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function tokenGecerliMi(token: string): boolean {
  return /^[a-fA-F0-9A-Za-z_-]{16,128}$/.test(token);
}

function uuidGecerliMi(id: string): boolean {
  return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id);
}

const KAPALI_DURUMLAR = new Set(['tamamlandi', 'gecersiz_kilindi', 'iptal', 'arsivlendi']);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return jsonYanit(500, { hata: 'Sunucu yapılandırması eksik.' });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const token = (url.searchParams.get('token') ?? '').trim();
    if (!token || !tokenGecerliMi(token)) {
      return jsonYanit(404, { hata: 'Geçersiz veya bulunmayan kart bağlantısı.' });
    }

    const { data: kart, error } = await admin
      .from('kartlar')
      .select(
        'id, panel_id, gonderen_kullanici_id, baslik, aciklama, durum, arketip, ozel_alanlar, tutar, para_birimi, varlik_etiketi, hedef_tarih, vade_tarihi, sonraki_takip_tarihi, misafir_alici_adi, misafir_durum, misafir_gorulme_sayisi, misafir_ilk_gorulme_tarihi, misafir_onay_tarihi, misafir_onay_notu, misafir_itiraz_notu, misafir_itiraz_tarihi, revizyon_no, olusturulma_tarihi'
      )
      .eq('misafir_erisim_kodu', token)
      .maybeSingle();

    if (error) {
      return jsonYanit(500, { hata: `Veritabanı sorgu hatası: ${error.message}` });
    }
    if (!kart) {
      return jsonYanit(404, { hata: 'Kart bulunamadı veya erişim kodu geçersiz.' });
    }

    const simdi = new Date().toISOString();
    const yeniGorulmeSayisi = (Number(kart.misafir_gorulme_sayisi) || 0) + 1;
    const yeniIlkGorulme = kart.misafir_ilk_gorulme_tarihi ?? simdi;
    const yeniDurum = kart.misafir_durum === 'gonderildi' ? 'goruldu' : kart.misafir_durum;

    await admin
      .from('kartlar')
      .update({
        misafir_gorulme_sayisi: yeniGorulmeSayisi,
        misafir_ilk_gorulme_tarihi: yeniIlkGorulme,
        misafir_durum: yeniDurum,
      })
      .eq('id', kart.id);

    const [gonderenSonuc, panelSonuc, maddelerSonuc, eklerSonuc] = await Promise.all([
      admin
        .from('kullanicilar')
        .select('ad_soyad')
        .eq('id', kart.gonderen_kullanici_id)
        .maybeSingle(),
      admin
        .from('paneller')
        .select('ad, tip')
        .eq('id', kart.panel_id)
        .maybeSingle(),
      admin
        .from('kart_alt_maddeleri')
        .select('id, sira_no, madde_metni, baslik, tamamlandi_mi, tamamlandi')
        .eq('kart_id', kart.id)
        .order('sira_no', { ascending: true }),
      admin
        .from('kart_ekleri')
        .select('dosya_yolu, mime_tipi')
        .eq('kart_id', kart.id)
        .order('olusturma_tarihi', { ascending: true }),
    ]);

    const gorseller: string[] = [];
    for (const ek of eklerSonuc.data ?? []) {
      if (!ek.dosya_yolu) continue;
      const { data: imzali } = await admin.storage
        .from('kart-ekleri')
        .createSignedUrl(ek.dosya_yolu, 3600);
      if (imzali?.signedUrl) {
        gorseller.push(imzali.signedUrl);
      }
    }

    const ozel = (kart.ozel_alanlar ?? {}) as Record<string, unknown>;
    const altTur = typeof ozel.alt_tur === 'string' ? ozel.alt_tur : null;
    const alanTipi = panelSonuc.data?.tip === 'kisisel' ? 'bireysel' : 'kurumsal';
    const sonTarih =
      kart.hedef_tarih ??
      kart.vade_tarihi ??
      (typeof ozel.hedef_tarih === 'string' && ozel.hedef_tarih ? ozel.hedef_tarih : null) ??
      (typeof ozel.tarih === 'string' && ozel.tarih ? ozel.tarih : null);
    const oncelik = typeof ozel.oncelik === 'string' && ozel.oncelik ? ozel.oncelik : null;
    const guvenliNot =
      (typeof ozel.kisa_not === 'string' && ozel.kisa_not.trim()) ||
      (typeof ozel.plan_notu === 'string' && ozel.plan_notu.trim()) ||
      (typeof ozel.adres_not === 'string' && ozel.adres_not.trim()) ||
      null;

    const maddeler = (maddelerSonuc.data ?? []).map((m) => ({
      id: m.id,
      metin: m.madde_metni ?? m.baslik ?? '',
      tamamlandi: Boolean(m.tamamlandi_mi ?? m.tamamlandi),
    }));

    const guvenliTutar =
      kart.tutar ??
      (ozel.tutar !== undefined &&
      ozel.tutar !== null &&
      String(ozel.tutar).trim() !== '' &&
      Number.isFinite(Number(ozel.tutar))
        ? Number(ozel.tutar)
        : null);

    return jsonYanit(200, {
      baslik: kart.baslik,
      aciklama: kart.aciklama,
      durum: kart.durum,
      alan_tipi: alanTipi,
      arketip: kart.arketip,
      alt_tur: altTur,
      alt_tur_etiket:
        typeof ozel.alt_tur_etiket === 'string'
          ? ozel.alt_tur_etiket
          : null,
      tutar: guvenliTutar,
      para_birimi: kart.para_birimi ?? 'TRY',
      varlik_etiketi: kart.varlik_etiketi,
      son_tarih: sonTarih,
      oncelik,
      not: guvenliNot,
      sonraki_takip_tarihi: kart.sonraki_takip_tarihi,
      gonderen_adi: gonderenSonuc.data?.ad_soyad ?? 'Aksiyon Ağı Kullanıcısı',
      panel_adi:
        panelSonuc.data && panelSonuc.data.tip !== 'kisisel'
          ? panelSonuc.data.ad
          : null,
      misafir_adi: kart.misafir_alici_adi,
      misafir_durum: yeniDurum,
      misafir_gorulme_sayisi: yeniGorulmeSayisi,
      misafir_ilk_gorulme_tarihi: yeniIlkGorulme,
      misafir_onay_tarihi: kart.misafir_onay_tarihi,
      misafir_onay_notu: kart.misafir_onay_notu,
      misafir_itiraz_notu: kart.misafir_itiraz_notu ?? null,
      misafir_itiraz_tarihi: kart.misafir_itiraz_tarihi ?? null,
      revizyon_no: Number(kart.revizyon_no) || 1,
      madde_sayisi: maddeler.length,
      olusturulma_tarihi: kart.olusturulma_tarihi,
      maddeler,
      gorseller,
    });
  }

  if (req.method === 'POST') {
    let govde: {
      token?: string;
      aksiyon?: string;
      not?: string;
      itiraz_notu?: string;
      madde_id?: string;
      tamamlandi?: boolean;
      beklenen_revizyon_no?: number;
      beklenen_madde_sayisi?: number;
    } = {};
    try {
      govde = await req.json();
    } catch {
      return jsonYanit(400, { hata: 'Geçersiz JSON isteği.' });
    }

    const token = (govde.token ?? '').trim();
    const aksiyon = (govde.aksiyon ?? '').trim();
    const notMetni = (govde.not ?? '').trim();

    if (!token || !tokenGecerliMi(token)) {
      return jsonYanit(404, { hata: 'Geçersiz veya bulunmayan kart bağlantısı.' });
    }

    if (aksiyon === 'madde_degistir') {
      const maddeId = (govde.madde_id ?? '').trim();
      if (!maddeId || !uuidGecerliMi(maddeId) || typeof govde.tamamlandi !== 'boolean') {
        return jsonYanit(400, { hata: 'Geçersiz madde parametresi.' });
      }

      const { data: kart, error: kartErr } = await admin
        .from('kartlar')
        .select('id, durum, misafir_durum')
        .eq('misafir_erisim_kodu', token)
        .maybeSingle();

      if (kartErr || !kart) {
        return jsonYanit(404, { hata: 'Kart bulunamadı.' });
      }

      if (kart.misafir_durum === 'onaylandi' || kart.misafir_durum === 'itiraz_edildi') {
        return jsonYanit(409, { hata: 'Onaylanmış veya düzeltme bekleyen kartta madde durumu değiştirilemez.' });
      }

      if (KAPALI_DURUMLAR.has(String(kart.durum ?? ''))) {
        return jsonYanit(409, { hata: 'Kapanmış kartta madde durumu değiştirilemez.' });
      }

      const { data: hedefMadde, error: maddeErr } = await admin
        .from('kart_alt_maddeleri')
        .select('id, kart_id, madde_metni, baslik')
        .eq('id', maddeId)
        .eq('kart_id', kart.id)
        .maybeSingle();

      if (maddeErr || !hedefMadde) {
        return jsonYanit(404, { hata: 'Madde bu karta ait değil veya bulunamadı.' });
      }

      const simdi = new Date().toISOString();
      const yeniTamamlandi = Boolean(govde.tamamlandi);

      const { error: guncelleErr } = await admin
        .from('kart_alt_maddeleri')
        .update({
          tamamlandi_mi: yeniTamamlandi,
          tamamlandi: yeniTamamlandi,
          guncellenme_tarihi: simdi,
        })
        .eq('id', maddeId)
        .eq('kart_id', kart.id);

      if (guncelleErr) {
        return jsonYanit(500, { hata: `Madde güncellenemedi: ${guncelleErr.message}` });
      }

      const { data: guncelMaddeler } = await admin
        .from('kart_alt_maddeleri')
        .select('id, sira_no, madde_metni, baslik, tamamlandi_mi, tamamlandi')
        .eq('kart_id', kart.id)
        .order('sira_no', { ascending: true });

      const maddeler = (guncelMaddeler ?? []).map((m) => ({
        id: m.id,
        metin: m.madde_metni ?? m.baslik ?? '',
        tamamlandi: Boolean(m.tamamlandi_mi ?? m.tamamlandi),
      }));
      const tamamlananSayisi = maddeler.filter((m) => m.tamamlandi).length;

      return jsonYanit(200, {
        ok: true,
        madde_id: maddeId,
        tamamlandi: yeniTamamlandi,
        tamamlanan_sayisi: tamamlananSayisi,
        toplam_sayisi: maddeler.length,
        maddeler,
      });
    }

    if (aksiyon === 'itiraz_et') {
      const itirazNotu = String(govde.itiraz_notu ?? govde.not ?? '').trim();
      if (itirazNotu.length < 5) {
        return jsonYanit(400, { hata: 'Lütfen en az 5 karakterlik kısa bir itiraz nedeni yazın.' });
      }
      if (itirazNotu.length > 500) {
        return jsonYanit(400, { hata: 'İtiraz nedeni en fazla 500 karakter olabilir.' });
      }

      const { data: kart, error } = await admin
        .from('kartlar')
        .select('id, baslik, durum, gonderen_kullanici_id, misafir_alici_adi, misafir_durum')
        .eq('misafir_erisim_kodu', token)
        .maybeSingle();

      if (error || !kart) {
        return jsonYanit(404, { hata: 'Kart bulunamadı.' });
      }

      if (KAPALI_DURUMLAR.has(String(kart.durum ?? ''))) {
        return jsonYanit(409, { hata: 'Kapanmış kart için düzeltme talep edilemez.' });
      }

      if (kart.misafir_durum === 'onaylandi') {
        return jsonYanit(409, { hata: 'Onaylanmış kart için düzeltme talep edilemez.' });
      }

      if (kart.misafir_durum === 'itiraz_edildi') {
        return jsonYanit(409, { hata: 'Bu kart için zaten bir düzeltme talebi iletildi.' });
      }

      const simdi = new Date().toISOString();
      const { error: guncelleHata } = await admin
        .from('kartlar')
        .update({
          misafir_durum: 'itiraz_edildi',
          misafir_itiraz_notu: itirazNotu,
          misafir_itiraz_tarihi: simdi,
        })
        .eq('id', kart.id);

      if (guncelleHata) {
        return jsonYanit(500, { hata: 'Düzeltme talebi kaydedilemedi.' });
      }

      await admin.from('kayit_hareketleri').insert({
        kart_id: kart.id,
        yapan_kullanici_id: null,
        kanal: 'web',
        aksiyon_etiketi: 'misafir_itiraz_etti',
        aciklama_notu: `Müşteri düzeltme istedi: ${itirazNotu}`,
        onay_gerektirir_mi: false,
        karsi_onay_durumu: 'gerekmiyor',
      });

      try {
        const { data: tokenlar } = await admin
          .from('kullanici_push_tokenlari')
          .select('expo_push_token')
          .eq('kullanici_id', kart.gonderen_kullanici_id)
          .eq('aktif', true);

        const hamAlici = String(kart.misafir_alici_adi || '').trim();
        const genelYerTutucuMu =
          !hamAlici ||
          /^(gizli|kişi|alıcı)$/i.test(hamAlici) ||
          /^alıcı\s*#\d+$/i.test(hamAlici);
        const aliciAdi = genelYerTutucuMu ? 'Web alıcısı' : hamAlici;
        const kisaOzet = itirazNotu.length > 90 ? `${itirazNotu.slice(0, 87)}...` : itirazNotu;
        const mesajlar = (tokenlar ?? [])
          .map((t) => t.expo_push_token)
          .filter((t) => Boolean(t))
          .map((to) => ({
            to,
            sound: 'default',
            title: 'Kartta Düzeltme İstendi',
            body: `${aliciAdi}, "${kart.baslik}" kartında düzeltme istedi: ${kisaOzet}`,
            data: { kartId: kart.id, kart_id: kart.id, tip: 'misafir_itiraz' },
          }));

        if (mesajlar.length > 0) {
          await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(mesajlar),
          });
        }
      } catch {
        // Bildirim gönderimi ana itiraz akışını bozmaz
      }

      return jsonYanit(200, {
        ok: true,
        misafir_durum: 'itiraz_edildi',
        misafir_itiraz_notu: itirazNotu,
        misafir_itiraz_tarihi: simdi,
      });
    }

    if (aksiyon !== 'onayla') {
      return jsonYanit(400, { hata: 'Desteklenmeyen işlem.' });
    }

    const { data: kart, error } = await admin
      .from('kartlar')
      .select('id, baslik, durum, revizyon_no, gonderen_kullanici_id, misafir_alici_adi, misafir_durum, misafir_onay_tarihi, misafir_onay_notu')
      .eq('misafir_erisim_kodu', token)
      .maybeSingle();

    if (error || !kart) {
      return jsonYanit(404, { hata: 'Kart bulunamadı.' });
    }

    if (KAPALI_DURUMLAR.has(String(kart.durum ?? ''))) {
      return jsonYanit(409, { hata: 'Kapanmış kart onaylanamaz.' });
    }

    if (kart.misafir_durum === 'onaylandi') {
      return jsonYanit(409, { hata: 'Bu kart zaten onaylanmış.' });
    }

    if (kart.misafir_durum === 'itiraz_edildi') {
      return jsonYanit(409, { hata: 'Düzeltme talebi bekleyen kart güncellenmeden onaylanamaz.' });
    }

    const guncelRevizyon = Number(kart.revizyon_no) || 1;
    if (
      govde.beklenen_revizyon_no !== undefined &&
      govde.beklenen_revizyon_no !== null &&
      Number(govde.beklenen_revizyon_no) !== guncelRevizyon
    ) {
      return jsonYanit(409, {
        hata: 'Kart gönderici tarafından güncellendi. Lütfen sayfayı yenileyip güncel halini onaylayın.',
        yenile_gerekli: true,
      });
    }

    const { data: maddeSatirlari } = await admin
      .from('kart_alt_maddeleri')
      .select('id, tamamlandi_mi, tamamlandi')
      .eq('kart_id', kart.id);

    const toplamMadde = (maddeSatirlari ?? []).length;
    const tamamlananMadde = (maddeSatirlari ?? []).filter((m) =>
      Boolean(m.tamamlandi_mi ?? m.tamamlandi)
    ).length;

    if (
      govde.beklenen_madde_sayisi !== undefined &&
      govde.beklenen_madde_sayisi !== null &&
      Number(govde.beklenen_madde_sayisi) !== toplamMadde
    ) {
      return jsonYanit(409, {
        hata: 'Kart maddeleri gönderici tarafından güncellendi. Lütfen sayfayı yenileyip güncel halini onaylayın.',
        yenile_gerekli: true,
      });
    }

    const simdi = new Date().toISOString();
    const { error: guncelleHata } = await admin
      .from('kartlar')
      .update({
        misafir_durum: 'onaylandi',
        misafir_onay_tarihi: simdi,
        misafir_onay_notu: notMetni || null,
      })
      .eq('id', kart.id);

    if (guncelleHata) {
      return jsonYanit(500, { hata: 'Onay kaydedilemedi.' });
    }

    const maddeOzeti = toplamMadde > 0 ? ` (${tamamlananMadde}/${toplamMadde} madde)` : '';
    await admin.from('kayit_hareketleri').insert({
      kart_id: kart.id,
      yapan_kullanici_id: null,
      kanal: 'web',
      aksiyon_etiketi: 'misafir_onayladi',
      aciklama_notu: notMetni
        ? `Müşteri web kartını onayladı${maddeOzeti}: ${notMetni}`
        : `Müşteri web kartını onayladı${maddeOzeti}`,
      onay_gerektirir_mi: false,
      karsi_onay_durumu: 'gerekmiyor',
    });

    try {
      const { data: tokenlar } = await admin
        .from('kullanici_push_tokenlari')
        .select('expo_push_token')
        .eq('kullanici_id', kart.gonderen_kullanici_id)
        .eq('aktif', true);

      const hamAlici = String(kart.misafir_alici_adi || '').trim();
      const genelYerTutucuMu =
        !hamAlici ||
        /^(gizli|kişi|alıcı)$/i.test(hamAlici) ||
        /^alıcı\s*#\d+$/i.test(hamAlici);
      const aliciAdi = genelYerTutucuMu ? 'Web alıcısı' : hamAlici;
      const mesajlar = (tokenlar ?? [])
        .map((t) => t.expo_push_token)
        .filter((t) => Boolean(t))
        .map((to) => ({
          to,
          sound: 'default',
          title: 'Web Kartı Onaylandı ✓',
          body: `${aliciAdi}, "${kart.baslik}" kartını onayladı.`,
          data: { kartId: kart.id, kart_id: kart.id, tip: 'misafir_onay' },
        }));

      if (mesajlar.length > 0) {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(mesajlar),
        });
      }

      await admin.from('bildirim_gunlugu').insert({
        kullanici_id: kart.gonderen_kullanici_id,
        kart_id: kart.id,
        asama: 'misafir_onay',
        durum: mesajlar.length > 0 ? 'gonderildi' : 'token_yok',
        ozet_metni: `${aliciAdi} web kartını onayladı`,
      });
    } catch {
      // Bildirim gönderimi ana onay akışını bozmaz
    }

    return jsonYanit(200, {
      ok: true,
      misafir_durum: 'onaylandi',
      misafir_onay_tarihi: simdi,
      misafir_onay_notu: notMetni || null,
    });
  }

  return jsonYanit(405, { hata: 'İzin verilmeyen yöntem.' });
});
