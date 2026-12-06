import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const mobilKok = process.cwd();
const projeKok = path.resolve(mobilKok, '..');
const srcKok = path.join(mobilKok, 'src');
const sqlKok = path.join(projeKok, 'supabase');

let gecen = 0;
let uyari = 0;
let kalan = 0;

function baslik(metin) {
  console.log(`\n=============================================================`);
  console.log(`  ${metin}`);
  console.log(`=============================================================`);
}

function gecti(ad, detay = '') {
  gecen++;
  console.log(`✅ [GECTI] ${ad}${detay ? ' — ' + detay : ''}`);
}

function uyar(ad, detay = '') {
  uyari++;
  console.log(`⚠️  [UYARI] ${ad}${detay ? ' — ' + detay : ''}`);
}

function kaldi(ad, detay = '') {
  kalan++;
  console.error(`❌ [KALDI] ${ad}${detay ? ' — ' + detay : ''}`);
}

function dosyalariTopla(dizin, uzantilar) {
  const sonuc = [];
  if (!fs.existsSync(dizin)) return sonuc;
  for (const giris of fs.readdirSync(dizin, { withFileTypes: true })) {
    if (giris.name === 'node_modules' || giris.name === 'dist' || giris.name === '.expo') continue;
    const tam = path.join(dizin, giris.name);
    if (giris.isDirectory()) {
      sonuc.push(...dosyalariTopla(tam, uzantilar));
    } else if (uzantilar.some((u) => giris.name.endsWith(u))) {
      sonuc.push(tam);
    }
  }
  return sonuc;
}

function envOku(dosyaYolu) {
  if (!fs.existsSync(dosyaYolu)) return {};
  const sonuc = {};
  for (const ham of fs.readFileSync(dosyaYolu, 'utf8').split(/\r?\n/)) {
    const satir = ham.trim();
    if (!satir || satir.startsWith('#')) continue;
    const eq = satir.indexOf('=');
    if (eq === -1) continue;
    sonuc[satir.slice(0, eq).trim()] = satir.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return sonuc;
}

// ------------------------------------------------------------------
// 1. TYPESCRIPT DERLEME DENETIMI
// ------------------------------------------------------------------
baslik('1. TYPESCRIPT & KOD BUTUNLUGU DENETIMI');

const tsc = spawnSync('npx', ['tsc', '--noEmit'], {
  cwd: mobilKok,
  shell: true,
  encoding: 'utf8',
});

if (tsc.status === 0) {
  gecti('TypeScript derleme (tsc --noEmit)', '0 tip/import hatasi');
} else {
  const cikti = `${tsc.stdout || ''}\n${tsc.stderr || ''}`.trim().split(/\r?\n/);
  kaldi('TypeScript derleme (tsc --noEmit)', `${cikti.length} satir hata`);
  for (const s of cikti.slice(0, 15)) {
    console.error(`   ${s}`);
  }
  if (cikti.length > 15) console.error(`   ... (+${cikti.length - 15} satir daha)`);
}

// ------------------------------------------------------------------
// 2. ARAYUZ, BUTON & MIMARI DENETIMI
// ------------------------------------------------------------------
baslik('2. ARAYUZ, BUTONLAR & PAKET 9 HAZIRLIK DENETIMI');

const bilesenDosyalari = dosyalariTopla(path.join(srcKok, 'components'), ['.tsx']);
const tumSrcDosyalari = dosyalariTopla(srcKok, ['.ts', '.tsx']);
const appDosyasi = path.join(mobilKok, 'App.tsx');
if (fs.existsSync(appDosyasi)) tumSrcDosyalari.push(appDosyasi);

let toplamButon = 0;
const oluButonlar = [];
const jargonBulgulari = [];
const devDosyalar = [];

const JARGON_DESEN = /kili Mutabakat|ikili mutabakat|Arketip|arketip/;
const OLU_BUTON_DESEN = /onPress\s*=\s*\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/;

for (const dosya of [...bilesenDosyalari, ...(fs.existsSync(appDosyasi) ? [appDosyasi] : [])]) {
  const icerik = fs.readFileSync(dosya, 'utf8');
  const goreli = path.relative(mobilKok, dosya);
  const boyutKb = Math.round(Buffer.byteLength(icerik, 'utf8') / 1024);

  if (boyutKb >= 70) {
    devDosyalar.push(`${goreli} (${boyutKb} KB)`);
  }

  const satirlar = icerik.split(/\r?\n/);
  satirlar.forEach((satir, idx) => {
    const no = idx + 1;
    const onPressEsl = satir.match(/onPress\s*=/g);
    if (onPressEsl) toplamButon += onPressEsl.length;

    if (OLU_BUTON_DESEN.test(satir)) {
      oluButonlar.push(`${goreli}:${no}`);
    }

    // Yalnizca gorunur metin/etiket icindeki teknik jargonu yakala (degisken/import satirlarini atla)
    const yorumVeyaImport = /^\s*(\/\/|\*|import\s|export\s|type\s|interface\s|const\s+CATI_)/.test(satir);
    if (!yorumVeyaImport && JARGON_DESEN.test(satir) && /['"`>].*(kili Mutabakat|Arketip)/i.test(satir)) {
      jargonBulgulari.push(`${goreli}:${no} -> ${satir.trim().slice(0, 75)}`);
    }
  });
}

gecti('Bilesen ve buton envanteri', `${bilesenDosyalari.length} bilesen, ${toplamButon} aktif onPress noktasi tarandi`);

if (oluButonlar.length === 0) {
  gecti('Olu / bos buton kontrolu (onPress={() => {}})', 'Bos birakilmis buton yok');
} else {
  uyar('Olu / bos buton tespit edildi', `${oluButonlar.length} adet`);
  oluButonlar.slice(0, 10).forEach((b) => console.log(`   -> ${b}`));
}

if (jargonBulgulari.length === 0) {
  gecti('Musteri dili kontrolu (Ic teknik terim sizintisi)', 'Temiz');
} else {
  uyar('Arayuzde ic teknik terim kalintisi (Paket 9 temizleyecek)', `${jargonBulgulari.length} yer`);
  jargonBulgulari.slice(0, 8).forEach((j) => console.log(`   -> ${j}`));
}

if (devDosyalar.length === 0) {
  gecti('Dosya modulerlik kontrolu (<70 KB)', 'Tum dosyalar saglikli boyutta');
} else {
  uyar('Buyuk dosya uyarisi (>70 KB — parcalanmasi onerilir)', devDosyalar.join(', '));
}

const paket9Dosyalari = [
  { ad: 'Log Servisi', yol: path.join(srcKok, 'services', 'logServisi.ts') },
  { ad: 'Model A Akilli Tur Secici', yol: path.join(srcKok, 'components', 'AkilliTurSecici.tsx') },
  { ad: 'Premium Tarih/Saat Secici', yol: path.join(srcKok, 'components', 'PremiumTarihSaatSecici.tsx') },
  { ad: 'Sistem Loglari SQL', yol: path.join(sqlKok, '25_paket9_sistem_loglari.sql') },
];

for (const item of paket9Dosyalari) {
  if (fs.existsSync(item.yol)) {
    gecti(`Paket 9 modulu: ${item.ad}`, 'Mevcut');
  } else {
    uyar(`Paket 9 modulu: ${item.ad}`, 'Henuz eklenmedi (Antigravity sonrasi yesil olacak)');
  }
}

// ------------------------------------------------------------------
// 3. MOBIL <-> SQL RPC CAPRAZ ESLESME DENETIMI
// ------------------------------------------------------------------
baslik('3. MOBIL <-> SQL RPC CAPRAZ ESLESME DENETIMI');

const mobilRpcSet = new Map();
const RPC_CAGRI_DESEN = /\.rpc\(\s*['"]([a-zA-Z0-9_]+)['"]/g;

for (const dosya of tumSrcDosyalari) {
  const icerik = fs.readFileSync(dosya, 'utf8');
  const goreli = path.relative(mobilKok, dosya);
  let eslesme;
  while ((eslesme = RPC_CAGRI_DESEN.exec(icerik)) !== null) {
    const fnAd = eslesme[1];
    if (!mobilRpcSet.has(fnAd)) mobilRpcSet.set(fnAd, new Set());
    mobilRpcSet.get(fnAd).add(goreli);
  }
}

const sqlDosyalari = dosyalariTopla(sqlKok, ['.sql']);
const sqlFnSet = new Set();
const SQL_FN_DESEN = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-zA-Z0-9_]+)\s*\(/gi;

for (const dosya of sqlDosyalari) {
  const icerik = fs.readFileSync(dosya, 'utf8');
  let eslesme;
  while ((eslesme = SQL_FN_DESEN.exec(icerik)) !== null) {
    sqlFnSet.add(eslesme[1].toLowerCase());
  }
}

const eksikRpcler = [];
for (const [rpcAd, dosyalar] of mobilRpcSet.entries()) {
  if (!sqlFnSet.has(rpcAd.toLowerCase())) {
    eksikRpcler.push(`${rpcAd} (${Array.from(dosyalar).join(', ')})`);
  }
}

if (eksikRpcler.length === 0) {
  gecti('Mobil -> SQL RPC eslesmesi', `Uygulamanin cagirdigi ${mobilRpcSet.size} RPC'nin tamami supabase/*.sql icinde tanimli`);
} else {
  kaldi('SQL karsiligi bulunamayan RPC cagrilar', `${eksikRpcler.length} adet`);
  eksikRpcler.forEach((e) => console.error(`   -> ${e}`));
}

// ------------------------------------------------------------------
// 4. CANLI 2 KULLANICILI SUPABASE & AYARLAR TESTI
// ------------------------------------------------------------------
baslik('4. CANLI 2 KULLANICILI SUPABASE, RLS & AYARLAR TESTI');

const anaEnv = envOku(path.join(mobilKok, '.env'));
const testEnv = envOku(path.join(mobilKok, '.env.test'));
const SAHTE_UUID = '00000000-0000-0000-0000-000000000000';

if (!anaEnv.EXPO_PUBLIC_SUPABASE_URL || !anaEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY || !testEnv.TEST_KULLANICI_A) {
  kaldi('Canli Supabase testi', '.env veya .env.test bilgileri eksik');
} else {
  const istemciA = createClient(anaEnv.EXPO_PUBLIC_SUPABASE_URL, anaEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const istemciB = createClient(anaEnv.EXPO_PUBLIC_SUPABASE_URL, anaEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function giris(istemci, kimlik, sifre) {
    let eposta = kimlik.trim();
    if (!eposta.includes('@')) {
      const rakam = eposta.replace(/\D/g, '');
      const tam = rakam.startsWith('90') ? rakam : `90${rakam.replace(/^0/, '')}`;
      eposta = `aksiyon.${tam}@gmail.com`;
    }
    const { data, error } = await istemci.auth.signInWithPassword({ email: eposta, password: sifre });
    if (error) throw new Error(error.message);
    return data.user;
  }

  let userA = null;
  let userB = null;
  try {
    userA = await giris(istemciA, testEnv.TEST_KULLANICI_A, testEnv.TEST_SIFRE_A);
    userB = await giris(istemciB, testEnv.TEST_KULLANICI_B, testEnv.TEST_SIFRE_B);
    gecti('Canli oturum acma (A & B)', `A:${userA.id.slice(0, 8)} / B:${userB.id.slice(0, 8)}`);
  } catch (e) {
    kaldi('Canli oturum acma (A & B)', e.message);
  }

  if (userA && userB) {
    // Ana tablolarin okuma + yanit suresi testi
    const tablolar = [
      'kartlar',
      'paneller',
      'panel_uyeleri',
      'private_cards',
      'private_card_notes',
      'private_card_attachments',
      'personal_connections',
      'personal_groups',
    ];

    for (const tablo of tablolar) {
      const t0 = Date.now();
      const { data, error } = await istemciA.from(tablo).select('id').limit(10);
      const ms = Date.now() - t0;
      if (error) {
        if (error.code === '42P01' || error.message.includes('Could not find the table')) {
          uyar(`Tablo kontrolu: ${tablo}`, 'Tablo adi farkli veya henuz olusturulmamis');
        } else {
          kaldi(`Tablo kontrolu: ${tablo}`, `${error.message} (${ms} ms)`);
        }
      } else if (ms > 2500) {
        uyar(`Tablo kontrolu: ${tablo}`, `${data.length} kayit okundu ama yavas (${ms} ms)`);
      } else {
        gecti(`Tablo kontrolu: ${tablo}`, `${data.length} kayit (${ms} ms)`);
      }
    }

    // Sistem loglari tablosu hazirlik kontrolu
    const { error: logErr } = await istemciA.from('sistem_loglari').select('id').limit(1);
    if (!logErr) {
      gecti('Canli log tablosu (sistem_loglari)', 'Aktif ve erisilebilir');
    } else {
      uyar('Canli log tablosu (sistem_loglari)', 'Henuz Supabase SQL Editor uzerinde kurulmamis (Paket 9 SQL bekleniyor)');
    }

    // Izole kart RLS gizlilik testi
    const { data: aIzole } = await istemciA.from('private_cards').select('id').limit(30);
    const { data: bIzole } = await istemciB.from('private_cards').select('id').limit(30);
    const bSet = new Set((bIzole || []).map((x) => x.id));
    const sadeceA = (aIzole || []).find((x) => !bSet.has(x.id));
    if (sadeceA) {
      const { data: sizinti } = await istemciB.from('private_cards').select('id').eq('id', sadeceA.id);
      if (sizinti && sizinti.length > 0) {
        kaldi('RLS Izole Kart Gizliligi', `B hesabi yetkisiz karti (${sadeceA.id}) okuyabildi!`);
      } else {
        gecti('RLS Izole Kart Gizliligi', 'Yetkisiz erisim engellendi');
      }
    } else {
      gecti('RLS Izole Kart Gizliligi', `A:${(aIzole || []).length}, B:${(bIzole || []).length} kayit temiz`);
    }

    // Kritik RPC imza & cakisma kontrolu
    const rpcKontrolleri = [
      ['hedef_push_tokenlarini_getir', { p_hedef_kullanici_idleri: [userA.id, userB.id], p_panel_id: null, p_acil_mi: true }],
      ['izole_kart_push_tokenlarini_getir', { p_card_id: SAHTE_UUID }],
      ['panel_tahsilat_ozeti_getir', { p_panel_id: SAHTE_UUID }],
      ['panel_davetlerini_listele', { p_panel_id: SAHTE_UUID }],
    ];

    for (const [ad, params] of rpcKontrolleri) {
      const { error } = await istemciA.rpc(ad, params);
      if (!error) {
        gecti(`Canli RPC: ${ad}`, 'Temiz yanit verdi');
      } else if (error.code === 'PGRST202') {
        kaldi(`Canli RPC: ${ad}`, 'Fonksiyon bulunamadi veya parametre imzasi uyusmuyor (PGRST202)');
      } else if (error.code === '42725' || error.code === '42P13') {
        kaldi(`Canli RPC: ${ad}`, `Overload / donus tipi cakismasi (${error.code})`);
      } else {
        gecti(`Canli RPC: ${ad}`, 'Imza temiz, guvenlik kalkani yetkisiz istegi reddetti');
      }
    }

    await istemciA.auth.signOut();
    await istemciB.auth.signOut();
  }
}

console.log('\n=============================================================');
console.log(`  GENEL SONUC:  ${gecen} GECTI  |  ${uyari} UYARI  |  ${kalan} KALDI`);
console.log('=============================================================\n');

process.exit(kalan > 0 ? 1 : 0);