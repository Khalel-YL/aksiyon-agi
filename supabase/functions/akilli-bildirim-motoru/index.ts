// Paket 24A: Akilli Bildirim Motoru v3 (N+1 Sorgu Onarimi + Oncelik Temposu + Sessiz Saat + Sabah Brifingi + Eskalasyon)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface KullaniciSatiri {
  id: string;
  ad_soyad: string | null;
  sessiz_saat_aktif?: boolean | null;
  sessiz_baslangic?: string | null;
  sessiz_bitis?: string | null;
  sessiz_saat_baslangic?: string | null;
  sessiz_saat_bitis?: string | null;
  hafta_sonu_sessiz?: boolean | null;
}

interface BildirimGunluguSatiri {
  id: string;
  kullanici_id: string;
  kart_id: string | null;
  asama: string;
  durum: string;
  olusturulma_tarihi: string;
}

function trSaatBilgisi(simdi = new Date()) {
  const tr = new Date(simdi.getTime() + 3 * 60 * 60 * 1000);
  const dk = tr.getUTCHours() * 60 + tr.getUTCMinutes();
  const gun = tr.getUTCDay(); // 0=Pazar, 6=Cumartesi
  return { dk, haftaSonu: gun === 0 || gun === 6, gunAnahtar: tr.toISOString().slice(0, 10) };
}

function saatMetniDakikaya(saatStr?: string | null, varsayilanDk = 0): number {
  if (!saatStr) return varsayilanDk;
  const [s, d] = saatStr.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(s) || Number.isNaN(d)) return varsayilanDk;
  return s * 60 + d;
}

function sessizSaatteMi(k: KullaniciSatiri, tr: ReturnType<typeof trSaatBilgisi>): boolean {
  if (k.hafta_sonu_sessiz && tr.haftaSonu) return true;
  if (!k.sessiz_saat_aktif) return false;
  const bas = saatMetniDakikaya(k.sessiz_baslangic ?? k.sessiz_saat_baslangic, 22 * 60);
  const bit = saatMetniDakikaya(k.sessiz_bitis ?? k.sessiz_saat_bitis, 8 * 60);
  if (bas === bit) return false;
  if (bas > bit) return tr.dk >= bas || tr.dk < bit;
  return tr.dk >= bas && tr.dk < bit;
}

async function expoPushGonder(
  tokenlar: string[],
  title: string,
  body: string,
  data: Record<string, unknown>,
  acilMi: boolean
) {
  if (tokenlar.length === 0) return;
  const mesajlar = tokenlar.map((to) => ({
    to,
    title,
    body,
    sound: 'default',
    priority: acilMi ? 'high' : 'normal',
    channelId: acilMi ? 'acil-kanal-v3' : 'genel-kanal-v3',
    data,
  }));
  await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mesajlar),
  });
}

function gunlukAnahtarOlustur(uid: string, kartId: string | null, asama: string): string {
  return `${uid}|${kartId ?? 'null'}|${asama}`;
}

Deno.serve(async (req: Request) => {
  try {
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
      return new Response(JSON.stringify({ ok: false, hata: 'Yetkisiz istek.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ ok: false, hata: 'Sunucu ortam degiskeni eksik.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const simdi = new Date();
    const simdiMs = simdi.getTime();
    const otuzGunOnceIso = new Date(simdiMs - 30 * 24 * 60 * 60 * 1000).toISOString();
    const tr = trSaatBilgisi(simdi);

    const [
      { data: acikKartlar },
      { data: bumerangKartlar },
      { data: tokenKayitlari },
      { data: kullanicilar },
      { data: son30GunGunluk },
    ] = await Promise.all([
      admin
        .from('kartlar')
        .select(
          'id, panel_id, baslik, durum, acil_mi, bildirim_kademesi, vade_tarihi, hedef_tarih, gonderen_kullanici_id, hedef_kullanici_id, erteleme_hatirlatma_tarihi'
        )
        .not('durum', 'in', '("tamamlandi","gecersiz_kilindi","arsivlendi")'),
      admin
        .from('kartlar')
        .select(
          'id, panel_id, baslik, varlik_etiketi, gonderen_kullanici_id, hedef_kullanici_id, sonraki_takip_tarihi, sonraki_takip_notu'
        )
        .eq('sonraki_takip_durumu', 'planlandi')
        .lte('sonraki_takip_tarihi', simdi.toISOString()),
      admin
        .from('kullanici_push_tokenlari')
        .select('kullanici_id, expo_push_token')
        .eq('aktif', true),
      admin
        .from('kullanicilar')
        .select(
          'id, ad_soyad, sessiz_saat_aktif, sessiz_baslangic, sessiz_bitis, sessiz_saat_baslangic, sessiz_saat_bitis, hafta_sonu_sessiz'
        )
        .eq('aktif_mi', true),
      admin
        .from('bildirim_gunlugu')
        .select('id, kullanici_id, kart_id, asama, durum, olusturulma_tarihi')
        .gte('olusturulma_tarihi', otuzGunOnceIso)
        .order('olusturulma_tarihi', { ascending: false }),
    ]);

    const tokenHarita = new Map<string, string[]>();
    for (const t of tokenKayitlari ?? []) {
      const mevcut = tokenHarita.get(t.kullanici_id) ?? [];
      mevcut.push(t.expo_push_token);
      tokenHarita.set(t.kullanici_id, mevcut);
    }

    const kulHarita = new Map<string, KullaniciSatiri>();
    for (const k of (kullanicilar ?? []) as KullaniciSatiri[]) {
      kulHarita.set(k.id, k);
    }

    const gunlukSonTarihHarita = new Map<string, number>();
    const bekleyenBrifingHarita = new Map<string, string[]>();

    for (const satir of (son30GunGunluk ?? []) as BildirimGunluguSatiri[]) {
      const anahtar = gunlukAnahtarOlustur(satir.kullanici_id, satir.kart_id, satir.asama);
      const ts = new Date(satir.olusturulma_tarihi).getTime();
      const mevcutTs = gunlukSonTarihHarita.get(anahtar);
      if (mevcutTs === undefined || ts > mevcutTs) {
        gunlukSonTarihHarita.set(anahtar, ts);
      }

      if (satir.durum === 'bekliyor_brifing') {
        const liste = bekleyenBrifingHarita.get(satir.kullanici_id) ?? [];
        liste.push(satir.id);
        bekleyenBrifingHarita.set(satir.kullanici_id, liste);
      }
    }

    let gonderilen = 0;
    let kuyrugaAlinan = 0;
    let brifingSayisi = 0;

    function dahaOnceGonderildiMi(
      uid: string,
      kartId: string | null,
      asama: string,
      saatSiniri?: number
    ): boolean {
      const sonMs = gunlukSonTarihHarita.get(gunlukAnahtarOlustur(uid, kartId, asama));
      if (sonMs === undefined) return false;
      if (!saatSiniri) return true;
      const farkSaat = (simdiMs - sonMs) / 3600000;
      return farkSaat < saatSiniri;
    }

    async function bildirimIsle(
      uid: string,
      kartId: string | null,
      asama: string,
      baslik: string,
      mesaj: string,
      acilMi: boolean,
      tekrarSaat?: number
    ) {
      const kul = kulHarita.get(uid);
      if (!kul) return;
      if (dahaOnceGonderildiMi(uid, kartId, asama, tekrarSaat)) return;

      const anahtar = gunlukAnahtarOlustur(uid, kartId, asama);
      const sessizMi = !acilMi && sessizSaatteMi(kul, tr);
      if (sessizMi) {
        const { data: yeniKayit } = await admin
          .from('bildirim_gunlugu')
          .insert({
            kullanici_id: uid,
            kart_id: kartId,
            asama,
            durum: 'bekliyor_brifing',
            ozet_metni: baslik,
          })
          .select('id')
          .single();
        gunlukSonTarihHarita.set(anahtar, simdiMs);
        if (yeniKayit?.id) {
          const liste = bekleyenBrifingHarita.get(uid) ?? [];
          liste.push(yeniKayit.id);
          bekleyenBrifingHarita.set(uid, liste);
        }
        kuyrugaAlinan += 1;
        return;
      }

      const tokenlar = tokenHarita.get(uid) ?? [];
      await expoPushGonder(tokenlar, baslik, mesaj, { kartId, asama, acilMi }, acilMi);
      await admin.from('bildirim_gunlugu').insert({
        kullanici_id: uid,
        kart_id: kartId,
        asama,
        durum: 'gonderildi',
        ozet_metni: baslik,
      });
      gunlukSonTarihHarita.set(anahtar, simdiMs);
      gonderilen += 1;
    }

    // 1. Acik kartlar: oncelik bazli tempo + eskalasyon + erteleme hatirlatma
    for (const k of acikKartlar ?? []) {
      const hedefUid = k.hedef_kullanici_id ?? k.gonderen_kullanici_id;
      const yoneticiUid = k.gonderen_kullanici_id;
      const acilMi = Boolean(k.acil_mi);
      const yuksekMi = k.bildirim_kademesi === 'yuksek' || k.bildirim_kademesi === 'kritik';

      // Erteleme hatirlatmasi
      if (k.erteleme_hatirlatma_tarihi && new Date(k.erteleme_hatirlatma_tarihi).getTime() <= simdiMs && hedefUid) {
        await bildirimIsle(
          hedefUid,
          k.id,
          `erteleme_hatirlatma_${k.erteleme_hatirlatma_tarihi}`,
          `Hatırlatma: ${k.baslik}`,
          'Ertelediğiniz kart için hatırlatma zamanı geldi.',
          acilMi
        );
        await admin.from('kartlar').update({ erteleme_hatirlatma_tarihi: null }).eq('id', k.id);
      }

      const vadeStr = k.hedef_tarih ?? (k.vade_tarihi ? `${k.vade_tarihi}T18:00:00+03:00` : null);
      if (!vadeStr || !hedefUid) continue;
      const kalanSaat = (new Date(vadeStr).getTime() - simdiMs) / 3600000;

      if (acilMi) {
        if (kalanSaat <= 2 && kalanSaat > 0) {
          await bildirimIsle(hedefUid, k.id, 'hatirlatma_2s', `Acil: ${k.baslik}`, 'Son 2 saat kaldı.', true);
        } else if (kalanSaat <= 0) {
          await bildirimIsle(
            hedefUid,
            k.id,
            'gecikme_4s',
            `Acil Geciken İş: ${k.baslik}`,
            'Vadesi geçti, aksiyon bekleniyor.',
            true,
            4
          );
        }
      } else if (yuksekMi) {
        if (kalanSaat <= 6 && kalanSaat > 0) {
          await bildirimIsle(
            hedefUid,
            k.id,
            'hatirlatma_6s',
            `Yaklaşan İş: ${k.baslik}`,
            'Vadesine 6 saatten az kaldı.',
            false
          );
        }
      } else {
        if (kalanSaat <= 24 && kalanSaat > 0) {
          await bildirimIsle(
            hedefUid,
            k.id,
            'hatirlatma_1g',
            `Yarın Vadesi Doluyor: ${k.baslik}`,
            'Planlanan zaman yaklaşıyor.',
            false
          );
        }
      }

      // Eskalasyon (24s kisiye, 48s yoneticiye/sahibe)
      if (kalanSaat <= -24) {
        await bildirimIsle(
          hedefUid,
          k.id,
          'eskalasyon_24s',
          `Hatırlatma: ${k.baslik}`,
          'Vadesi 24 saati geçti, durum güncellemesi bekleniyor.',
          false
        );
      }
      if (kalanSaat <= -48 && yoneticiUid && yoneticiUid !== hedefUid) {
        await bildirimIsle(
          yoneticiUid,
          k.id,
          'eskalasyon_48s',
          `Geciken İş: ${k.baslik}`,
          'Atanan işin vadesi 48 saati geçti.',
          false
        );
      }
    }

    // 2. Sonraki Takip zamani gelenler
    for (const b of bumerangKartlar ?? []) {
      const hedefUid = b.gonderen_kullanici_id ?? b.hedef_kullanici_id;
      if (!hedefUid) continue;
      const etiket = b.varlik_etiketi ? ` (${b.varlik_etiketi})` : '';
      await bildirimIsle(
        hedefUid,
        b.id,
        'bumerang_takip',
        `Takip Günü Geldi: ${b.baslik}${etiket}`,
        b.sonraki_takip_notu || 'Planlanan sonraki takip zamanı geldi.',
        false
      );
      await admin.from('kartlar').update({ sonraki_takip_durumu: 'hatirlatildi' }).eq('id', b.id);
    }

    // 3. Sessiz saat bitiminde Sabah Brifingi gruplamasi (bellek içi Map üzerinden sıfır ek SELECT)
    for (const [uid, kul] of kulHarita.entries()) {
      if (sessizSaatteMi(kul, tr)) continue;
      const bekleyenIdler = bekleyenBrifingHarita.get(uid) ?? [];
      if (bekleyenIdler.length === 0) continue;

      const brifingAsama = `sabah_brifingi_${tr.gunAnahtar}`;
      if (!dahaOnceGonderildiMi(uid, null, brifingAsama)) {
        const acikSayi = (acikKartlar ?? []).filter(
          (k) => k.hedef_kullanici_id === uid && k.durum !== 'teyit_bekliyor'
        ).length;
        const onaySayi = (acikKartlar ?? []).filter(
          (k) => k.gonderen_kullanici_id === uid && k.durum === 'teyit_bekliyor'
        ).length;
        const takipSayi = (bumerangKartlar ?? []).filter((b) => b.gonderen_kullanici_id === uid).length;
        const tokenlar = tokenHarita.get(uid) ?? [];
        await expoPushGonder(
          tokenlar,
          'Günaydın — Günlük Brifing',
          `${acikSayi} açık iş, ${onaySayi} onay bekleyen, ${takipSayi} takip günü gelen kartın var.`,
          { tip: 'sabah_brifingi' },
          false
        );
        await admin.from('bildirim_gunlugu').insert({
          kullanici_id: uid,
          kart_id: null,
          asama: brifingAsama,
          durum: 'gonderildi',
          ozet_metni: `${bekleyenIdler.length} bekleyen bildirim gruplandı`,
        });
        gunlukSonTarihHarita.set(gunlukAnahtarOlustur(uid, null, brifingAsama), simdiMs);
        brifingSayisi += 1;
      }

      await admin.from('bildirim_gunlugu').update({ durum: 'gonderildi' }).in('id', bekleyenIdler);
    }

    return new Response(
      JSON.stringify({ ok: true, gonderilen, kuyrugaAlinan, brifingSayisi }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, hata: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
