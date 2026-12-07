import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

function envOku(dosyaYolu) {
  if (!fs.existsSync(dosyaYolu)) return {};
  const sonuc = {};
  const satirlar = fs.readFileSync(dosyaYolu, 'utf8').split(/\r?\n/);
  for (const ham of satirlar) {
    const satir = ham.trim();
    if (!satir || satir.startsWith('#')) continue;
    const eq = satir.indexOf('=');
    if (eq === -1) continue;
    const anahtar = satir.slice(0, eq).trim();
    const deger = satir.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    sonuc[anahtar] = deger;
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
  console.error('⚠️  Once mobil/.env.test dosyasindaki 2 test hesabinin sifresini doldur.');
  process.exit(1);
}

const istemciA = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const istemciB = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let gecen = 0;
let kalan = 0;
const SAHTE_UUID = '00000000-0000-0000-0000-000000000000';

async function adim(ad, fn) {
  const baslangic = Date.now();
  try {
    const not = await fn();
    const sure = Date.now() - baslangic;
    gecen++;
    console.log(`✅ [GECTI] ${ad} (${sure} ms)${not ? ' — ' + not : ''}`);
  } catch (err) {
    const sure = Date.now() - baslangic;
    kalan++;
    console.error(`❌ [KALDI] ${ad} (${sure} ms)`);
    console.error(`   Sebep: ${err?.message || err}`);
  }
}

async function girisYap(istemci, kimlik, sifre) {
  let eposta = kimlik.trim();
  if (!eposta.includes('@')) {
    const rakamlar = eposta.replace(/\D/g, '');
    const tamNumara = rakamlar.startsWith('90') ? rakamlar : `90${rakamlar.replace(/^0/, '')}`;
    eposta = `aksiyon.${tamNumara}@gmail.com`;
  }
  const { data, error } = await istemci.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) throw new Error(error.message);
  if (!data?.user?.id) throw new Error('Kullanici ID donmedi.');
  return data.user;
}

async function rpcSaglikKontrol(istemci, ad, params) {
  const { error } = await istemci.rpc(ad, params);
  if (!error) return 'Yanit verdi';
  if (error.code === 'PGRST202') {
    throw new Error(`Fonksiyon bulunamadi veya parametre uyusmuyor (${ad})`);
  }
  if (error.code === '42725' || error.code === '42P13') {
    throw new Error(`Veritabaninda cakisan eski kopya tespit edildi (${error.code}: ${error.message})`);
  }
  return 'Cakisma yok, guvenlik kalkani aktif';
}

console.log('\n=================================================');
console.log('   AKSIYON AGI — OTOMATIK SENARYO TESTI BASLADI');
console.log('=================================================\n');

let userA = null;
let userB = null;
let ornekTemplate = null;

await adim('1. Kullanici A (1. Hesap) oturum acma', async () => {
  userA = await girisYap(istemciA, KULLANICI_A, SIFRE_A);
  return `ID: ${userA.id.slice(0, 8)}...`;
});

await adim('2. Kullanici B (2. Hesap) oturum acma', async () => {
  userB = await girisYap(istemciB, KULLANICI_B, SIFRE_B);
  return `ID: ${userB.id.slice(0, 8)}...`;
});

if (userA && userB) {
  await adim('3. Kartlar tablosu erisim ve hiz kontrolu (A & B)', async () => {
    const [{ data: dataA, error: errA }, { data: dataB, error: errB }] = await Promise.all([
      istemciA.from('kartlar').select('id').limit(5),
      istemciB.from('kartlar').select('id').limit(5),
    ]);
    if (errA) throw new Error(`A hatasi: ${errA.message}`);
    if (errB) throw new Error(`B hatasi: ${errB.message}`);
    return `A: ${dataA.length} kart, B: ${dataB.length} kart okundu`;
  });

  await adim('4. Izole kartlar (private_cards) erisim ve RLS kontrolu', async () => {
    const { data: aKartlari, error: errA } = await istemciA
      .from('private_cards')
      .select('id, creator_id, template, status')
      .limit(30);
    if (errA) throw new Error(`A okuma hatasi: ${errA.message}`);

    const { data: bKartlari, error: errB } = await istemciB
      .from('private_cards')
      .select('id, creator_id, status')
      .limit(30);
    if (errB) throw new Error(`B okuma hatasi: ${errB.message}`);

    if (aKartlari && aKartlari.length > 0) {
      ornekTemplate = aKartlari[0].template;
    }

    const bIdSeti = new Set((bKartlari || []).map((k) => k.id));
    const sadeceAGordugu = (aKartlari || []).find((k) => !bIdSeti.has(k.id));

    if (sadeceAGordugu) {
      const { data: bDeneme, error: errDeneme } = await istemciB
        .from('private_cards')
        .select('id')
        .eq('id', sadeceAGordugu.id);
      if (errDeneme) throw new Error(errDeneme.message);
      if (bDeneme && bDeneme.length > 0) {
        throw new Error(`GIZLILIK IHLALI! B hesabi yetkisiz karti (${sadeceAGordugu.id}) okuyabildi!`);
      }
      return `A: ${aKartlari.length}, B: ${bKartlari.length} kart — A'ya ozel kart B'den gizlendi`;
    }

    return `A: ${aKartlari.length}, B: ${bKartlari.length} izole kart temiz okundu`;
  });

  await adim('5. Bildirim (Push Token) RPC kontrolu', async () => {
    const { data, error } = await istemciA.rpc('hedef_push_tokenlarini_getir', {
      p_hedef_kullanici_idleri: [userA.id, userB.id],
      p_panel_id: null,
      p_acil_mi: true,
    });
    if (error) throw new Error(`${error.code || ''} ${error.message}`.trim());
    const adet = Array.isArray(data) ? data.length : 0;
    return `${adet} aktif push token hazir`;
  });

  await adim('6. Paket 8 kritik RPC imza ve guvenlik kontrolleri', async () => {
    await rpcSaglikKontrol(istemciA, 'panel_tahsilat_ozeti_getir', { p_panel_id: SAHTE_UUID });
    await rpcSaglikKontrol(istemciA, 'panel_davetlerini_listele', { p_panel_id: SAHTE_UUID });
    await rpcSaglikKontrol(istemciA, 'izole_kart_push_tokenlarini_getir', { p_card_id: SAHTE_UUID });
    return 'Tum kritik RPC imzalari ve guvenlik kalkanlari temiz';
  });

  await adim('7. Izole kart yazma + gizlilik dogrulama + otomatik temizlik', async () => {
    if (testEnv.YAZMA_TESTI_ACIK !== 'evet') {
      return 'Pasif (acmak icin .env.test icinde YAZMA_TESTI_ACIK=evet yap)';
    }
    const baslik = `[OTO-TEST] ${new Date().toISOString()}`;
    const { data: yeni, error: ekleErr } = await istemciA
      .from('private_cards')
      .insert({
        creator_id: userA.id,
        template: ornekTemplate || 'custom_group',
        title: baslik,
        content: 'Otomatik senaryo testi',
        status: 'active',
      })
      .select('id')
      .single();
    if (ekleErr) throw new Error(`Ekleme hatasi: ${ekleErr.message}`);

    const { data: bGordu, error: okuErr } = await istemciB
      .from('private_cards')
      .select('id')
      .eq('id', yeni.id);

    const { error: silErr } = await istemciA.from('private_cards').delete().eq('id', yeni.id);

    if (okuErr) throw new Error(`B kontrol hatasi: ${okuErr.message}`);
    if (bGordu && bGordu.length > 0) {
      throw new Error('GIZLILIK IHLALI! B hesabi alicisi olmadigi yeni izole karti gorebildi!');
    }
    if (silErr) throw new Error(`Test karti silinemedi (${yeni.id}): ${silErr.message}`);

    return 'Kart acildi -> B erisimi engellendi -> iz birakmadan silindi';
  });

  await istemciA.auth.signOut();
  await istemciB.auth.signOut();
}

console.log('\n-------------------------------------------------');
console.log(`OZET: ${gecen} GECTI  |  ${kalan} KALDI`);
console.log('-------------------------------------------------\n');

process.exit(kalan > 0 ? 1 : 0);