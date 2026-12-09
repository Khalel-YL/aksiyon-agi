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
        'id, panel_id, gonderen_kullanici_id, baslik, aciklama, arketip, ozel_alanlar, tutar, para_birimi, varlik_etiketi, sonraki_takip_tarihi, misafir_alici_adi, misafir_durum, misafir_gorulme_sayisi, misafir_ilk_gorulme_tarihi, misafir_onay_tarihi, misafir_onay_notu, olusturulma_tarihi'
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
        .select('sira_no, madde_metni, baslik, tamamlandi_mi, tamamlandi')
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

    return jsonYanit(200, {
      baslik: kart.baslik,
      aciklama: kart.aciklama,
      arketip: kart.arketip,
      alt_tur: altTur,
      tutar: kart.tutar,
      para_birimi: kart.para_birimi ?? 'TRY',
      varlik_etiketi: kart.varlik_etiketi,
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
      olusturulma_tarihi: kart.olusturulma_tarihi,
      maddeler: (maddelerSonuc.data ?? []).map((m) => ({
        metin: m.madde_metni ?? m.baslik ?? '',
        tamamlandi: Boolean(m.tamamlandi_mi ?? m.tamamlandi),
      })),
      gorseller,
    });
  }

  if (req.method === 'POST') {
    let govde: { token?: string; aksiyon?: string; not?: string } = {};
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
    if (aksiyon !== 'onayla') {
      return jsonYanit(400, { hata: 'Desteklenmeyen işlem.' });
    }

    const { data: kart, error } = await admin
      .from('kartlar')
      .select('id, baslik, gonderen_kullanici_id, misafir_alici_adi, misafir_durum, misafir_onay_tarihi, misafir_onay_notu')
      .eq('misafir_erisim_kodu', token)
      .maybeSingle();

    if (error || !kart) {
      return jsonYanit(404, { hata: 'Kart bulunamadı.' });
    }

    if (kart.misafir_durum === 'onaylandi') {
      return jsonYanit(200, {
        ok: true,
        misafir_durum: 'onaylandi',
        misafir_onay_tarihi: kart.misafir_onay_tarihi,
        misafir_onay_notu: kart.misafir_onay_notu,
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

    await admin.from('kayit_hareketleri').insert({
      kart_id: kart.id,
      yapan_kullanici_id: null,
      kanal: 'web',
      aksiyon_etiketi: 'misafir_onayladi',
      aciklama_notu: notMetni
        ? `Müşteri web kartını onayladı: ${notMetni}`
        : 'Müşteri web kartını onayladı',
      onay_gerektirir_mi: false,
      karsi_onay_durumu: 'gerekmiyor',
    });

    // Kart sahibine push bildirimi gönder ve bildirim günlüğüne kaydet
    try {
      const { data: tokenlar } = await admin
        .from('kullanici_push_tokenlari')
        .select('expo_push_token')
        .eq('kullanici_id', kart.gonderen_kullanici_id)
        .eq('aktif', true);

      const aliciAdi = kart.misafir_alici_adi || 'Müşteri';
      const mesajlar = (tokenlar ?? [])
        .map((t) => t.expo_push_token)
        .filter((t) => Boolean(t))
        .map((to) => ({
          to,
          sound: 'default',
          title: 'Web Kartı Onaylandı ✓',
          body: `${aliciAdi}, "${kart.baslik}" kartını onayladı.`,
          data: { kart_id: kart.id, tip: 'misafir_onay' },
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
