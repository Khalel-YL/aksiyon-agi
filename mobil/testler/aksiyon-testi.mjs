import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function envOku(dosyaYolu) {
  if (!fs.existsSync(dosyaYolu)) return {};
  const sonuc = {};
  for (const ham of fs.readFileSync(dosyaYolu, 'utf8').split(/\r?\n/)) {
    const satir = ham.trim();
    if (!satir || satir.startsWith('#')) continue;
    const eq = satir.indexOf('=');
    if (eq === -1) continue;
    sonuc[satir.slice(0, eq).trim()] = satir
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }
  return sonuc;
}

const kok = process.cwd();
const anaEnv = envOku(path.join(kok, '.env'));
const testEnv = envOku(path.join(kok, '.env.test'));

const SUPABASE_URL = anaEnv.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = anaEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ mobil/.env icinde EXPO_PUBLIC_SUPABASE_URL veya ANON_KEY bulunamadi.');
  process.exit(1);
}

const KULLANICI_A = testEnv.TEST_KULLANICI_A;
const SIFRE_A = testEnv.TEST_SIFRE_A;
const KULLANICI_B = testEnv.TEST_KULLANICI_B;
const SIFRE_B = testEnv.TEST_SIFRE_B;

if (!KULLANICI_A || !SIFRE_A || !KULLANICI_B || !SIFRE_B || SIFRE_A.includes('BURAYA_')) {
  console.error('⚠️  mobil/.env.test icindeki TEST_KULLANICI_A/B ve sifreler eksik.');
  process.exit(1);
}

const istemciA = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const istemciB = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function hamHataMetni(err) {
  if (!err) return 'Bilinmeyen hata';
  if (typeof err === 'string') return err;
  const parcalar = [];
  if (err.code) parcalar.push(`code=${err.code}`);
  if (err.message) parcalar.push(err.message);
  if (err.details) parcalar.push(`details=${err.details}`);
  if (err.hint) parcalar.push(`hint=${err.hint}`);
  return parcalar.join(' | ') || String(err);
}

function hataFirlat(baglam, err) {
  const detay = hamHataMetni(err);
  const yeni = new Error(`${baglam}: ${detay}`);
  throw yeni;
}

async function girisYap(istemci, kimlik, sifre) {
  let eposta = kimlik.trim();
  if (!eposta.includes('@')) {
    const rakamlar = eposta.replace(/\D/g, '');
    const tamNumara = rakamlar.startsWith('90')
      ? rakamlar
      : `90${rakamlar.replace(/^0/, '')}`;
    eposta = `aksiyon.${tamNumara}@gmail.com`;
  }
  const { data, error } = await istemci.auth.signInWithPassword({
    email: eposta,
    password: sifre,
  });
  if (error) hataFirlat('Oturum acilamadi', error);
  if (!data?.user?.id) throw new Error('Kullanici auth ID donmedi.');
  return data.user;
}

let gecen = 0;
let kalan = 0;

async function adim(ad, fn) {
  const t0 = Date.now();
  try {
    const not = await fn();
    const ms = Date.now() - t0;
    gecen++;
    console.log(`✅ [GECTI] ${ad} (${ms} ms)${not ? ' — ' + not : ''}`);
  } catch (err) {
    const ms = Date.now() - t0;
    kalan++;
    console.error(`❌ [KALDI] ${ad} (${ms} ms)`);
    console.error(`   Ham Sebep: ${hamHataMetni(err)}`);
  }
}

async function testKaydiTemizle(tablo, kayitId) {
  if (!kayitId) return;
  const { data, error } = await istemciA.rpc('e2e_test_kaydi_temizle', {
    p_tablo: tablo,
    p_kayit_id: kayitId,
  });
  if (error) {
    throw new Error(`Temizlik RPC hatasi (${tablo}/${kayitId}): ${hamHataMetni(error)}`);
  }
  if (!data) {
    throw new Error(`Temizlik RPC kaydi silemedi (${tablo}/${kayitId})`);
  }
}

console.log('\n=============================================================');
console.log('  AKSIYON AGI — GERCEK UCTAN UCA YAZMA / AKSIYON TESTI');
console.log('=============================================================\n');

let userA = null;
let userB = null;
let profilA = null;
let testPaneli = null;

try {
  userA = await girisYap(istemciA, KULLANICI_A, SIFRE_A);
  userB = await girisYap(istemciB, KULLANICI_B, SIFRE_B);
  console.log(`🔑 Oturum acildi: A=${userA.id.slice(0, 8)} | B=${userB.id.slice(0, 8)}`);

  const { data: kullaniciSatiri, error: kulErr } = await istemciA
    .from('kullanicilar')
    .select('id, ad_soyad')
    .eq('auth_user_id', userA.id)
    .eq('aktif_mi', true)
    .limit(1)
    .single();
  if (kulErr || !kullaniciSatiri) {
    hataFirlat('A kullanici profili alinamadi', kulErr || 'Bos sonuc');
  }
  profilA = kullaniciSatiri;

  const { data: baglamlar, error: bagErr } = await istemciA.rpc('aktif_baglamlarimi_getir');
  if (bagErr) hataFirlat('aktif_baglamlarimi_getir hatasi', bagErr);

  const liste = Array.isArray(baglamlar) ? baglamlar : [];
  testPaneli =
    liste.find(
      (p) =>
        p.panel_tipi !== 'kisisel' &&
        p.finans_katmani_aktif !== false &&
        (p.rol === 'sahip' || p.rol === 'yedek_sahip' || p.rol === 'yonetici')
    ) ||
    liste.find((p) => p.rol === 'sahip' || p.rol === 'yedek_sahip' || p.rol === 'yonetici') ||
    liste[0];

  if (!testPaneli?.panel_id) {
    throw new Error('A hesabi icin test yapilabilecek uygun bir panel bulunamadi.');
  }

  console.log(
    `📦 Test paneli: "${testPaneli.panel_adi}" (${testPaneli.panel_id.slice(0, 8)} | rol=${testPaneli.rol})\n`
  );
} catch (err) {
  console.error(`❌ On hazirlik basarisiz: ${hamHataMetni(err)}`);
  process.exit(1);
}

// 1) Normal kart (p_acil_mi: false)
await adim('1. Normal kart olustur -> oku -> temizle', async () => {
  let kartId = null;
  const baslik = `[E2E-TEST] Normal Kart ${Date.now()}`;
  try {
    const { data, error } = await istemciA.rpc('evrensel_kart_olustur', {
      p_panel_id: testPaneli.panel_id,
      p_baslik: baslik,
      p_arketip: 'surec_gorev',
      p_kapanis: 'tekil',
      p_mali_kritik: false,
      p_aciklama: 'E2E normal kart yazma testi',
      p_acil_mi: false,
      p_istemci_islem_id: crypto.randomUUID(),
    });
    if (error) hataFirlat('evrensel_kart_olustur (normal)', error);
    kartId = typeof data === 'string' ? data : data?.id ?? data?.kart_id;
    if (!kartId) throw new Error('kartId donmedi.');

    const { data: okunan, error: okuErr } = await istemciA
      .from('kartlar')
      .select('id, baslik, acil_mi, bildirim_kademesi')
      .eq('id', kartId)
      .single();
    if (okuErr || !okunan) hataFirlat('Kart okuma dogrulamasi', okuErr || 'Bulunamadi');
    if (okunan.baslik !== baslik) throw new Error('Okunan kart basligi eslesmedi.');

    return `kart=${kartId.slice(0, 8)}, kademe=${okunan.bildirim_kademesi}`;
  } finally {
    if (kartId) {
      await testKaydiTemizle('kartlar', kartId);
      const { data: kalanSatir } = await istemciA
        .from('kartlar')
        .select('id')
        .eq('id', kartId);
      if (kalanSatir && kalanSatir.length > 0) {
        throw new Error(`Normal test karti temizlik sonrasi hala duruyor (${kartId})`);
      }
    }
  }
});

// 2) ACIL kart (p_acil_mi: true)
await adim('2. ACIL kart olustur -> dogrula -> temizle', async () => {
  let kartId = null;
  const baslik = `[E2E-TEST] Acil Kart ${Date.now()}`;
  try {
    const { data, error } = await istemciA.rpc('evrensel_kart_olustur', {
      p_panel_id: testPaneli.panel_id,
      p_baslik: baslik,
      p_arketip: 'surec_gorev',
      p_kapanis: 'tekil',
      p_mali_kritik: false,
      p_aciklama: 'E2E acil kart yazma testi',
      p_acil_mi: true,
      p_istemci_islem_id: crypto.randomUUID(),
    });
    if (error) hataFirlat('evrensel_kart_olustur (acil)', error);
    kartId = typeof data === 'string' ? data : data?.id ?? data?.kart_id;
    if (!kartId) throw new Error('kartId donmedi.');

    const { data: okunan, error: okuErr } = await istemciA
      .from('kartlar')
      .select('id, baslik, acil_mi, bildirim_kademesi')
      .eq('id', kartId)
      .single();
    if (okuErr || !okunan) hataFirlat('Acil kart okuma dogrulamasi', okuErr || 'Bulunamadi');
    if (okunan.acil_mi !== true) throw new Error('acil_mi true olarak kaydedilmedi.');

    return `kart=${kartId.slice(0, 8)}, kademe=${okunan.bildirim_kademesi}`;
  } finally {
    if (kartId) {
      await testKaydiTemizle('kartlar', kartId);
      const { data: kalanSatir } = await istemciA
        .from('kartlar')
        .select('id')
        .eq('id', kartId);
      if (kalanSatir && kalanSatir.length > 0) {
        throw new Error(`Acil test karti temizlik sonrasi hala duruyor (${kartId})`);
      }
    }
  }
});

// 3) Manuel Gelir ve Manuel Gider (kategori + muhatap dahil)
await adim('3. Manuel Gelir & Gider ekle -> finans ozetinde dogrula -> temizle', async () => {
  let gelirId = null;
  let giderId = null;
  const etiket = `[E2E-TEST] ${Date.now()}`;

  try {
    const { data: gelirSonuc, error: gelirErr } = await istemciA.rpc('finans_hareketi_ekle', {
      p_panel_id: testPaneli.panel_id,
      p_yon: 'gelir',
      p_tutar: 1234.5,
      p_kategori: 'Satış / Tahsilat',
      p_odeme_kanali: 'havale_eft',
      p_kart_id: null,
      p_aciklama: `${etiket} Gelir`,
      p_para_birimi: 'TRY',
      p_istemci_islem_id: crypto.randomUUID(),
      p_muhatap: 'E2E Test Musteri',
      p_belge_yolu: null,
    });
    if (gelirErr) hataFirlat('finans_hareketi_ekle (gelir)', gelirErr);
    gelirId = gelirSonuc?.id ?? null;
    if (!gelirId) throw new Error('Gelir hareket ID donmedi.');

    const { data: giderSonuc, error: giderErr } = await istemciA.rpc('finans_hareketi_ekle', {
      p_panel_id: testPaneli.panel_id,
      p_yon: 'gider',
      p_tutar: 234.5,
      p_kategori: 'Malzeme / Tedarik',
      p_odeme_kanali: 'nakit',
      p_kart_id: null,
      p_aciklama: `${etiket} Gider`,
      p_para_birimi: 'TRY',
      p_istemci_islem_id: crypto.randomUUID(),
      p_muhatap: 'E2E Test Tedarikci',
      p_belge_yolu: null,
    });
    if (giderErr) hataFirlat('finans_hareketi_ekle (gider)', giderErr);
    giderId = giderSonuc?.id ?? null;
    if (!giderId) throw new Error('Gider hareket ID donmedi.');

    const { data: ozet, error: ozetErr } = await istemciA.rpc('kurumsal_finans_ozeti_getir', {
      p_panel_id: testPaneli.panel_id,
      p_donem_gun: 30,
    });
    if (ozetErr) hataFirlat('kurumsal_finans_ozeti_getir', ozetErr);

    const ozetObj = Array.isArray(ozet) ? ozet[0] : ozet;
    const hareketler = Array.isArray(ozetObj?.son_hareketler) ? ozetObj.son_hareketler : [];
    const gelirVar = hareketler.some((h) => h.id === gelirId);
    const giderVar = hareketler.some((h) => h.id === giderId);
    if (!gelirVar || !giderVar) {
      throw new Error(`Kaydedilen hareketler finans ozetinde gorunmedi (gelir=${gelirVar}, gider=${giderVar})`);
    }

    const { data: detay, error: detayErr } = await istemciA.rpc('kurumsal_finans_detay_getir', {
      p_panel_id: testPaneli.panel_id,
      p_donem_gun: 30,
    });
    if (detayErr) hataFirlat('kurumsal_finans_detay_getir', detayErr);
    const detayListe = Array.isArray(detay?.hareket_detaylari) ? detay.hareket_detaylari : [];
    const gelirDetay = detayListe.find((d) => d.id === gelirId);
    if (!gelirDetay || gelirDetay.muhatap !== 'E2E Test Musteri' || gelirDetay.kategori !== 'Satış / Tahsilat') {
      throw new Error('Kategori/muhatap detayi beklenen degerle eslesmedi.');
    }

    return `gelir=${gelirId.slice(0, 8)}, gider=${giderId.slice(0, 8)}, cari=${gelirDetay.muhatap}`;
  } finally {
    if (gelirId) await testKaydiTemizle('finans_hareketleri', gelirId);
    if (giderId) await testKaydiTemizle('finans_hareketleri', giderId);

    const { data: temizOzet } = await istemciA.rpc('kurumsal_finans_ozeti_getir', {
      p_panel_id: testPaneli.panel_id,
      p_donem_gun: 30,
    });
    const temizObj = Array.isArray(temizOzet) ? temizOzet[0] : temizOzet;
    const kalanHareketler = Array.isArray(temizObj?.son_hareketler) ? temizObj.son_hareketler : [];
    if (kalanHareketler.some((h) => h.id === gelirId || h.id === giderId)) {
      throw new Error('Test finans hareketleri temizlik sonrasi ozette kaldi!');
    }
  }
});

// 4) Ozel (izole) kart (create_isolated_card_v2) -> B'den gizli -> temizle
await adim('4. Ozel (izole) kart olustur -> B gizliligi dogrula -> temizle', async () => {
  let cardId = null;
  const title = `[E2E-TEST] Izole Kart ${Date.now()}`;

  const { data: baglar, error: bagErr } = await istemciA
    .from('personal_connections')
    .select('requester_id, addressee_id, relation_type, status')
    .eq('status', 'accepted');
  if (bagErr) hataFirlat('personal_connections okunamadi', bagErr);

  const digerHedefler = (baglar || [])
    .map((b) => (b.requester_id === userA.id ? b.addressee_id : b.requester_id))
    .filter((id) => id && id !== userA.id && id !== userB.id);

  const hedefListe = digerHedefler.length > 0 ? [digerHedefler[0]] : [];

  try {
    const { data, error } = await istemciA.rpc('create_isolated_card_v2', {
      p_template: 'custom_group',
      p_title: title,
      p_content: { not: 'E2E izole gizlilik testi' },
      p_target_member_ids: hedefListe,
      p_kapanis: 'tekil',
      p_tutar: null,
      p_acil_mi: false,
    });
    if (error) hataFirlat('create_isolated_card_v2', error);
    cardId = typeof data === 'string' ? data : data?.id ?? data?.card_id;
    if (!cardId) throw new Error('Izole kart ID donmedi.');

    const { data: aSatir, error: aErr } = await istemciA
      .from('private_cards')
      .select('id, title')
      .eq('id', cardId)
      .single();
    if (aErr || !aSatir) hataFirlat('A hesabi izole karti okuyamadi', aErr || 'Bulunamadi');

    const { data: bSatir, error: bErr } = await istemciB
      .from('private_cards')
      .select('id')
      .eq('id', cardId);
    if (bErr) hataFirlat('B gizlilik sorgusu hatasi', bErr);
    if (bSatir && bSatir.length > 0) {
      throw new Error(`GIZLILIK IHLALI: B hesabi yetkisiz izole karti (${cardId}) gorebildi!`);
    }

    return `izole=${cardId.slice(0, 8)}, B=0 satir`;
  } finally {
    if (cardId) {
      const { error: silErr } = await istemciA.rpc('delete_private_card', {
        p_card_id: cardId,
      });
      if (silErr) hataFirlat('delete_private_card', silErr);
      const { data: kalanSatir } = await istemciA
        .from('private_cards')
        .select('id')
        .eq('id', cardId);
      if (kalanSatir && kalanSatir.length > 0) {
        throw new Error(`Izole test karti silinemedi (${cardId})`);
      }
    }
  }
});

// 5) Panel uyesi unvan/rozet guncelle -> eski haline dondur
await adim('5. Panel uyesi unvan/rozet guncelle -> eski haline dondur', async () => {
  const { data: uyeler, error: uyeErr } = await istemciA.rpc('panel_uyelerini_getir', {
    p_panel_id: testPaneli.panel_id,
  });
  if (uyeErr) hataFirlat('panel_uyelerini_getir', uyeErr);
  const ben = (Array.isArray(uyeler) ? uyeler : []).find(
    (u) => u.ben_mi || u.kullanici_id === profilA.id
  );
  if (!ben) throw new Error('Panelde A uyesi bulunamadi.');

  const eskiUnvan = ben.ozel_unvan ?? null;
  const eskiRenk = ben.unvan_rengi || 'slate';
  const geciciUnvan = 'E2E Test Unvan';
  const geciciRenk = eskiRenk === 'emerald' ? 'violet' : 'emerald';

  try {
    const { error: guncErr } = await istemciA.rpc('uye_unvan_guncelle', {
      p_panel_id: testPaneli.panel_id,
      p_hedef_kullanici_id: ben.kullanici_id,
      p_ozel_unvan: geciciUnvan,
      p_unvan_rengi: geciciRenk,
    });
    if (guncErr) hataFirlat('uye_unvan_guncelle (gecici)', guncErr);

    const { data: guncelUyeler, error: okuErr } = await istemciA.rpc('panel_uyelerini_getir', {
      p_panel_id: testPaneli.panel_id,
    });
    if (okuErr) hataFirlat('panel_uyelerini_getir (dogrulama)', okuErr);
    const guncelBen = (Array.isArray(guncelUyeler) ? guncelUyeler : []).find(
      (u) => u.kullanici_id === ben.kullanici_id
    );
    if (guncelBen?.ozel_unvan !== geciciUnvan || guncelBen?.unvan_rengi !== geciciRenk) {
      throw new Error(
        `Gecici unvan/renk eslesmedi (beklenen=${geciciUnvan}/${geciciRenk}, gelen=${guncelBen?.ozel_unvan ?? 'null'}/${guncelBen?.unvan_rengi ?? 'null'}).`
      );
    }

    return `${geciciUnvan} (${geciciRenk}) -> eski haline donduruldu`;
  } finally {
    const { error: geriErr } = await istemciA.rpc('uye_unvan_guncelle', {
      p_panel_id: testPaneli.panel_id,
      p_hedef_kullanici_id: ben.kullanici_id,
      p_ozel_unvan: eskiUnvan,
      p_unvan_rengi: eskiRenk,
    });
    if (geriErr) {
      throw new Error(`Unvan eski haline dondurulemedi: ${hamHataMetni(geriErr)}`);
    }
  }
});

// 6) Vadeli alacak olustur -> bekleyende dogrula -> tahsil et (kasaya isle) -> temizle
await adim('6. Vadeli alacak olustur -> bekleyende dogrula -> tahsil et (kasaya isle) -> temizle', async () => {
  let vadeliId = null;
  const vadeTarihi = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  try {
    const { data: ekleSonuc, error: ekleErr } = await istemciA.rpc('finans_hareketi_ekle', {
      p_panel_id: testPaneli.panel_id,
      p_yon: 'gelir',
      p_tutar: 750,
      p_kategori: 'Satış / Tahsilat',
      p_odeme_kanali: 'havale_eft',
      p_kart_id: null,
      p_aciklama: '[E2E-TEST] Vadeli Alacak',
      p_para_birimi: 'TRY',
      p_istemci_islem_id: crypto.randomUUID(),
      p_muhatap: 'E2E Vadeli Cari',
      p_belge_yolu: null,
      p_durum: 'bekliyor',
      p_vade_tarihi: vadeTarihi,
    });
    if (ekleErr) hataFirlat('finans_hareketi_ekle (vadeli)', ekleErr);
    vadeliId = ekleSonuc?.id ?? null;
    if (!vadeliId) throw new Error('Vadeli hareket ID donmedi.');

    const { data: ozet1, error: ozet1Err } = await istemciA.rpc('kurumsal_finans_ozeti_getir', {
      p_panel_id: testPaneli.panel_id,
      p_donem_gun: 30,
    });
    if (ozet1Err) hataFirlat('kurumsal_finans_ozeti_getir (bekleyen)', ozet1Err);
    const ozet1Obj = Array.isArray(ozet1) ? ozet1[0] : ozet1;
    const bekleyenler1 = Array.isArray(ozet1Obj?.bekleyen_hareketler) ? ozet1Obj.bekleyen_hareketler : [];
    if (!bekleyenler1.some((h) => h.id === vadeliId)) {
      throw new Error(`Vadeli alacak bekleyen_hareketler icinde gorunmedi (${vadeliId})`);
    }

    const { error: tahsilErr } = await istemciA.rpc('finans_hareketi_tahsil_et', {
      p_hareket_id: vadeliId,
      p_odeme_kanali: 'havale_eft',
    });
    if (tahsilErr) hataFirlat('finans_hareketi_tahsil_et', tahsilErr);

    const { data: ozet2, error: ozet2Err } = await istemciA.rpc('kurumsal_finans_ozeti_getir', {
      p_panel_id: testPaneli.panel_id,
      p_donem_gun: 30,
    });
    if (ozet2Err) hataFirlat('kurumsal_finans_ozeti_getir (tahsil sonrasi)', ozet2Err);
    const ozet2Obj = Array.isArray(ozet2) ? ozet2[0] : ozet2;
    const bekleyenler2 = Array.isArray(ozet2Obj?.bekleyen_hareketler) ? ozet2Obj.bekleyen_hareketler : [];
    const sonHareketler2 = Array.isArray(ozet2Obj?.son_hareketler) ? ozet2Obj.son_hareketler : [];

    if (bekleyenler2.some((h) => h.id === vadeliId)) {
      throw new Error(`Tahsil edilen kayit hala bekleyen_hareketler icinde (${vadeliId})`);
    }
    const kasadakiKayit = sonHareketler2.find((h) => h.id === vadeliId);
    if (!kasadakiKayit || kasadakiKayit.durum !== 'gerceklesti') {
      throw new Error(`Tahsil edilen kayit son_hareketler icinde durum='gerceklesti' olarak gorunmedi.`);
    }

    return `vadeli=${vadeliId.slice(0, 8)}, vade=${vadeTarihi}, tahsil=gerceklesti`;
  } finally {
    if (vadeliId) {
      await testKaydiTemizle('finans_hareketleri', vadeliId);
      const { data: kalanSatir } = await istemciA
        .from('finans_hareketleri')
        .select('id')
        .eq('id', vadeliId);
      if (kalanSatir && kalanSatir.length > 0) {
        throw new Error(`Vadeli test kaydi temizlik sonrasi hala duruyor (${vadeliId})`);
      }
    }
  }
});

// 7) Bireysel cember baglantisi (A <-> B) cift yonlu gorunurluk ve davet dogrulamasi
await adim('7. Bireysel cember baglantisi (A <-> B) olustur -> hem A hem B tarafinda gorundugunu dogrula -> temizle', async () => {
  let geciciInviteId = null;
  let geciciConnId = null;

  try {
    const { data: mevcutBaglar, error: bagSorguErr } = await istemciA
      .from('personal_connections')
      .select('id, requester_id, addressee_id, relation_type, status')
      .or(
        `and(requester_id.eq.${userA.id},addressee_id.eq.${userB.id}),and(requester_id.eq.${userB.id},addressee_id.eq.${userA.id})`
      );
    if (bagSorguErr) hataFirlat('personal_connections mevcut kontrol', bagSorguErr);

    const mevcutKabul = (mevcutBaglar || []).find((b) => b.status === 'accepted');

    if (mevcutKabul) {
      // Mevcut gercek baglantiya dokunmadan A ve B tarafinda cift yonlu SELECT + isim RPC dogrula
      const [{ data: aBag, error: aBagErr }, { data: bBag, error: bBagErr }] =
        await Promise.all([
          istemciA
            .from('personal_connections')
            .select('id, status')
            .eq('id', mevcutKabul.id)
            .single(),
          istemciB
            .from('personal_connections')
            .select('id, status')
            .eq('id', mevcutKabul.id)
            .single(),
        ]);
      if (aBagErr || !aBag) hataFirlat('A tarafinda cember baglantisi okunamadi', aBagErr || 'Bos');
      if (bBagErr || !bBag) hataFirlat('B tarafinda cember baglantisi okunamadi', bBagErr || 'Bos');

      const [{ data: aAdlar, error: aAdErr }, { data: bAdlar, error: bAdErr }] =
        await Promise.all([
          istemciA.rpc('get_connected_user_names', { p_auth_user_ids: [userB.id] }),
          istemciB.rpc('get_connected_user_names', { p_auth_user_ids: [userA.id] }),
        ]);
      if (aAdErr) hataFirlat('A get_connected_user_names', aAdErr);
      if (bAdErr) hataFirlat('B get_connected_user_names', bAdErr);

      const aBAd = (Array.isArray(aAdlar) ? aAdlar : []).find((r) => r.auth_user_id === userB.id);
      const bAAd = (Array.isArray(bAdlar) ? bAdlar : []).find((r) => r.auth_user_id === userA.id);
      if (!aBAd?.ad_soyad || !bAAd?.ad_soyad) {
        throw new Error('Cift yonlu ad cozumlemesi eksik kaldi.');
      }

      // Ayrica izole davet olustur -> B tarafinda onizle -> iptal ederek temizle
      const { data: inv, error: invErr } = await istemciA.rpc('create_personal_invite', {
        p_relation_type: 'close_friend',
        p_expires_minutes: 15,
        p_note: '[E2E-TEST] Cember',
      });
      if (invErr) hataFirlat('create_personal_invite', invErr);
      const invKayit = Array.isArray(inv) ? inv[0] : inv;
      geciciInviteId = invKayit?.id ?? null;
      const invCode = invKayit?.invite_code;
      if (!geciciInviteId || !invCode) throw new Error('Davet ID/kodu donmedi.');

      const { data: preview, error: prevErr } = await istemciB.rpc('preview_personal_invite', {
        p_invite_code: invCode,
      });
      if (prevErr) hataFirlat('B preview_personal_invite', prevErr);
      const prevKayit = Array.isArray(preview) ? preview[0] : preview;
      if (!prevKayit || prevKayit.invite_code !== invCode) {
        throw new Error('B tarafi A davetini onizleyemedi.');
      }

      return `mevcut=${mevcutKabul.id.slice(0, 8)} (A<->B cift yonlu + davet onizleme=${invCode})`;
    }

    // Mevcut baglanti yoksa gecici baglanti kur -> A ve B dogrula -> temizle
    const { data: inv, error: invErr } = await istemciA.rpc('create_personal_invite', {
      p_relation_type: 'close_friend',
      p_expires_minutes: 15,
      p_note: '[E2E-TEST] Cember',
    });
    if (invErr) hataFirlat('create_personal_invite', invErr);
    const invKayit = Array.isArray(inv) ? inv[0] : inv;
    geciciInviteId = invKayit?.id ?? null;
    const invCode = invKayit?.invite_code;
    if (!geciciInviteId || !invCode) throw new Error('Davet ID/kodu donmedi.');

    const { data: redeem, error: redeemErr } = await istemciB.rpc('redeem_personal_invite', {
      p_invite_code: invCode,
    });
    if (redeemErr) hataFirlat('redeem_personal_invite', redeemErr);
    const redeemKayit = Array.isArray(redeem) ? redeem[0] : redeem;
    geciciConnId = redeemKayit?.connection_id ?? null;
    if (!geciciConnId) throw new Error('Baglanti ID donmedi.');

    const { error: onayErr } = await istemciA
      .from('personal_connections')
      .update({ status: 'accepted' })
      .eq('id', geciciConnId)
      .eq('addressee_id', userA.id);
    if (onayErr) hataFirlat('A baglanti onayi', onayErr);

    const [{ data: aBag }, { data: bBag }] = await Promise.all([
      istemciA.from('personal_connections').select('id, status').eq('id', geciciConnId).single(),
      istemciB.from('personal_connections').select('id, status').eq('id', geciciConnId).single(),
    ]);
    if (aBag?.status !== 'accepted' || bBag?.status !== 'accepted') {
      throw new Error('Baglanti her iki tarafta accepted olarak gorunmedi.');
    }

    return `yeni=${geciciConnId.slice(0, 8)} (A<->B accepted dogrulandi)`;
  } finally {
    if (geciciConnId) {
      const { error: silErr } = await istemciA
        .from('personal_connections')
        .delete()
        .eq('id', geciciConnId);
      if (silErr) {
        throw new Error(`Gecici cember baglantisi silinemedi: ${hamHataMetni(silErr)}`);
      }
      geciciInviteId = null;
    }
    if (geciciInviteId) {
      const { error: iptalErr } = await istemciA.rpc('revoke_personal_invite', {
        p_invite_id: geciciInviteId,
      });
      if (iptalErr) {
        throw new Error(`Gecici davet iptal edilemedi: ${hamHataMetni(iptalErr)}`);
      }
    }
  }
});

// 8) Zorunlu görselli + çoklu kişili kart -> görselsiz engel -> revize -> yeni görsel -> 1 kişi onayla -> temizle
await adim(
  '8. Zorunlu gorselli + coklu kisili kart olustur -> gorselsiz engel -> revize -> yeni gorsel -> 1 kisi onayla -> temizle',
  async () => {
    let kartId = null;
    try {
      const { data: kulB, error: kulBErr } = await istemciB
        .from('kullanicilar')
        .select('id, ad_soyad')
        .eq('auth_user_id', userB.id)
        .eq('aktif_mi', true)
        .limit(1)
        .single();
      if (kulBErr || !kulB?.id) {
        hataFirlat('B kullanici profili alinamadi', kulBErr || 'Bos sonuc');
      }

      const { data: olusturSonuc, error: olusturErr } = await istemciA.rpc(
        'evrensel_kart_olustur',
        {
          p_panel_id: testPaneli.panel_id,
          p_baslik: `[E2E-TEST] Coklu Zorunlu Gorsel ${Date.now()}`,
          p_arketip: 'surec_gorev',
          p_kapanis: 'tekil',
          p_mali_kritik: false,
          p_aciklama: 'E2E paket 17 test',
          p_hedef_kullanici_id: kulB.id,
          p_gorsel_zorunlu: true,
          p_kapanis_modu: 'herkes_ayri',
          p_katilimcilar: [
            { kullanici_id: kulB.id, katilim_tipi: 'onayci', sira_no: 1 },
            { kullanici_id: profilA.id, katilim_tipi: 'onayci', sira_no: 2 },
          ],
          p_istemci_islem_id: crypto.randomUUID(),
        }
      );
      if (olusturErr) hataFirlat('evrensel_kart_olustur (paket17)', olusturErr);
      kartId =
        typeof olusturSonuc === 'string'
          ? olusturSonuc
          : olusturSonuc?.id ?? olusturSonuc?.kart_id;
      if (!kartId) throw new Error('kartId donmedi.');

      // 1) B görselsiz teslim_et denesin -> engellenmeli
      const { error: gorselsizErr } = await istemciB.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'teslim_et',
      });
      if (!gorselsizErr) {
        throw new Error('Gorselsiz teslim_et engellenmedi.');
      }

      // 2) B görsel kaydı eklesin ve teslim_et yapsın
      const { error: ek1Err } = await istemciB.rpc('kart_eki_kaydet', {
        p_kart_id: kartId,
        p_ek_tipi: 'foto',
        p_dosya_yolu: `e2e/${kartId}/tur0.jpg`,
        p_dosya_boyutu: 1024,
        p_mime_tipi: 'image/jpeg',
        p_kvkk_onayli: true,
        p_sansur_uygulandi: false,
        p_saklama_gun: 30,
      });
      if (ek1Err) hataFirlat('kart_eki_kaydet (tur 0)', ek1Err);

      const { error: teslim1Err } = await istemciB.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'teslim_et',
      });
      if (teslim1Err) hataFirlat('teslim_et (tur 0)', teslim1Err);

      // Katılımcı ID'sini oku
      const { data: katList, error: katErr } = await istemciA
        .from('kart_katilimcilari')
        .select('id, kullanici_id, durum')
        .eq('kart_id', kartId);
      if (katErr) hataFirlat('kart_katilimcilari okuma', katErr);
      const katB = (katList || []).find((k) => k.kullanici_id === kulB.id);
      if (!katB?.id) throw new Error('B katilimci satiri bulunamadi.');

      // 3) A revize istesin
      const { error: revErr } = await istemciA.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'revize_iste',
        p_hedef_katilimci_id: katB.id,
        p_not: '[E2E-TEST] Yeni fotograf gerekli',
      });
      if (revErr) hataFirlat('revize_iste', revErr);

      // 4) B yeni görsel eklemeden tekrar teslim_et denesin -> engellenmeli
      const { error: eskiGorselErr } = await istemciB.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'teslim_et',
      });
      if (!eskiGorselErr) {
        throw new Error('Revize sonrasi yeni gorselsiz teslim_et engellenmedi.');
      }

      // 5) B yeni görsel ekleyip tekrar teslim_et yapsın
      const { error: ek2Err } = await istemciB.rpc('kart_eki_kaydet', {
        p_kart_id: kartId,
        p_ek_tipi: 'foto',
        p_dosya_yolu: `e2e/${kartId}/tur1.jpg`,
        p_dosya_boyutu: 2048,
        p_mime_tipi: 'image/jpeg',
        p_kvkk_onayli: true,
        p_sansur_uygulandi: false,
        p_saklama_gun: 30,
      });
      if (ek2Err) hataFirlat('kart_eki_kaydet (tur 1)', ek2Err);

      const { error: teslim2Err } = await istemciB.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'teslim_et',
      });
      if (teslim2Err) hataFirlat('teslim_et (tur 1)', teslim2Err);

      // 6) A yalnızca B'yi onaylasın -> B tamamlandi, A ve kart açık kalmalı
      const { error: onaylaBErr } = await istemciA.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'kisi_onayla',
        p_hedef_katilimci_id: katB.id,
      });
      if (onaylaBErr) hataFirlat('kisi_onayla (B)', onaylaBErr);

      const [{ data: sonKart }, { data: sonKatlar }] = await Promise.all([
        istemciA.from('kartlar').select('id, durum').eq('id', kartId).single(),
        istemciA
          .from('kart_katilimcilari')
          .select('id, kullanici_id, durum')
          .eq('kart_id', kartId),
      ]);
      const sonKatB = (sonKatlar || []).find((k) => k.kullanici_id === kulB.id);
      const sonKatA = (sonKatlar || []).find((k) => k.kullanici_id === profilA.id);
      if (sonKatB?.durum !== 'tamamlandi') {
        throw new Error(`B katilimci tamamlandi olmadi (${sonKatB?.durum})`);
      }
      if (sonKatA?.durum === 'tamamlandi' || sonKart?.durum === 'tamamlandi') {
        throw new Error('Diger katilimci veya ana kart erken kapandi.');
      }

      return `kart=${kartId.slice(0, 8)} (gorsel engel + revize + 1/2 kisi onayi OK)`;
    } finally {
      if (kartId) {
        await testKaydiTemizle('kartlar', kartId);
        const { data: kalanSatir } = await istemciA
          .from('kartlar')
          .select('id')
          .eq('id', kartId);
        if (kalanSatir && kalanSatir.length > 0) {
          throw new Error(`Paket 17 test karti temizlenemedi (${kartId})`);
        }
      }
    }
  }
);

// 9) Duyuru (Gördüm Yeterli) çoklu kişili kart -> 1. kişi gördü (1/2 açık) -> 2. kişi gördü (otomatik kapandı) -> temizle
await adim(
  '9. Duyuru (Gordum Yeterli) coklu kisili kart olustur -> 1. kisi gordum -> 2. kisi gordum -> otomatik kapanis -> temizle',
  async () => {
    let kartId = null;
    try {
      const { data: kulB, error: kulBErr } = await istemciB
        .from('kullanicilar')
        .select('id, ad_soyad')
        .eq('auth_user_id', userB.id)
        .eq('aktif_mi', true)
        .limit(1)
        .single();
      if (kulB?.id == null || kulBErr) {
        hataFirlat('B kullanici profili alinamadi', kulBErr || 'Bos sonuc');
      }

      const { data: olusturSonuc, error: olusturErr } = await istemciA.rpc(
        'evrensel_kart_olustur',
        {
          p_panel_id: testPaneli.panel_id,
          p_baslik: `[E2E-TEST] Duyuru Modu ${Date.now()}`,
          p_arketip: 'surec_gorev',
          p_kapanis: 'tekil',
          p_mali_kritik: false,
          p_aciklama: 'E2E paket 18 duyuru testi',
          p_hedef_kullanici_id: kulB.id,
          p_duyuru_modu: true,
          p_katilimcilar: [
            { kullanici_id: kulB.id, katilim_tipi: 'onayci', sira_no: 1 },
            { kullanici_id: profilA.id, katilim_tipi: 'onayci', sira_no: 2 },
          ],
          p_istemci_islem_id: crypto.randomUUID(),
        }
      );
      if (olusturErr) hataFirlat('evrensel_kart_olustur (duyuru)', olusturErr);
      kartId =
        typeof olusturSonuc === 'string'
          ? olusturSonuc
          : olusturSonuc?.id ?? olusturSonuc?.kart_id;
      if (!kartId) throw new Error('kartId donmedi.');

      // 1) B "gordum" desin -> B tamamlandi olmali, ana kart acik kalmali (1/2)
      const { error: gordumBErr } = await istemciB.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'gordum',
      });
      if (gordumBErr) hataFirlat('gordum (B)', gordumBErr);

      const [{ data: araKart }, { data: araKatlar }] = await Promise.all([
        istemciA.from('kartlar').select('id, durum, duyuru_modu').eq('id', kartId).single(),
        istemciA
          .from('kart_katilimcilari')
          .select('id, kullanici_id, durum')
          .eq('kart_id', kartId),
      ]);
      const araKatB = (araKatlar || []).find((k) => k.kullanici_id === kulB.id);
      const araKatA = (araKatlar || []).find((k) => k.kullanici_id === profilA.id);
      if (!araKart?.duyuru_modu) throw new Error('duyuru_modu true kaydedilmedi.');
      if (araKatB?.durum !== 'tamamlandi') {
        throw new Error(`B gordum sonrasi tamamlandi olmadi (${araKatB?.durum})`);
      }
      if (araKatA?.durum === 'tamamlandi' || araKart?.durum === 'tamamlandi') {
        throw new Error('1/2 gordu asamasinda ana kart erken kapandi.');
      }

      // 2) A "gordum" desin -> ana kart otomatik tamamlandi olmali
      const { error: gordumAErr } = await istemciA.rpc('kart_aksiyon_isle', {
        p_kart_id: kartId,
        p_aksiyon: 'gordum',
      });
      if (gordumAErr) hataFirlat('gordum (A)', gordumAErr);

      const { data: sonKart, error: sonErr } = await istemciA
        .from('kartlar')
        .select('id, durum')
        .eq('id', kartId)
        .single();
      if (sonErr) hataFirlat('Son duyuru karti okuma', sonErr);
      if (sonKart?.durum !== 'tamamlandi') {
        throw new Error(`2/2 gordu sonrasi ana kart kapanmadi (${sonKart?.durum})`);
      }

      return `kart=${kartId.slice(0, 8)} (1/2 acik -> 2/2 otomatik tamamlandi OK)`;
    } finally {
      if (kartId) {
        await testKaydiTemizle('kartlar', kartId);
        const { data: kalanSatir } = await istemciA
          .from('kartlar')
          .select('id')
          .eq('id', kartId);
        if (kalanSatir && kalanSatir.length > 0) {
          throw new Error(`Paket 18 duyuru test karti temizlenemedi (${kartId})`);
        }
      }
    }
  }
);

// 10) Kopru talebi gonder -> direkt aktif OLMADIGINI ('beklemede') dogrula -> onayla -> aktif oldugunu dogrula -> davet-yonlendir HTTPS 302 yonlendirmesini dogrula -> temizle
await adim(
  '10. Kopru onay akisi (beklemede -> aktif) ve davet-yonlendir HTTPS 302 yonlendirmesi',
  async () => {
    // 1) davet-yonlendir Edge Function HTTP 302 kontrolu
    const efUrl = `${SUPABASE_URL}/functions/v1/davet-yonlendir?tip=kisi&kod=KIS-E2E99`;
    const efYanit = await fetch(efUrl, { redirect: 'manual' });
    const efKonum = efYanit.headers.get('location') || '';
    if (efYanit.status !== 302 || efKonum !== 'aksiyonagi://kisi-davet/KIS-E2E99') {
      throw new Error(`davet-yonlendir beklenen 302 donmedi (status=${efYanit.status}, location=${efKonum})`);
    }

    // 2) Uygun iki kurumsal panel bul (aralarinda aktif/bekleyen kopru olmayan)
    const [{ data: aPaneller, error: aPErr }, { data: bPaneller, error: bPErr }] = await Promise.all([
      istemciA.rpc('aktif_baglamlarimi_getir'),
      istemciB.rpc('aktif_baglamlarimi_getir'),
    ]);
    if (aPErr) hataFirlat('aktif_baglamlarimi_getir (A)', aPErr);
    if (bPErr) hataFirlat('aktif_baglamlarimi_getir (B)', bPErr);

    const aKurumsal = (Array.isArray(aPaneller) ? aPaneller : [])
      .filter((p) => p.panel_tipi !== 'kisisel' && (p.rol === 'sahip' || p.rol === 'yedek_sahip'))
      .map((p) => ({ id: p.panel_id, ad: p.panel_adi }));
    const bKurumsal = (Array.isArray(bPaneller) ? bPaneller : [])
      .filter((p) => p.panel_tipi !== 'kisisel' && (p.rol === 'sahip' || p.rol === 'yedek_sahip'))
      .map((p) => ({ id: p.panel_id, ad: p.panel_adi }));
    if (aKurumsal.length === 0) {
      throw new Error('A kullanicisinin yonetici oldugu kurumsal panel bulunamadi.');
    }

    const tumAdayHedefler = [
      ...aKurumsal.map((p) => ({ ...p, onayIstemci: istemciA })),
      ...bKurumsal.map((p) => ({ ...p, onayIstemci: istemciB })),
    ];
    const { data: tumMevcutKopruler } = await istemciA
      .from('panel_kopruleri')
      .select('kaynak_panel_id, hedef_panel_id, durum')
      .in('durum', ['aktif', 'beklemede']);

    const mesgulCiftler = new Set();
    for (const k of tumMevcutKopruler || []) {
      mesgulCiftler.add(`${k.kaynak_panel_id}:${k.hedef_panel_id}`);
      mesgulCiftler.add(`${k.hedef_panel_id}:${k.kaynak_panel_id}`);
    }

    let kaynakPanel = null;
    let hedefPanel = null;
    let onayIstemci = istemciA;
    let geciciGeriAcilanId = null;

    for (const k of aKurumsal) {
      const uygun = tumAdayHedefler.find(
        (h) => h.id !== k.id && !mesgulCiftler.has(`${k.id}:${h.id}`)
      );
      if (uygun) {
        kaynakPanel = k;
        hedefPanel = uygun;
        onayIstemci = uygun.onayIstemci;
        break;
      }
    }

    if (!kaynakPanel || !hedefPanel) {
      const { data: arsivler, error: arsivErr } = await istemciA.rpc('arsiv_panellerimi_getir');
      if (arsivErr) hataFirlat('arsiv_panellerimi_getir', arsivErr);
      const adayArsiv = (Array.isArray(arsivler) ? arsivler : []).find(
        (p) =>
          p.tip !== 'kisisel' &&
          p.id !== aKurumsal[0].id &&
          !mesgulCiftler.has(`${aKurumsal[0].id}:${p.id}`)
      );
      if (adayArsiv) {
        const { error: acErr } = await istemciA.rpc('panel_yasam_dongusu_islem', {
          p_panel_id: adayArsiv.id,
          p_islem: 'geri_ac',
          p_gerekce: '[E2E-TEST] Kopru testi icin gecici acilis',
        });
        if (acErr) hataFirlat('panel_yasam_dongusu_islem (geri_ac)', acErr);
        geciciGeriAcilanId = adayArsiv.id;
        kaynakPanel = aKurumsal[0];
        hedefPanel = { id: adayArsiv.id, ad: adayArsiv.ad };
        onayIstemci = istemciA;
      }
    }

    if (!kaynakPanel || !hedefPanel) {
      throw new Error('Kopru testi icin bos kurumsal hedef panel cifti bulunamadi.');
    }

    let kopruId = null;
    try {
      const { data: talepSonuc, error: talepErr } = await istemciA.rpc('panel_koprusu_talep_et', {
        p_kaynak_panel_id: kaynakPanel.id,
        p_hedef_panel_id: hedefPanel.id,
        p_kopru_tipi: 'hiyerarsik',
        p_aciklama: '[E2E-TEST] Paket 20B Kopru Onay Testi',
      });
      if (talepErr) hataFirlat('panel_koprusu_talep_et', talepErr);

      kopruId = talepSonuc?.kopru_id ?? null;
      if (!kopruId) throw new Error('kopru_id donmedi.');
      if (talepSonuc?.durum !== 'beklemede') {
        throw new Error(`Kopru talebi beklemede acilmaliydi, gelen durum: ${talepSonuc?.durum}`);
      }

      const { data: araSatir, error: araErr } = await istemciA
        .from('panel_kopruleri')
        .select('id, durum')
        .eq('id', kopruId)
        .single();
      if (araErr) hataFirlat('Kopru ara okuma', araErr);
      if (araSatir?.durum !== 'beklemede') {
        throw new Error(`DB durumu beklemede degil: ${araSatir?.durum}`);
      }

      const { error: onayErr } = await onayIstemci.rpc('panel_koprusu_yanitla', {
        p_kopru_id: kopruId,
        p_karar: 'aktif',
      });
      if (onayErr) hataFirlat('panel_koprusu_yanitla (aktif)', onayErr);

      const { data: sonSatir, error: sonErr } = await istemciA
        .from('panel_kopruleri')
        .select('id, durum')
        .eq('id', kopruId)
        .single();
      if (sonErr) hataFirlat('Kopru son okuma', sonErr);
      if (sonSatir?.durum !== 'aktif') {
        throw new Error(`Onay sonrasi durum aktif olmadi: ${sonSatir?.durum}`);
      }

      const { data: altPaneller, error: altErr } = await istemciA.rpc(
        'hiyerarsik_alt_panellerimi_getir',
        { p_ust_panel_id: kaynakPanel.id }
      );
      if (altErr) hataFirlat('hiyerarsik_alt_panellerimi_getir', altErr);
      const altListesi = Array.isArray(altPaneller) ? altPaneller : [];
      if (!altListesi.some((a) => a.id === hedefPanel.id)) {
        throw new Error('Onaylanan hiyerarsik alt panel listede gorunmedi.');
      }

      return `kopru=${kopruId.slice(0, 8)} (beklemede -> aktif -> hiyerarsi OK) + EF 302 OK`;
    } finally {
      if (kopruId) {
        await istemciA.rpc('panel_koprusu_yanitla', {
          p_kopru_id: kopruId,
          p_karar: 'sonlandirildi',
        });
      }
      if (geciciGeriAcilanId) {
        await istemciA.rpc('panel_yasam_dongusu_islem', {
          p_panel_id: geciciGeriAcilanId,
          p_islem: 'arsivle',
          p_gerekce: '[E2E-TEST] Kopru testi temizligi',
        });
      }
    }
  }
);

// 11) Bumerang takipli + varlik etiketli kart olustur -> sablon kaydet & listele -> kart erteleme/takip RPC'lerini dogrula -> temizle
await adim(
  '11. Bumerang takipli + varlik etiketli kart, sablon ve erteleme RPC dogrulamasi',
  async () => {
    let kartId = null;
    let sablonId = null;
    try {
      const takipTarihi = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      const erteleTarihi = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

      const { data: olusturSonuc, error: olusturErr } = await istemciA.rpc('evrensel_kart_olustur', {
        p_panel_id: testPaneli.panel_id,
        p_baslik: '[E2E-TEST] Paket 21A Bumerang & Varlik Karti',
        p_arketip: 'varlik_dongu',
        p_kapanis: 'tekil',
        p_mali_kritik: false,
        p_aciklama: 'E2E paket 21A test',
        p_ozel_alanlar: { alt_tur: 'bakim_dongusu', alt_tur_etiket: 'Bakım Döngüsü' },
        p_hedef_kullanici_id: profilA.id,
        p_sonraki_takip_tarihi: takipTarihi,
        p_sonraki_takip_notu: '90 gun sonra filtre kontrolu',
        p_varlik_etiketi: '27 E2E 21A',
        p_istemci_islem_id: crypto.randomUUID(),
      });
      if (olusturErr) hataFirlat('evrensel_kart_olustur (21A)', olusturErr);
      kartId = typeof olusturSonuc === 'string' ? olusturSonuc : olusturSonuc?.id ?? olusturSonuc?.kart_id;
      if (!kartId) throw new Error('kartId donmedi.');

      const { data: okunan, error: okuErr } = await istemciA
        .from('kartlar')
        .select('id, varlik_etiketi, sonraki_takip_durumu, sonraki_takip_notu')
        .eq('id', kartId)
        .single();
      if (okuErr) hataFirlat('kart okuma (21A)', okuErr);
      if (okunan?.varlik_etiketi !== '27 E2E 21A' || okunan?.sonraki_takip_durumu !== 'planlandi') {
        throw new Error(`Varlik/bumerang alanlari eksik: ${JSON.stringify(okunan)}`);
      }

      const { data: ertSonuc, error: ertErr } = await istemciA.rpc('kart_hatirlatma_ertele', {
        p_kart_id: kartId,
        p_hatirlatma_tarihi: erteleTarihi,
      });
      if (ertErr) hataFirlat('kart_hatirlatma_ertele', ertErr);
      if (!ertSonuc?.ok) throw new Error('kart_hatirlatma_ertele ok=false');

      const { data: takipSonuc, error: takipErr } = await istemciA.rpc('kart_sonraki_takip_guncelle', {
        p_kart_id: kartId,
        p_tarih: takipTarihi,
        p_not: 'Guncel takip notu',
        p_durum: 'yeni_kart_acildi',
      });
      if (takipErr) hataFirlat('kart_sonraki_takip_guncelle', takipErr);
      if (takipSonuc?.sonraki_takip_durumu !== 'yeni_kart_acildi') {
        throw new Error(`Takip durumu guncellenmedi: ${takipSonuc?.sonraki_takip_durumu}`);
      }

      const { data: sablonSonuc, error: sablonErr } = await istemciA.rpc('kart_sablonu_kaydet', {
        p_kapsam: 'kurumsal',
        p_panel_id: testPaneli.panel_id,
        p_ad: '[E2E-TEST] Arac Bakim Sablonu',
        p_arketip: 'varlik_dongu',
        p_alt_tur: 'bakim_dongusu',
        p_varsayilan_baslik: 'Periyodik Bakim',
        p_varsayilan_adimlar: ['Yag kontrolu', 'Filtre degisimi'],
        p_gorsel_zorunlu: true,
        p_varsayilan_takip_gun: 90,
      });
      if (sablonErr) hataFirlat('kart_sablonu_kaydet', sablonErr);
      sablonId = sablonSonuc?.id ?? null;
      if (!sablonId) throw new Error('sablonId donmedi.');

      const { data: sablonlar, error: listErr } = await istemciA.rpc('kart_sablonlarimi_getir', {
        p_kapsam: 'kurumsal',
        p_panel_id: testPaneli.panel_id,
      });
      if (listErr) hataFirlat('kart_sablonlarimi_getir', listErr);
      if (!Array.isArray(sablonlar) || !sablonlar.some((s) => s.id === sablonId)) {
        throw new Error('Kaydedilen sablon listede gorunmedi.');
      }

      return `kart=${kartId.slice(0, 8)}, sablon=${sablonId.slice(0, 8)} (bumerang+varlik+ertele+sablon OK)`;
    } finally {
      if (sablonId) {
        await istemciA.rpc('kart_sablonu_sil', { p_sablon_id: sablonId });
      }
      if (kartId) {
        await testKaydiTemizle('kartlar', kartId);
        const { data: kalanSatir } = await istemciA.from('kartlar').select('id').eq('id', kartId);
        if (kalanSatir && kalanSatir.length > 0) {
          throw new Error(`Paket 21A test karti temizlenemedi (${kartId})`);
        }
      }
    }
  }
);

// 12. Misafir web karti olustur -> misafir-kart-api GET -> POST onay -> telefon eslestirme -> temizle
await adim(
  '12. Misafir web karti olustur -> misafir-kart-api GET (goruldu) -> POST (onaylandi) -> telefon eslestirme -> temizle',
  async () => {
    let kartId = null;
    try {
      const { data: olusanId, error: olusturErr } = await istemciA.rpc('evrensel_kart_olustur', {
        p_panel_id: testPaneli.panel_id,
        p_baslik: '[E2E-TEST] Misafir Web Karti',
        p_arketip: 'surec_gorev',
        p_kapanis: 'tekil',
        p_aciklama: 'E2E misafir web karti aciklamasi',
        p_misafir_alici_adi: 'E2E Misafir Musteri',
        p_misafir_alici_telefon: '0555 987 65 43',
      });
      if (olusturErr) hataFirlat('evrensel_kart_olustur (misafir)', olusturErr);
      kartId = typeof olusanId === 'string' ? olusanId : olusanId?.kart_id ?? olusanId?.id;
      if (!kartId) throw new Error('Misafir kart ID donmedi.');

      const { data: kartSatir, error: okuErr } = await istemciA
        .from('kartlar')
        .select('misafir_erisim_kodu, misafir_durum, misafir_alici_telefon')
        .eq('id', kartId)
        .single();
      if (okuErr) hataFirlat('kartlar (misafir oku)', okuErr);
      if (!kartSatir?.misafir_erisim_kodu || kartSatir.misafir_erisim_kodu.length < 24) {
        throw new Error('Gecerli misafir_erisim_kodu uretilmedi.');
      }
      if (kartSatir.misafir_durum !== 'gonderildi') {
        throw new Error(`Beklenen misafir_durum=gonderildi, gelen=${kartSatir.misafir_durum}`);
      }
      if (kartSatir.misafir_alici_telefon !== '5559876543') {
        throw new Error(`Telefon normalize edilmedi: ${kartSatir.misafir_alici_telefon}`);
      }

      const { error: maddeEkleErr } = await istemciA.rpc('kart_alt_maddeleri_ekle', {
        p_kart_id: kartId,
        p_maddeler: ['Web kontrol maddesi 1'],
      });
      if (maddeEkleErr) hataFirlat('kart_alt_maddeleri_ekle (misafir)', maddeEkleErr);

      const apiBase = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/misafir-kart-api`;
      const getYanit = await fetch(
        `${apiBase}?token=${encodeURIComponent(kartSatir.misafir_erisim_kodu)}`
      );
      if (getYanit.status !== 200) {
        const hataGovde = await getYanit.text();
        throw new Error(`misafir-kart-api GET HTTP ${getYanit.status}: ${hataGovde}`);
      }
      const getJson = await getYanit.json();
      if (
        getJson.misafir_durum !== 'goruldu' ||
        getJson.misafir_gorulme_sayisi !== 1 ||
        !Array.isArray(getJson.maddeler) ||
        getJson.maddeler.length === 0 ||
        !getJson.maddeler[0]?.id
      ) {
        throw new Error(`GET yaniti beklenenden farkli: ${JSON.stringify(getJson)}`);
      }

      const hedefMaddeId = getJson.maddeler[0].id;
      const maddePostYanit = await fetch(apiBase, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: kartSatir.misafir_erisim_kodu,
          aksiyon: 'madde_degistir',
          madde_id: hedefMaddeId,
          tamamlandi: true,
        }),
      });
      if (maddePostYanit.status !== 200) {
        const hataGovde = await maddePostYanit.text();
        throw new Error(`misafir-kart-api madde_degistir HTTP ${maddePostYanit.status}: ${hataGovde}`);
      }
      const maddePostJson = await maddePostYanit.json();
      if (!maddePostJson.ok || maddePostJson.tamamlandi !== true) {
        throw new Error(`madde_degistir yaniti yanlis: ${JSON.stringify(maddePostJson)}`);
      }

      const { data: guncelMadde, error: maddeOkuErr } = await istemciA
        .from('kart_alt_maddeleri')
        .select('tamamlandi, tamamlandi_mi')
        .eq('id', hedefMaddeId)
        .single();
      if (maddeOkuErr) hataFirlat('kart_alt_maddeleri (dogrulama)', maddeOkuErr);
      if (!guncelMadde?.tamamlandi || !guncelMadde?.tamamlandi_mi) {
        throw new Error(`DB madde tiklenmedi: ${JSON.stringify(guncelMadde)}`);
      }

      const postYanit = await fetch(apiBase, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: kartSatir.misafir_erisim_kodu,
          aksiyon: 'onayla',
          not: 'E2E Web Onay Notu',
        }),
      });
      if (postYanit.status !== 200) {
        throw new Error(`misafir-kart-api POST HTTP ${postYanit.status}`);
      }
      const postJson = await postYanit.json();
      if (postJson.misafir_durum !== 'onaylandi') {
        throw new Error(`POST onay durumu yanlis: ${JSON.stringify(postJson)}`);
      }

      const { data: onayliSatir, error: onayOkuErr } = await istemciA
        .from('kartlar')
        .select('misafir_durum, misafir_onay_notu')
        .eq('id', kartId)
        .single();
      if (onayOkuErr) hataFirlat('kartlar (onay oku)', onayOkuErr);
      if (
        onayliSatir?.misafir_durum !== 'onaylandi' ||
        onayliSatir?.misafir_onay_notu !== 'E2E Web Onay Notu'
      ) {
        throw new Error(`DB onay durumu guncellenmedi: ${JSON.stringify(onayliSatir)}`);
      }

      const { data: eslesmeSonuc, error: eslesmeErr } = await istemciA.rpc(
        'misafir_gecmis_kartlarimi_eslestir'
      );
      if (eslesmeErr) hataFirlat('misafir_gecmis_kartlarimi_eslestir', eslesmeErr);
      if (typeof eslesmeSonuc?.eslesen_adet !== 'number') {
        throw new Error('misafir_gecmis_kartlarimi_eslestir gecersiz yanit dondu.');
      }

      return `kart=${kartId.slice(0, 8)} (GET goruldu=1 -> POST onaylandi -> telefon=5559876543 OK)`;
    } finally {
      if (kartId) {
        await testKaydiTemizle('kartlar', kartId);
        const { data: kalanSatir } = await istemciA.from('kartlar').select('id').eq('id', kartId);
        if (kalanSatir && kalanSatir.length > 0) {
          throw new Error(`Paket 21B misafir test karti temizlenemedi (${kartId})`);
        }
      }
    }
  }
);

// 13) Paket 23B: Canli panel_yetkisi_var_mi + hibrit ozel_yetkiler + Denetci kilidi
await adim('13. Paket 23B: Canli yetki motoru, ozel_yetkiler override ve Denetci kilidi', async () => {
  const { data: sahYetki1, error: sahErr1 } = await istemciA.rpc('panel_yetkisi_var_mi', {
    p_panel_id: testPaneli.panel_id,
    p_kullanici_id: profilA.id,
    p_yetki: 'uye_yonet',
  });
  if (sahErr1) hataFirlat('panel_yetkisi_var_mi (A)', sahErr1);
  if (sahYetki1 !== true) {
    throw new Error(`Yonetici/sahip A icin uye_yonet true beklenirken ${sahYetki1} dondu.`);
  }

  const { data: etiketRows, error: etErr } = await istemciA.rpc('gorulebilir_panel_etiketleri');
  if (etErr) hataFirlat('gorulebilir_panel_etiketleri (23B)', etErr);
  if (Array.isArray(etiketRows) && etiketRows.length > 0 && !('ozel_yetkiler' in etiketRows[0])) {
    throw new Error('gorulebilir_panel_etiketleri yanitinda ozel_yetkiler sutunu eksik.');
  }

  const { data: uyeler, error: uyeErr } = await istemciA.rpc('panel_uyelerini_getir', {
    p_panel_id: testPaneli.panel_id,
  });
  if (uyeErr) hataFirlat('panel_uyelerini_getir (23B)', uyeErr);

  const hedefUye = (Array.isArray(uyeler) ? uyeler : []).find(
    (u) => !u.ben_mi && u.rol !== 'sahip' && u.rol !== 'yedek_sahip'
  );

  if (!hedefUye) {
    return `motor+etiket OK (${testPaneli.panel_adi}: tek yetkili uye oldugu icin rol degisimi atlandi)`;
  }

  const eskiRol = hedefUye.rol;
  const eskiOzel = hedefUye.ozel_yetkiler ?? {};
  try {
    // a) Yönetici + kasa_yaz override + geçersiz anahtar temizliği
    const { error: g1Err } = await istemciA.rpc('panel_uye_rol_guncelle', {
      p_panel_id: testPaneli.panel_id,
      p_hedef_kullanici_id: hedefUye.kullanici_id,
      p_yeni_rol: 'yonetici',
      p_ozel_yetkiler: { kasa_yaz: true, bilerek_gecersiz: true },
    });
    if (g1Err) hataFirlat('panel_uye_rol_guncelle (yonetici override)', g1Err);

    const { data: u1Liste, error: u1Err } = await istemciA.rpc('panel_uyelerini_getir', {
      p_panel_id: testPaneli.panel_id,
    });
    if (u1Err) hataFirlat('panel_uyelerini_getir (kontrol 1)', u1Err);
    const u1 = (u1Liste || []).find((u) => u.kullanici_id === hedefUye.kullanici_id);
    if (
      u1?.rol !== 'yonetici' ||
      u1?.ozel_yetkiler?.kasa_yaz !== true ||
      'bilerek_gecersiz' in (u1?.ozel_yetkiler || {})
    ) {
      throw new Error(`Ozel yetki sanitization hatali: ${JSON.stringify(u1)}`);
    }

    const { data: yKasaYaz, error: ykyErr } = await istemciA.rpc('panel_yetkisi_var_mi', {
      p_panel_id: testPaneli.panel_id,
      p_kullanici_id: hedefUye.kullanici_id,
      p_yetki: 'kasa_yaz',
    });
    if (ykyErr) hataFirlat('panel_yetkisi_var_mi (kasa_yaz)', ykyErr);
    if (yKasaYaz !== true) throw new Error('Yonetici + kasa_yaz:true override calismadi.');

    // b) Denetçi kilidi: yazma izinleri sıfırlanmalı
    const { error: g2Err } = await istemciA.rpc('panel_uye_rol_guncelle', {
      p_panel_id: testPaneli.panel_id,
      p_hedef_kullanici_id: hedefUye.kullanici_id,
      p_yeni_rol: 'mali_musavir_denetci',
      p_ozel_yetkiler: { kasa_yaz: true, kart_olustur: true },
    });
    if (g2Err) hataFirlat('panel_uye_rol_guncelle (denetci)', g2Err);

    const [{ data: dGor }, { data: dYaz }] = await Promise.all([
      istemciA.rpc('panel_yetkisi_var_mi', {
        p_panel_id: testPaneli.panel_id,
        p_kullanici_id: hedefUye.kullanici_id,
        p_yetki: 'kasa_gor',
      }),
      istemciA.rpc('panel_yetkisi_var_mi', {
        p_panel_id: testPaneli.panel_id,
        p_kullanici_id: hedefUye.kullanici_id,
        p_yetki: 'kasa_yaz',
      }),
    ]);
    if (dGor !== true || dYaz !== false) {
      throw new Error(`Denetci kilidi ihlali: kasa_gor=${dGor}, kasa_yaz=${dYaz}`);
    }

    return `hedef=${hedefUye.kullanici_id.slice(0, 8)} yonetici+override & denetci kilidi OK`;
  } finally {
    const { error: geriErr } = await istemciA.rpc('panel_uye_rol_guncelle', {
      p_panel_id: testPaneli.panel_id,
      p_hedef_kullanici_id: hedefUye.kullanici_id,
      p_yeni_rol: eskiRol,
      p_ozel_yetkiler: eskiOzel,
    });
    if (geriErr) {
      throw new Error(`Hedef uye eski rolune dondurulemedi: ${hamHataMetni(geriErr)}`);
    }
  }
});

// 14) Paket 23C: Anonim toplu misafir web karti RPC (sifir telefon, benzersiz token, misafir-kart-api 200) -> temizle
await adim(
  '14. Paket 23C: toplu_misafir_kart_olustur (3 anonim etiket, sifir telefon, API 200) -> temizle',
  async () => {
    const olusanKartIdleri = [];
    try {
      const { data: dagitimSatirlari, error: dagitimErr } = await istemciA.rpc(
        'toplu_misafir_kart_olustur',
        {
          p_panel_id: testPaneli.panel_id,
          p_baslik: `[E2E-TEST] Paket 23C Toplu Aidat ${Date.now()}`,
          p_arketip: 'transfer_deger',
          p_mali_kritik: true,
          p_tutar: 750,
          p_para_birimi: 'TRY',
          p_aciklama: 'E2E anonim toplu web karti testi',
          p_ozel_alanlar: { alt_tur: 'aidat_toplu_dagitim', alt_tur_etiket: 'Aidat / Toplu Dağıtım' },
          p_alici_etiketleri: ['Daire E2E-1', 'Daire E2E-2', 'Daire E2E-3'],
          p_alt_maddeler: ['Dekont yukleyiniz'],
          p_istemci_islem_id: crypto.randomUUID(),
        }
      );
      if (dagitimErr) hataFirlat('toplu_misafir_kart_olustur', dagitimErr);
      if (!Array.isArray(dagitimSatirlari) || dagitimSatirlari.length !== 3) {
        throw new Error(`3 satir bekleniyordu, gelen: ${JSON.stringify(dagitimSatirlari)}`);
      }

      const kodSet = new Set();
      const dagitimIdSet = new Set();
      for (const s of dagitimSatirlari) {
        if (s.kart_id) olusanKartIdleri.push(s.kart_id);
        if (s.misafir_erisim_kodu) kodSet.add(s.misafir_erisim_kodu);
        if (s.toplu_dagitim_id) dagitimIdSet.add(s.toplu_dagitim_id);
      }
      if (kodSet.size !== 3 || dagitimIdSet.size !== 1) {
        throw new Error(`Benzersiz kod veya ortak dagitim ID hatali: kod=${kodSet.size}, dagitim=${dagitimIdSet.size}`);
      }

      const { data: dbKartlar, error: dbErr } = await istemciA
        .from('kartlar')
        .select('id, hedef_kullanici_id, misafir_alici_adi, misafir_alici_telefon, misafir_erisim_kodu, misafir_durum')
        .in('id', olusanKartIdleri);
      if (dbErr) hataFirlat('kartlar (toplu misafir dogrulama)', dbErr);
      if (!Array.isArray(dbKartlar) || dbKartlar.length !== 3) {
        throw new Error('DB uzerinde 3 kart bulunamadi.');
      }
      for (const k of dbKartlar) {
        if (k.misafir_alici_telefon !== null || k.hedef_kullanici_id !== null) {
          throw new Error(`KVKK ihlali: telefon veya hedef dolu (${JSON.stringify(k)})`);
        }
        if (k.misafir_durum !== 'gonderildi') {
          throw new Error(`Beklenen misafir_durum=gonderildi, gelen=${k.misafir_durum}`);
        }
      }

      const ilkKod = dagitimSatirlari[0].misafir_erisim_kodu;
      const apiBase = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/misafir-kart-api`;
      const getYanit = await fetch(`${apiBase}?token=${encodeURIComponent(ilkKod)}`);
      if (getYanit.status !== 200) {
        const govde = await getYanit.text();
        throw new Error(`misafir-kart-api GET HTTP ${getYanit.status}: ${govde}`);
      }
      const getJson = await getYanit.json();
      if (getJson.misafir_adi !== 'Daire E2E-1' || Number(getJson.tutar) !== 750) {
        throw new Error(`Web API yaniti beklenenden farkli: ${JSON.stringify(getJson)}`);
      }

      return `3/3 anonim kart, tel=NULL, API=200 OK`;
    } finally {
      for (const kid of olusanKartIdleri) {
        await testKaydiTemizle('kartlar', kid);
      }
      if (olusanKartIdleri.length > 0) {
        const { data: kalanlar } = await istemciA
          .from('kartlar')
          .select('id')
          .in('id', olusanKartIdleri);
        if (kalanlar && kalanlar.length > 0) {
          throw new Error(`Paket 23C test kartlari temizlenemedi (${kalanlar.map((x) => x.id).join(',')})`);
        }
      }
    }
  }
);

// 15) Paket 24A: Numara Gaspi Korumasi + Gercek Hesap Silme (auth.users dahil) -> sifir artik
await adim(
  '15. Paket 24A: Numara gaspi korumasi (eslesen=0) + hesap-sil Edge Function (auth.users silme) -> sifir artik',
  async () => {
    const zamanDamgasi = Date.now();
    const geciciEposta = `e2e.p24a.${zamanDamgasi}@gmail.com`;
    const geciciSifre = `P24a_${zamanDamgasi}!`;
    const rastgeleSon7 = String(zamanDamgasi).slice(-7);
    const geciciTelefon = `+90599${rastgeleSon7}`;

    const istemciGecici = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let misafirKartId = null;
    let silinenKullaniciId = null;
    let geciciAuthSilindi = false;

    try {
      const { data: signUpData, error: signUpErr } = await istemciGecici.auth.signUp({
        email: geciciEposta,
        password: geciciSifre,
      });
      if (signUpErr) hataFirlat('Gecici kullanici signUp', signUpErr);
      if (!signUpData?.session || !signUpData?.user?.id) {
        throw new Error('Gecici kullaniciya oturum donmedi (Confirm Email acik olabilir).');
      }

      const { data: yeniKul, error: kulErr } = await istemciGecici
        .from('kullanicilar')
        .insert({
          auth_user_id: signUpData.user.id,
          telefon_e164: geciciTelefon,
          eposta: geciciEposta,
          telefon_dogrulandi_mi: false,
          auth_yontemi: 'eposta',
          ad_soyad: 'E2E Paket24A Test',
          aktif_mi: true,
        })
        .select('id, telefon_dogrulandi_mi')
        .single();
      if (kulErr || !yeniKul?.id) hataFirlat('Gecici kullanicilar insert', kulErr || 'Bos satir');
      if (yeniKul.telefon_dogrulandi_mi !== false) {
        throw new Error('Yeni kullanicinin telefon_dogrulandi_mi false olmali.');
      }
      silinenKullaniciId = yeniKul.id;

      // 15a: Numara gaspi korumasi
      const { data: kartSonuc, error: kartErr } = await istemciA.rpc('evrensel_kart_olustur', {
        p_panel_id: testPaneli.panel_id,
        p_baslik: `[E2E-TEST] Paket 24A Numara Gaspi ${zamanDamgasi}`,
        p_arketip: 'surec_gorev',
        p_kapanis: 'tekil',
        p_mali_kritik: false,
        p_misafir_alici_adi: 'E2E Misafir',
        p_misafir_alici_telefon: geciciTelefon,
        p_istemci_islem_id: crypto.randomUUID(),
      });
      if (kartErr) hataFirlat('evrensel_kart_olustur (misafir 24A)', kartErr);
      misafirKartId = typeof kartSonuc === 'string' ? kartSonuc : kartSonuc?.id ?? kartSonuc?.kart_id;
      if (!misafirKartId) throw new Error('Misafir kart ID donmedi.');

      const { data: eslesmeSonuc, error: eslesmeErr } = await istemciGecici.rpc(
        'misafir_gecmis_kartlarimi_eslestir'
      );
      if (eslesmeErr) hataFirlat('misafir_gecmis_kartlarimi_eslestir', eslesmeErr);
      if (
        Number(eslesmeSonuc?.eslesen_adet ?? -1) !== 0 ||
        (Array.isArray(eslesmeSonuc?.kart_idler) && eslesmeSonuc.kart_idler.length !== 0)
      ) {
        throw new Error(`Numara gaspi korumasi basarisiz: ${JSON.stringify(eslesmeSonuc)}`);
      }

      const { data: kartKontrol, error: kartOkuErr } = await istemciA
        .from('kartlar')
        .select('id, hedef_kullanici_id')
        .eq('id', misafirKartId)
        .single();
      if (kartOkuErr) hataFirlat('Misafir kart kontrol', kartOkuErr);
      if (kartKontrol?.hedef_kullanici_id !== null) {
        throw new Error('Dogrulanmamis kullanici misafir karti sahiplendi!');
      }

      await testKaydiTemizle('kartlar', misafirKartId);
      misafirKartId = null;

      // 15b: Gercek hesap silme (hesap-sil Edge Function -> anonimlestirme + auth.users silme)
      const { data: silYanit, error: silErr } = await istemciGecici.functions.invoke('hesap-sil', {
        body: { onayMetni: 'SİL' },
      });
      if (silErr) hataFirlat('hesap-sil Edge Function', silErr);
      if (!silYanit?.ok || silYanit?.silinen_kullanici_id !== silinenKullaniciId) {
        throw new Error(`hesap-sil yaniti beklenenden farkli: ${JSON.stringify(silYanit)}`);
      }
      geciciAuthSilindi = true;

      // Silinen auth.users hesabiyla tekrar giris basarisiz olmali
      const { error: tekrarGirisErr } = await istemciGecici.auth.signInWithPassword({
        email: geciciEposta,
        password: geciciSifre,
      });
      if (!tekrarGirisErr) {
        throw new Error('auth.users silinmis olmasina ragmen tekrar giris basarili oldu!');
      }

      // Anonimlestirilmis gecici satiri guvenle temizle (ve ON DELETE SET NULL + eposta=NULL kanitla)
      const { data: temizOk, error: temizErr } = await istemciA.rpc('e2e_test_kaydi_temizle', {
        p_tablo: 'silinen_e2e_kullanici',
        p_kayit_id: silinenKullaniciId,
      });
      if (temizErr || !temizOk) {
        throw new Error(
          `Silinen E2E kullanici satiri dogrulanip temizlenemedi (${silinenKullaniciId}): ${hamHataMetni(temizErr || 'false')}`
        );
      }
      silinenKullaniciId = null;

      return 'eslesen_adet=0 OK, hesap-sil auth.users silindi & artik=0 OK';
    } finally {
      if (misafirKartId) {
        await testKaydiTemizle('kartlar', misafirKartId).catch(() => {});
      }
      if (!geciciAuthSilindi && silinenKullaniciId) {
        await istemciGecici.functions.invoke('hesap-sil', { body: { onayMetni: 'SİL' } }).catch(() => {});
      }
      if (silinenKullaniciId) {
        await istemciA
          .rpc('e2e_test_kaydi_temizle', {
            p_tablo: 'silinen_e2e_kullanici',
            p_kayit_id: silinenKullaniciId,
          })
          .catch(() => {});
      }
      await istemciGecici.auth.signOut().catch(() => {});
    }
  }
);

// 16) Paket 24C: Tek Linkli Sakin/Müşteri Portalı (Tuzlu Hash + misafir-portal-api + Sıfır Artık)
await adim(
  '16. Paket 24C: toplu_misafir_kart_olustur (portal=true, hash) -> misafir-portal-api GET + 404 + 200 -> temizle',
  async () => {
    let portalKartId = null;
    try {
      const { data: panelSatir, error: panelErr } = await istemciA
        .from('paneller')
        .select('id, portal_kodu')
        .eq('id', testPaneli.panel_id)
        .single();
      if (panelErr || !panelSatir?.portal_kodu) {
        throw new Error(`Panel portal_kodu okunamadi: ${panelErr?.message ?? 'Bos'}`);
      }
      const portalKodu = String(panelSatir.portal_kodu).trim().toUpperCase();
      const testTel = '0532 888 77 66';
      const testEtiket = 'Daire 14';
      const portalHash = crypto
        .createHash('sha256')
        .update(`${portalKodu}|905328887766|daire14`)
        .digest('hex');

      const { data: olusanlar, error: olusErr } = await istemciA.rpc(
        'toplu_misafir_kart_olustur',
        {
          p_panel_id: testPaneli.panel_id,
          p_baslik: '[E2E-TEST] Portal Aidat Karti',
          p_arketip: 'transfer_deger',
          p_mali_kritik: true,
          p_tutar: 750,
          p_para_birimi: 'TRY',
          p_alici_etiketleri: [testEtiket],
          p_portal_aktif: true,
          p_portal_hashleri: [portalHash],
        }
      );
      if (olusErr) hataFirlat('toplu_misafir_kart_olustur (portal)', olusErr);
      const satir = Array.isArray(olusanlar) ? olusanlar[0] : olusanlar;
      portalKartId = satir?.kart_id ?? null;
      if (!portalKartId) throw new Error('Portal kart ID donmedi.');

      const portalUrl = `${SUPABASE_URL}/functions/v1/misafir-portal-api`;

      // GET ?p=<portal_kodu>
      const getYanit = await fetch(`${portalUrl}?p=${encodeURIComponent(portalKodu)}`);
      if (getYanit.status !== 200) {
        throw new Error(`Portal GET beklenen 200 yerine ${getYanit.status} dondu.`);
      }
      const getJson = await getYanit.json();
      if (!getJson?.panel?.ad || getJson?.panel?.panel_kodu) {
        throw new Error(`Portal GET yaniti beklenenden farkli: ${JSON.stringify(getJson)}`);
      }

      // POST yanlis bilgi -> 404
      const yanlisYanit = await fetch(portalUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portal_kodu: portalKodu,
          telefon: '05000000000',
          etiket: 'Yanlis Daire',
        }),
      });
      if (yanlisYanit.status !== 404) {
        throw new Error(`Portal yanlis bilgi 404 yerine ${yanlisYanit.status} dondu.`);
      }

      // POST dogru bilgi (farkli format/buyuk-kucuk harf) -> 200 + eslesen kart
      const dogruYanit = await fetch(portalUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portal_kodu: portalKodu,
          telefon: testTel,
          etiket: 'DAİRE 14',
        }),
      });
      if (dogruYanit.status !== 200) {
        throw new Error(`Portal dogru bilgi 200 yerine ${dogruYanit.status} dondu.`);
      }
      const dogruJson = await dogruYanit.json();
      const eslesen = (dogruJson?.kartlar || []).find(
        (k) => k.misafir_erisim_kodu === satir.misafir_erisim_kodu
      );
      if (!eslesen) {
        throw new Error('Portal POST dogru bilgide olusturulan kart bulunamadi.');
      }

      return `portal=${portalKodu}, GET=200, yanlis=404, dogru=200 (kart eslesti)`;
    } finally {
      if (portalKartId) {
        await testKaydiTemizle('kartlar', portalKartId).catch(() => {});
      }
      await testKaydiTemizle('portal_deneme_gunlugu', testPaneli.panel_id).catch(() => {});
    }
  }
);

// 17) Paket 26: Onay öncesi madde silme, müşteri itiraz, tek tıkla düzeltme, stale koruması ve onay sonrası trigger kilidi
await adim(
  '17. Paket 26: Madde silme -> itiraz_et (200/409) -> kart_duzelt -> stale (409) -> onayla (200) -> trigger kilidi',
  async () => {
    let kartId = null;
    try {
      const { data: olusanlar, error: olusErr } = await istemciA.rpc(
        'toplu_misafir_kart_olustur',
        {
          p_panel_id: testPaneli.panel_id,
          p_baslik: `[E2E-TEST] Paket 26 İtiraz ${Date.now()}`,
          p_arketip: 'surec_gorev',
          p_mali_kritik: false,
          p_tutar: 1500,
          p_para_birimi: 'TRY',
          p_aciklama: 'Paket 26 E2E testi',
          p_ozel_alanlar: { alt_tur: 'onay_karti', alt_tur_etiket: 'Onay Kartı' },
          p_vade_tarihi: null,
          p_alici_etiketleri: ['E2E Müşteri'],
          p_alt_maddeler: ['Madde A', 'Madde B'],
        }
      );
      if (olusErr) hataFirlat('toplu_misafir_kart_olustur (paket 26)', olusErr);
      const satir = Array.isArray(olusanlar) ? olusanlar[0] : olusanlar;
      kartId = satir?.kart_id ?? null;
      const token = satir?.misafir_erisim_kodu ?? null;
      if (!kartId || !token) throw new Error('Paket 26 kart veya token donmedi.');

      // 1) Onay öncesi 1 maddeyi sil
      const { data: maddeler, error: madErr } = await istemciA
        .from('kart_alt_maddeleri')
        .select('id')
        .eq('kart_id', kartId)
        .order('sira_no', { ascending: true });
      if (madErr || !maddeler || maddeler.length !== 2) {
        throw new Error(`Beklenen 2 madde yerine ${maddeler?.length ?? 0} bulundu.`);
      }
      const { error: silErr } = await istemciA.rpc('kart_alt_maddesi_sil', {
        p_madde_id: maddeler[0].id,
      });
      if (silErr) hataFirlat('kart_alt_maddesi_sil (onay oncesi)', silErr);

      const apiUrl = `${SUPABASE_URL}/functions/v1/misafir-kart-api`;

      // 2) İtiraz gönder (200), tekrar itiraz (409)
      const itiraz1 = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          aksiyon: 'itiraz_et',
          itiraz_notu: 'Tutar 1.250 TL olmalı',
        }),
      });
      if (itiraz1.status !== 200) {
        throw new Error(`itiraz_et 200 yerine ${itiraz1.status} dondu.`);
      }
      const itiraz2 = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          aksiyon: 'itiraz_et',
          itiraz_notu: 'Tekrar itiraz denemesi',
        }),
      });
      if (itiraz2.status !== 409) {
        throw new Error(`Tekrar itiraz_et 409 yerine ${itiraz2.status} dondu.`);
      }

      // 3) Düzelt ve tekrar onaya sun (revizyon_no = 2, misafir_durum = 'bekliyor')
      const { data: duzeltSonuc, error: duzeltErr } = await istemciA.rpc(
        'kart_duzelt_ve_tekrar_onaya_sun',
        {
          p_kart_id: kartId,
          p_baslik: `[E2E-TEST] Paket 26 Güncel ${Date.now()}`,
          p_aciklama: 'Düzeltildi',
          p_tutar: 1250,
          p_vade_tarihi: null,
          p_duzeltme_notu: 'Müşteri talebiyle düşürüldü',
        }
      );
      if (duzeltErr) hataFirlat('kart_duzelt_ve_tekrar_onaya_sun', duzeltErr);
      if (duzeltSonuc?.revizyon_no !== 2 || duzeltSonuc?.misafir_durum !== 'bekliyor') {
        throw new Error(`Beklenmeyen duzeltme sonucu: ${JSON.stringify(duzeltSonuc)}`);
      }

      // 4) Stale revizyon_no = 1 ile onayla -> 409, sonra revizyon_no = 2 -> 200
      const staleOnay = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          aksiyon: 'onayla',
          beklenen_revizyon_no: 1,
          beklenen_madde_sayisi: 1,
        }),
      });
      if (staleOnay.status !== 409) {
        throw new Error(`Stale onay 409 yerine ${staleOnay.status} dondu.`);
      }

      const guncelOnay = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          aksiyon: 'onayla',
          beklenen_revizyon_no: 2,
          beklenen_madde_sayisi: 1,
        }),
      });
      if (guncelOnay.status !== 200) {
        throw new Error(`Guncel onay 200 yerine ${guncelOnay.status} dondu.`);
      }

      // 5) Onay sonrası trigger kilidi (silme ve ekleme kesin reddedilmeli)
      const { error: kilitliSilErr } = await istemciA.rpc('kart_alt_maddesi_sil', {
        p_madde_id: maddeler[1].id,
      });
      if (!kilitliSilErr) {
        throw new Error('Onay sonrasi madde silme trigger/RPC tarafindan engellenmedi.');
      }

      const { error: kilitliEkleErr } = await istemciA
        .from('kart_alt_maddeleri')
        .insert({
          kart_id: kartId,
          sira_no: 9,
          madde_metni: 'Kacak madde',
          baslik: 'Kacak madde',
          tamamlandi: false,
        });
      if (!kilitliEkleErr) {
        throw new Error('Onay sonrasi madde ekleme DB trigger tarafindan engellenmedi.');
      }

      return `kart=${kartId.slice(0, 8)} (maddeSil + itiraz200/409 + duzelt(v2) + stale409 + onay200 + triggerKilit OK)`;
    } finally {
      if (kartId) {
        await testKaydiTemizle('kartlar', kartId).catch(() => {});
      }
    }
  }
);

await istemciA.auth.signOut();
await istemciB.auth.signOut();

console.log('\n=============================================================');
console.log(`  AKSIYON TESTI SONUCU:  ${gecen} GECTI  |  ${kalan} KALDI`);
console.log('=============================================================\n');

process.exit(kalan > 0 ? 1 : 0);
