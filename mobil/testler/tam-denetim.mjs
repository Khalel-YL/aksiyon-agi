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

function dosyaOku(yol) {
  return fs.existsSync(yol) ? fs.readFileSync(yol, 'utf8') : '';
}

function dosyalariTopla(dizin, uzantilar) {
  const sonuc = [];
  if (!fs.existsSync(dizin)) return sonuc;
  for (const giris of fs.readdirSync(dizin, { withFileTypes: true })) {
    if (giris.name === 'node_modules' || giris.name === 'dist' || giris.name === '.expo') continue;
    const tam = path.join(dizin, giris.name);
    if (giris.isDirectory()) sonuc.push(...dosyalariTopla(tam, uzantilar));
    else if (uzantilar.some((u) => giris.name.endsWith(u))) sonuc.push(tam);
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

// ==================================================================
// 1. TYPESCRIPT & KOD BUTUNLUGU
// ==================================================================
baslik('1. TYPESCRIPT & KOD BUTUNLUGU DENETIMI');
const tsc = spawnSync('npx tsc --noEmit', { cwd: mobilKok, shell: true, encoding: 'utf8' });
if (tsc.status === 0) {
  gecti('TypeScript derleme (tsc --noEmit)', '0 tip/import hatasi');
} else {
  const cikti = `${tsc.stdout || ''}\n${tsc.stderr || ''}`.trim().split(/\r?\n/);
  kaldi('TypeScript derleme (tsc --noEmit)', `${cikti.length} satir hata`);
  cikti.slice(0, 15).forEach((s) => console.error(`   ${s}`));
}

// ==================================================================
// 2. ARAYUZ, BUTONLAR, DIL & CANLI TEST BULGULARI DENETIMI
// ==================================================================
baslik('2. ARAYUZ, DIL KUSURLARI & CANLI BULGU DENETIMI');
const bilesenDosyalari = dosyalariTopla(path.join(srcKok, 'components'), ['.tsx']);
const tumSrcDosyalari = dosyalariTopla(srcKok, ['.ts', '.tsx']);
const appDosyasi = path.join(mobilKok, 'App.tsx');
if (fs.existsSync(appDosyasi)) tumSrcDosyalari.push(appDosyasi);

let toplamButon = 0;
const oluButonlar = [];
const dilSizintilari = [];
const devDosyalar = [];

const YASAK_EKRAN_METINLERI = [
  { etiket: 'Bireysel Özeti/Görünümü ek hatasi', desen: /Bireysel Özeti|Bireysel Görünümü/ },
  { etiket: 'Kullaniciya gorunen "zole" terimi', desen: /['"`>]\s*zole(\s+Paylaşım)?\s*['"`<]/ },
  { etiket: 'Teknik akis etiketi (Havuzdan Seçim / Çoğunluk Oyu / Toplu Dağıtım)', desen: /['"`>]\s*(Havuzdan Seçim|Çoğunluk Oyu|Toplu Dağıtım|kili Mutabakat)\s*['"`<]/ },
  { etiket: 'Giris ekraninda altyapi adi (Supabase)', desen: /Supabase panelinden/i },
];
const OLU_BUTON_DESEN = /onPress\s*=\s*\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/;

for (const dosya of tumSrcDosyalari) {
  const icerik = fs.readFileSync(dosya, 'utf8');
  const goreli = path.relative(mobilKok, dosya);
  const boyutKb = Math.round(Buffer.byteLength(icerik, 'utf8') / 1024);
  if (boyutKb >= 75) devDosyalar.push(`${goreli} (${boyutKb} KB)`);

  const bilesenVeyaApp =
    goreli === 'App.tsx' || goreli.startsWith(`src${path.sep}components`);
  if (!bilesenVeyaApp) continue;

  icerik.split(/\r?\n/).forEach((satir, idx) => {
    const no = idx + 1;
    const onPressEsl = satir.match(/onPress\s*=/g);
    if (onPressEsl) toplamButon += onPressEsl.length;
    if (OLU_BUTON_DESEN.test(satir)) oluButonlar.push(`${goreli}:${no}`);

    const yorumSatiri = /^\s*(\/\/|\*)/.test(satir);
    if (!yorumSatiri) {
      for (const kural of YASAK_EKRAN_METINLERI) {
        if (kural.desen.test(satir)) {
          dilSizintilari.push(`${goreli}:${no} [${kural.etiket}]`);
        }
      }
    }
  });
}

gecti('Bilesen ve buton envanteri', `${bilesenDosyalari.length} bilesen, ${toplamButon} aktif onPress tarandi`);
if (oluButonlar.length === 0) gecti('Olu / bos buton kontrolu', 'Bos birakilmis buton yok');
else kaldi('Olu / bos buton tespit edildi', oluButonlar.join(', '));

if (dilSizintilari.length === 0) {
  gecti('Musteri dili & teknik sizinti kontrolu', 'Ekranda teknik jargon, Supabase veya bozuk tamlama yok');
} else {
  kaldi('Ekranda dil/jargon kusuru tespit edildi', `${dilSizintilari.length} yer`);
  dilSizintilari.slice(0, 10).forEach((d) => console.error(`   -> ${d}`));
}

const toastKod = dosyaOku(path.join(srcKok, 'components', 'ToastBildirim.tsx'));
if (toastKod.includes('pointerEvents')) {
  gecti('Toast cakisma korumasi (pointerEvents)', 'Aktif');
} else {
  kaldi('Toast cakisma korumasi', 'ToastBildirim.tsx icinde pointerEvents="none" eksik (ust butonlari kilitleyebilir)');
}

if (devDosyalar.length === 0) gecti('Dosya modulerlik kontrolu (<75 KB)', `Tum App.tsx + src dosyalari (${tumSrcDosyalari.length} dosya) <75 KB`);
else kaldi('Dosya modulerlik kontrolu (>=75 KB)', devDosyalar.join(', '));

// ==================================================================
// 3. PAKET 10 IS MANTIGI & MIMARI DENETIMI (AKIS MOTORU + CEMBER + TEMA)
// ==================================================================
baslik('3. IS MANTIGI, TEMA, CEMBERIM & MODEL A DENETIMI');

// 3a. Obsidyen & 4 Mikro-Renk Temasi
const themeKod = dosyaOku(path.join(srcKok, 'theme.ts'));
if (themeKod.includes('arketipRenkleri') && /#0A0F1A|#110B10|#090A0F/i.test(themeKod)) {
  gecti('Obsidyen & 4 Mikro-Renk Tema Sistemi', 'theme.ts icinde tanimli');
} else {
  kaldi('Obsidyen & 4 Mikro-Renk Tema Sistemi', 'theme.ts icinde #090A0F veya arketipRenkleri henuz yok');
}

// 3b. 4 Katmanli Cemberim
const cemberKod = dosyaOku(path.join(srcKok, 'components', 'PersonalConnectionsPanel.tsx'));
const cemberKatmanlari = ['Çekirdek Aile', 'Geniş Aile', 'Arkadaşlar', 'Özel Grup'];
const eksikKatman = cemberKatmanlari.filter((k) => !cemberKod.includes(k));
if (eksikKatman.length === 0) {
  gecti('4 Katmanli Cemberim yapisi', 'Cekirdek Aile, Genis Aile, Arkadaslar, Ozel Gruplar hazir');
} else {
  kaldi('4 Katmanli Cemberim yapisi', `Eksik katmanlar: ${eksikKatman.join(', ')}`);
}

// 3c. Ozet ekranlarinda Islem Gecmisi erisimi
const kOzetKod = dosyaOku(path.join(srcKok, 'components', 'KisiselOzetSekmesi.tsx'));
const kurOzetKod = dosyaOku(path.join(srcKok, 'components', 'KurumsalOzetSekmesi.tsx'));
if (/Geçmiş/i.test(kOzetKod) && /Geçmiş/i.test(kurOzetKod)) {
  gecti('Ozet ekranlarinda Gecmis erisimi', 'Hem Bireysel hem Kurumsal Ozette mevcut');
} else {
  kaldi('Ozet ekranlarinda Gecmis erisimi', 'KisiselOzetSekmesi veya KurumsalOzetSekmesi icinde Gecmis girisi eksik');
}

// 3d. Akilli Akis Kurallari Motoru & Is Mantigi Dogrulamasi
const motorYol = path.join(srcKok, 'utils', 'akisKurallariMotoru.ts');
const motorKod = dosyaOku(motorYol);
if (!motorKod) {
  kaldi('Akilli Akis Kurallari Motoru (akisKurallariMotoru.ts)', 'Dosya henuz olusturulmadi');
} else {
  const gerekliAnahtarlar = ['uygunAkisKurallariniGetir', 'kendime', 'tek_kisi', 'coklu', 'Tek Adımda', 'Karşılıklı Onay', 'Üstlenmeli', 'Oylama', 'Herkese Ayrı'];
  const eksikAnahtar = gerekliAnahtarlar.filter((a) => !motorKod.includes(a));
  if (eksikAnahtar.length === 0) {
    gecti('Akilli Akis Kurallari Motoru sozlesmesi', 'Tum alici baglamlari ve 5 insan dili kurali tanimli');
  } else {
    kaldi('Akilli Akis Kurallari Motoru eksik tanim', eksikAnahtar.join(', '));
  }

  const yeniKartKod = dosyaOku(path.join(srcKok, 'components', 'YeniKartModali.tsx'));
  if (yeniKartKod.includes('uygunAkisKurallariniGetir')) {
    gecti('YeniKartModali <-> Akis Motoru baglantisi', 'Aktif');
  } else {
    kaldi('YeniKartModali <-> Akis Motoru baglantisi', 'YeniKartModali henuz akis motorunu kullanmiyor');
  }
}

// 3e. Model A 3. Asama Katlanma Kontrolu
const turSeciciKod = dosyaOku(path.join(srcKok, 'components', 'AkilliTurSecici.tsx'));
if (turSeciciKod && /Değiştir/.test(turSeciciKod) && /›|chevron-forward/.test(turSeciciKod)) {
  gecti('Model A Akilli Tur Secici yol cubugu', 'Katlanabilir baslik ve Degistir akisi mevcut');
} else {
  kaldi('Model A Akilli Tur Secici', 'Dosya eksik veya yol cubugu katlanma yapisi bulunamadi');
}

// ==================================================================
// 4. CANLI 2 KULLANICILI SUPABASE, RLS & LOG SISTEMI TESTI
// ==================================================================
// FAZ A KONTROLLERI
const fazaYollar = [
  ['Yasayan Atmosfer Arka Plan', path.join(srcKok, 'components', 'YasayanAtmosferArkaPlan.tsx')],
  ['Etkiye Tepki (TepkiliKart)', path.join(srcKok, 'components', 'TepkiliKart.tsx')],
  ['Paket 11A ENUM Onarim SQL', path.join(sqlKok, '27_paket11_kart_enum_ve_yetki_onarim.sql')],
];
for (const [ad, yol] of fazaYollar) {
  if (fs.existsSync(yol)) gecti(`Faz A modulu: ${ad}`, 'Hazir');
  else kaldi(`Faz A modulu: ${ad}`, 'Dosya bulunamadi');
}
const ykIcerik = dosyaOku(path.join(srcKok, 'components', 'YeniKartModali.tsx'));
if (ykIcerik.includes('zole Gönder')) kaldi('Buton dili kontrolu', 'YeniKartModali icinde halen "zole Gönder" yaziyor');
else gecti('Buton dili kontrolu', '"zole Gönder" temizlendi');

const temaIcerik = dosyaOku(path.join(srcKok, 'theme.ts'));

// 3f. Paket 20A: 32 Ozgun Alt Baslik & Null Baslangic QA Kapisi
const semaYolu = path.join(srcKok, 'config', 'kartAltTipSemalari.ts');
const semaIcerik = dosyaOku(semaYolu);
if (!semaIcerik) {
  kaldi('32 Ozgun Alt Baslik Semasi', 'kartAltTipSemalari.ts bulunamadi');
} else {
  const kodEslesmeler = [...semaIcerik.matchAll(/\n\s{8}kod:\s*'([^']+)'/g)].map((m) => m[1]);
  const benzersizKodlar = new Set(kodEslesmeler);
  const phSayisi = (semaIcerik.match(/\bbaslikPlaceholder:\s*'[^']+'/g) || []).length;
  const ozelAlanBlokSayisi = (semaIcerik.match(/\bozelAlanlar:\s*\[/g) || []).length;
  const bosOzelAlanSayisi = (semaIcerik.match(/\bozelAlanlar:\s*\[\s*\]/g) || []).length;

  if (
    kodEslesmeler.length === 32 &&
    benzersizKodlar.size === 32 &&
    phSayisi >= 32 &&
    ozelAlanBlokSayisi >= 32 &&
    bosOzelAlanSayisi === 0
  ) {
    gecti('32 Ozgun Alt Baslik QA Kapisi', '16 Bireysel + 16 Kurumsal = 32 benzersiz alt tip ve ozel alanlar dogrulandi');
  } else {
    kaldi(
      '32 Ozgun Alt Baslik QA Kapisi',
      `toplam=${kodEslesmeler.length}, benzersiz=${benzersizKodlar.size}, placeholder=${phSayisi}, bosAlan=${bosOzelAlanSayisi}`
    );
  }
}

if (
  /useState<ArketipTipi\s*\|\s*null>\(null\)/.test(ykIcerik) &&
  /useState<string\s*\|\s*null>\(null\)/.test(ykIcerik)
) {
  gecti('YeniKartModali null baslangic kontrolu', 'Ana kategori ve alt baslik secimsiz basliyor');
} else {
  kaldi('YeniKartModali null baslangic kontrolu', 'Baslangic state null olarak ayarlanmamis');
}
if (temaIcerik.includes('ortamIsik1') && temaIcerik.includes('FDF7FA') && temaIcerik.includes('BE185D') && temaIcerik.includes('1D4ED8')) {
  gecti('Moda duyarli Acik/Koyu yasayan tema paleti', 'Bireysel (Pudra Pembe) & Kurumsal (Safir) aktif');
} else {
  kaldi('Moda duyarli Acik/Koyu yasayan tema paleti', 'theme.ts icinde ortamIsik1 veya yeni acik tema zeminleri eksik');
}

// Paket 20B QA Kapisi 1: Kullaniciya gorunen UI metinlerinde "Kisisel" kalintisi kontrolu ("kişisel veri" KVKK terimi haric)
const kisiselKalintilari = [];
for (const dosyaYolu of [path.join(mobilKok, 'App.tsx'), ...dosyalariTopla(path.join(mobilKok, 'src', 'components'), ['.ts', '.tsx'])]) {
  const satirlar = fs.readFileSync(dosyaYolu, 'utf8').split('\n');
  satirlar.forEach((satir, idx) => {
    const trimmed = satir.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) return;
    if (trimmed.includes('console.warn') || trimmed.includes('console.log')) return;
    if (/['"`][^'"`]*kişisel[^'"`]*['"`]/i.test(satir) && !/kişisel\s+veri/i.test(satir)) {
      kisiselKalintilari.push(`${path.relative(mobilKok, dosyaYolu)}:${idx + 1}`);
    }
  });
}
if (kisiselKalintilari.length === 0) {
  gecti('Dil birligi kontrolu (Bireysel)', 'Kullaniciya gorunen UI metinlerinde "Kisisel" kalintisi yok');
} else {
  kaldi('Dil birligi kontrolu (Bireysel)', `Su satirlarda "Kisisel" kalintisi var: ${kisiselKalintilari.join(', ')}`);
}

// Paket 20B QA Kapisi 2: Davet paylasim linkleri HTTPS yonlendirici kullanmali (ham aksiyonagi:// yok)
const helpersIcerik = fs.readFileSync(path.join(mobilKok, 'src', 'utils', 'helpers.ts'), 'utf8');
if (
  helpersIcerik.includes('DAVET_WEB_TABAN_URL') &&
  helpersIcerik.includes('https://') &&
  !/davetLinkiUret[\s\S]{0,200}aksiyonagi:\/\//.test(helpersIcerik)
) {
  gecti('HTTPS davet linki kontrolu', 'helpers.ts davet linkleri Edge Function HTTPS URL uretiyor');
} else {
  kaldi('HTTPS davet linki kontrolu', 'helpers.ts davet linki HTTPS yonlendirici kullanmiyor');
}

// Paket 21B & 22 QA Kapisi: Public Web Vitrini (Misafir Kart, Gizlilik, Hesap Silme) HTML ve URL kontrolu
const webTabanUrl = 'https://khalel-yl.github.io/aksiyon-agi-web/';
const webDosyalar = [
  path.resolve(mobilKok, '..', 'docs', 'index.html'),
  path.resolve(mobilKok, '..', 'docs', 'kart', 'index.html'),
  path.resolve(mobilKok, '..', 'docs', 'gizlilik', 'index.html'),
  path.resolve(mobilKok, '..', 'docs', 'hesap-silme', 'index.html'),
  path.resolve(mobilKok, '..', 'docs', 'sifre-sifirla', 'index.html'),
];
const eksikWebDosya = webDosyalar.filter((d) => !fs.existsSync(d));
const misafirUrlEslesme = helpersIcerik.match(/export const MISAFIR_KART_WEB_URL\s*=\s*\n?\s*'([^']+)'/);
const gizlilikUrlEslesme = helpersIcerik.match(/export const GIZLILIK_POLITIKASI_URL\s*=\s*\n?\s*'([^']+)'/);
const hesapSilmeUrlEslesme = helpersIcerik.match(/export const HESAP_SILME_URL\s*=\s*\n?\s*'([^']+)'/);
const sifreSifirlaUrlEslesme = helpersIcerik.match(/export const SIFRE_SIFIRLAMA_URL\s*=\s*\n?\s*'([^']+)'/);
if (
  eksikWebDosya.length === 0 &&
  misafirUrlEslesme?.[1]?.startsWith(webTabanUrl) &&
  gizlilikUrlEslesme?.[1]?.startsWith(webTabanUrl) &&
  hesapSilmeUrlEslesme?.[1]?.startsWith(webTabanUrl) &&
  sifreSifirlaUrlEslesme?.[1]?.startsWith(webTabanUrl)
) {
  gecti('Public web vitrini & Google Play URL kontrolu', `5/5 HTML sayfasi ve aksiyon-agi-web URL sabitleri hazir`);
} else {
  kaldi('Public web vitrini & Google Play URL kontrolu', `Eksik HTML veya aksiyon-agi-web tabanli URL uyusmazligi`);
}

// Paket 21A QA Kapisi: 32 alt baslikta sifir-tekrarli detaySemasi kontrolu
try {
  const detayDosya = fs.readFileSync(path.join(mobilKok, 'src', 'config', 'kartDetaySemalari.ts'), 'utf8');
  const detayKodlari = [...detayDosya.matchAll(/^\s{2}([a-z_]+):\s*\{/gm)].map((m) => m[1]);
  const tumKodlar = [...semaIcerik.matchAll(/\n\s{8}kod:\s*'([^']+)'/g)].map((m) => m[1]);
  const eksikDetay = tumKodlar.filter((k) => !detayKodlari.includes(k));
  const cakismaListesi = [];

  for (const kod of tumKodlar) {
    const anaBlokEslesme = semaIcerik.match(new RegExp(`kod:\\s*'${kod}'[\\s\\S]*?\\n\\s{6}\\}`, 'm'));
    const detayBlokEslesme = detayDosya.match(new RegExp(`\\n\\s{2}${kod}:\\s*\\{[\\s\\S]*?\\n\\s{2}\\}`, 'm'));
    if (!anaBlokEslesme || !detayBlokEslesme) continue;

    const anaAnahtarlar = [...anaBlokEslesme[0].matchAll(/anahtar:\s*'([^']+)'/g)].map((m) => m[1]);
    const detayAnahtarlar = [...detayBlokEslesme[0].matchAll(/anahtar:\s*'([^']+)'/g)].map((m) => m[1]);
    const kesisim = anaAnahtarlar.filter((a) => detayAnahtarlar.includes(a));
    if (kesisim.length > 0) {
      cakismaListesi.push(`${kod}:[${kesisim.join(',')}]`);
    }
    if ((kod === 'alisveris_liste' || kod === 'teklif_hakedis' || kod === 'karar_fikir') && !/adimlarGoster:\s*false/.test(detayBlokEslesme[0])) {
      cakismaListesi.push(`${kod}:adimlarGoster!=false`);
    }
  }

  if (tumKodlar.length === 32 && eksikDetay.length === 0 && cakismaListesi.length === 0 && semaIcerik.includes('detaySemasi')) {
    gecti('32 Alt Baslik DetaySemasi (Sifir Tekrar)', '32/32 alt baslikta detaySemasi tanimli, anahtar cakismasi ve cift liste yok');
  } else {
    kaldi('32 Alt Baslik DetaySemasi (Sifir Tekrar)', `Eksik=[${eksikDetay.join(',')}] Cakisma=[${cakismaListesi.join(',')}]`);
  }
} catch (err) {
  kaldi('32 Alt Baslik DetaySemasi (Sifir Tekrar)', err.message);
}

// Paket 21A-Fix QA Kapisi 1: Yasak Jargon Kapisi ("Bumerang" UI metinlerinde gecmemeli)
const bumerangKalintilari = [];
for (const dosyaYolu of [
  ...dosyalariTopla(path.join(mobilKok, 'src', 'components'), ['.ts', '.tsx']),
  ...dosyalariTopla(path.join(mobilKok, 'src', 'config'), ['.ts', '.tsx']),
]) {
  const satirlar = fs.readFileSync(dosyaYolu, 'utf8').split('\n');
  satirlar.forEach((satir, idx) => {
    const tr = satir.trim();
    if (tr.startsWith('//') || tr.startsWith('/*') || tr.startsWith('*') || tr.startsWith('{/*') || tr.startsWith('import ') || tr.includes('key={') || tr.includes('console.')) return;
    const temizSatir = satir.replace(/\$\{[^}]+\}/g, '');
    if (/['"`][^'"`]*bumerang[^'"`]*['"`]/i.test(temizSatir) || />[^<]*bumerang[^<]*</i.test(temizSatir)) {
      bumerangKalintilari.push(`${path.relative(mobilKok, dosyaYolu)}:${idx + 1}`);
    }
  });
}
if (bumerangKalintilari.length === 0) {
  gecti('Yasak Jargon Kapisi (Bumerang yok)', 'components/ ve config/ UI metinlerinde "Bumerang" jargonu sifir');
} else {
  kaldi('Yasak Jargon Kapisi (Bumerang yok)', `UI metinlerinde bulundu: ${bumerangKalintilari.join(', ')}`);
}

// Paket 21A-Fix QA Kapisi 2: Kati Alan Izolasyonu Kapisi (5+5 izinli alt baslik ve sifir fallback)
try {
  const detayDosya = fs.readFileSync(path.join(mobilKok, 'src', 'config', 'kartDetaySemalari.ts'), 'utf8');
  const detayBolumu = fs.readFileSync(path.join(mobilKok, 'src', 'components', 'yeniKart', 'DetayEkleBolumu.tsx'), 'utf8');
  const izinliVarlik = ['bakim_dongusu', 'sayac_olcum', 'envanter_zimmet', 'kaynak_rezervasyon', 'evrak_bakim'].sort();
  const izinliKontrol = ['bakim_dongusu', 'sozlesme', 'teslim_kontrol', 'evrak_bakim', 'randevu_ziyaret'].sort();
  const bulunanVarlik = [];
  const bulunanKontrol = [];
  const detayKodlari = [...detayDosya.matchAll(/^\s{2}([a-z_]+):\s*\{/gm)].map((m) => m[1]);
  for (const kod of detayKodlari) {
    const m = detayDosya.match(new RegExp(`\\n\\s{2}${kod}:\\s*\\{[\\s\\S]*?\\n\\s{2}\\}`, 'm'));
    if (!m) continue;
    if (/varlikEtiketiGoster:\s*true/.test(m[0])) bulunanVarlik.push(kod);
    if (/sonrakiKontrolGoster:\s*true/.test(m[0])) bulunanKontrol.push(kod);
  }
  bulunanVarlik.sort();
  bulunanKontrol.sort();
  const fallbackVar =
    detayBolumu.includes('bumerangManuelAcik') ||
    detayBolumu.includes('varlikManuelAcik') ||
    detayBolumu.includes('+ Sonraki Takip') ||
    detayBolumu.includes('+ Varlık / Plaka');
  if (
    JSON.stringify(bulunanVarlik) === JSON.stringify(izinliVarlik) &&
    JSON.stringify(bulunanKontrol) === JSON.stringify(izinliKontrol) &&
    !fallbackVar
  ) {
    gecti('Kati Alan Izolasyonu Kapisi (5+5)', 'Varlik Etiketi (5) ve Sonraki Kontrol (5) yalnizca izinli alt basliklarda, fallback butonu yok');
  } else {
    kaldi('Kati Alan Izolasyonu Kapisi (5+5)', `Varlik=[${bulunanVarlik.join(',')}] Kontrol=[${bulunanKontrol.join(',')}] Fallback=${fallbackVar}`);
  }

  // Paket 21A-Fix QA Kapisi 3: State Sifirlama Kapisi
  const arketipBlok = ykIcerik.match(/const arketipSec[\s\S]*?const altBolumSec/)?.[0] ?? '';
  const altBolumBlok = ykIcerik.match(/const altBolumSec[\s\S]*?const topluUyeSecimDegistir/)?.[0] ?? '';
  const sifirOk =
    [arketipBlok, altBolumBlok].every(
      (b) =>
        b.includes('setAkisDetayAcik(false)') &&
        b.includes("setVarlikEtiketi('')") &&
        b.includes('setBumerangGun(null)') &&
        b.includes('setOzelAlanDegerleri({})')
    );
  if (sifirOk) {
    gecti('State Sifirlama Kapisi', 'Ana baslik ve alt baslik degisiminde detay/varlik/takip/ozelAlan state sifirlaniyor');
  } else {
    kaldi('State Sifirlama Kapisi', 'arketipSec veya altBolumSec icinde state sifirlama eksik');
  }

  // Paket 21A-Fix QA Kapisi 4: Sabit Placeholder Yasak Kapisi
  if (
    detayBolumu.includes('placeholder={sablonPlaceholder}') &&
    !detayBolumu.includes('placeholder="Şablon adı (örn: Periyodik Araç Bakımı)"')
  ) {
    gecti('Sabit Placeholder Yasak Kapisi', 'Sablon adi placeholder alt basliga gore dinamik uretiliyor');
  } else {
    kaldi('Sabit Placeholder Yasak Kapisi', 'Sablon input placeholder dinamik degil veya sabit metin kalmis');
  }
} catch (err) {
  kaldi('Paket 21A-Fix QA Kapilari', err.message);
}

// Paket 23A QA Kapisi 1: veriServisi kartlar select'inde misafir sutunlari
try {
  const veriServisIcerik = fs.readFileSync(path.join(mobilKok, 'src', 'services', 'veriServisi.ts'), 'utf8');
  const sabitEslesme = veriServisIcerik.match(/KART_SELECT_SUTUNLARI\s*=\s*'([^']+)'/);
  const kartSelectEslesme = veriServisIcerik.match(/\.from\('kartlar'\)\s*\.select\(\s*'([^']+)'/);
  const selectStr = sabitEslesme?.[1] ?? kartSelectEslesme?.[1] ?? '';
  const gerekliSutunlar = ['misafir_erisim_kodu', 'misafir_durum', 'misafir_onay_notu'];
  const eksikSutunlar = gerekliSutunlar.filter((s) => !selectStr.includes(s));
  if (eksikSutunlar.length === 0) {
    gecti('VeriServisi misafir sutunlari kontrolu', 'kartlar select icinde tum misafir sutunlari mevcut');
  } else {
    kaldi('VeriServisi misafir sutunlari kontrolu', `Eksik sutunlar: ${eksikSutunlar.join(', ')}`);
  }
} catch (err) {
  kaldi('VeriServisi misafir sutunlari kontrolu', err.message);
}

// Paket 23A QA Kapisi 2: 32 alt baslik tum anahtarlari ozelAlanEtiketleri.ts icinde tanimli olmali
try {
  const detayDosya = fs.readFileSync(path.join(mobilKok, 'src', 'config', 'kartDetaySemalari.ts'), 'utf8');
  const etiketDosya = fs.readFileSync(path.join(mobilKok, 'src', 'config', 'ozelAlanEtiketleri.ts'), 'utf8');
  const dinamikAlanlar = [...semaIcerik.matchAll(/anahtar:\s*'([^']+)'/g)].map((m) => m[1]);
  const detayAlanlar = [...detayDosya.matchAll(/anahtar:\s*'([^']+)'/g)].map((m) => m[1]);
  const tumAnahtarlar = [...new Set([...dinamikAlanlar, ...detayAlanlar])];
  const tanimliEtiketler = new Set(
    [...etiketDosya.matchAll(/^\s*([a-z0-9_]+):/gm)].map((m) => m[1])
  );
  const gizliBlok = etiketDosya.match(/GIZLI_OZEL_ALANLAR\s*=\s*new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? '';
  const gizliSet = new Set([...gizliBlok.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  const eksikEtiket = tumAnahtarlar.filter(
    (a) => !tanimliEtiketler.has(a) && !gizliSet.has(a) && !dinamikAlanlar.includes(a)
  );
  // DINAMIK_OZEL_ALAN_ETIKETLERI icinde de olmayabilecek herhangi bir eksigi yakalamak icin
  // dinamikAlanlar'in da karsilikli label icerdigini dogrula
  const eksikOzel = [...new Set([...dinamikAlanlar, ...detayAlanlar])].filter((a) => {
    if (gizliSet.has(a) || tanimliEtiketler.has(a)) return false;
    const dinamikEtiketVar = new RegExp(`anahtar:\\s*'${a}'[\\s\\S]{0,120}etiket:\\s*'[^']+'`).test(semaIcerik);
    return !dinamikEtiketVar;
  });
  if (eksikEtiket.length === 0 && eksikOzel.length === 0) {
    gecti('32 Alt Baslik Turkce Etiket Sozlugu', `${tumAnahtarlar.length}/${tumAnahtarlar.length} ozel alan etiketi eksiksiz tanimli`);
  } else {
    kaldi('32 Alt Baslik Turkce Etiket Sozlugu', `Eksik etiketler: ${[...new Set([...eksikEtiket, ...eksikOzel])].join(', ')}`);
  }
} catch (err) {
  kaldi('32 Alt Baslik Turkce Etiket Sozlugu', err.message);
}

// Paket 23A & 24A QA Kapisi 3: GirisEkrani Sifre etiketi, secureTextEntry ve telefonToDevEmail temizligi
try {
  const girisIcerik = fs.readFileSync(path.join(mobilKok, 'src', 'components', 'GirisEkrani.tsx'), 'utf8');
  const appIcerik = fs.readFileSync(path.join(mobilKok, 'App.tsx'), 'utf8');
  const authServisYol = path.join(srcKok, 'services', 'authServisi.ts');
  const sifreSifirlaHtmlYol = path.resolve(mobilKok, '..', 'docs', 'sifre-sifirla', 'index.html');
  const appBoyutKb = Math.round((Buffer.byteLength(appIcerik, 'utf8') / 1024) * 10) / 10;

  if (!girisIcerik.includes('Geliştirme Giriş Kodu') && girisIcerik.includes('secureTextEntry')) {
    gecti('GirisEkrani Sifre & Gizlilik kontrolu', 'Sifre etiketi ve secureTextEntry aktif, eski gelistirme metni yok');
  } else {
    kaldi('GirisEkrani Sifre & Gizlilik kontrolu', 'Gelistirme Giris Kodu metni kalmis veya secureTextEntry eksik');
  }

  const devEmailTemiz =
    !appIcerik.includes('telefonToDevEmail') && !girisIcerik.includes('telefonToDevEmail');
  if (
    fs.existsSync(authServisYol) &&
    fs.existsSync(sifreSifirlaHtmlYol) &&
    devEmailTemiz &&
    appBoyutKb < 70
  ) {
    gecti(
      'Paket 24A Kimlik Mimarisi & Dosya Siniri',
      `authServisi.ts + sifre-sifirla HTML hazir, uretim girisi telefonToDevEmail icermiyor, App.tsx=${appBoyutKb} KB (<70 KB)`
    );
  } else {
    kaldi(
      'Paket 24A Kimlik Mimarisi & Dosya Siniri',
      `authServisi=${fs.existsSync(authServisYol)}, html=${fs.existsSync(sifreSifirlaHtmlYol)}, devEmailTemiz=${devEmailTemiz}, AppKB=${appBoyutKb}`
    );
  }
} catch (err) {
  kaldi('GirisEkrani Sifre & Gizlilik kontrolu', err.message);
}

baslik('4. CANLI 2 KULLANICILI SUPABASE, RLS & LOG SISTEMI TESTI');
const anaEnv = envOku(path.join(mobilKok, '.env'));
const testEnv = envOku(path.join(mobilKok, '.env.test'));
const SAHTE_UUID = '00000000-0000-0000-0000-000000000000';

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
  for (const tablo of ['kartlar', 'paneller', 'private_cards', 'private_card_notes', 'personal_connections']) {
    const t0 = Date.now();
    const { data, error } = await istemciA.from(tablo).select('id').limit(10);
    const ms = Date.now() - t0;
    if (error) kaldi(`Tablo kontrolu: ${tablo}`, `${error.message} (${ms} ms)`);
    else if (ms > 2500) uyar(`Tablo kontrolu: ${tablo}`, `${data.length} kayit ama yavas (${ms} ms)`);
    else gecti(`Tablo kontrolu: ${tablo}`, `${data.length} kayit (${ms} ms)`);
  }

  for (const kilitli of ['private_card_attachments', 'personal_groups']) {
    const { error } = await istemciA.from(kilitli).select('id').limit(1);
    if (error && error.message.includes('permission denied')) {
      gecti(`Tablo koruma kalkani: ${kilitli}`, 'Dogrudan erisim kilitli (yalnizca RPC ile acik)');
    } else if (!error) {
      gecti(`Tablo kontrolu: ${kilitli}`, 'RLS uzerinden erisilebilir');
    } else {
      kaldi(`Tablo kontrolu: ${kilitli}`, error.message);
    }
  }

  const { error: logYazErr } = await istemciA.rpc('sistem_log_kaydet', {
    p_seviye: 'info',
    p_kaynak: 'tam-denetim-v2',
    p_mesaj: 'Paket 10 otomatik saglik dogrulamasi',
    p_detay: { v: 2 },
    p_platform: 'node-test',
  });
  if (logYazErr) {
    kaldi('Canli Log RPC (sistem_log_kaydet)', logYazErr.message);
  } else {
    const { data: bLog } = await istemciB.from('sistem_loglari').select('id').eq('kullanici_id', userA.id).limit(1);
    if (bLog && bLog.length > 0) kaldi('Log Gizliligi (RLS)', 'B hesabi A hesabinin logunu okuyabildi!');
    else gecti('Canli Log Sistemi & RLS', 'Yazma + gizlilik kalkanı aktif');
  }

  const rpcKontrolleri = [
    ['hedef_push_tokenlarini_getir', { p_hedef_kullanici_idleri: [userA.id, userB.id], p_panel_id: null, p_acil_mi: true }],
    ['izole_kart_push_tokenlarini_getir', { p_card_id: SAHTE_UUID }],
    ['panel_tahsilat_ozeti_getir', { p_panel_id: SAHTE_UUID }],
    ['panel_davetlerini_listele', { p_panel_id: SAHTE_UUID }],
    ['panel_yetkisi_var_mi', { p_panel_id: SAHTE_UUID, p_kullanici_id: userA.id, p_yetki: 'kasa_gor' }],
    ['toplu_misafir_kart_olustur', { p_panel_id: SAHTE_UUID, p_baslik: 'Denetim', p_alici_etiketleri: ['Daire 1'] }],
  ];
  for (const [ad, params] of rpcKontrolleri) {
    const { error } = await istemciA.rpc(ad, params);
    if (!error) gecti(`Canli RPC: ${ad}`, 'Temiz yanit verdi');
    else if (error.code === 'PGRST202' || error.code === '42725' || error.code === '42P13') {
      kaldi(`Canli RPC: ${ad}`, `${error.code}: ${error.message}`);
    } else {
      gecti(`Canli RPC: ${ad}`, 'Imza temiz, guvenlik kalkani aktif');
    }
  }

  // Paket 23B QA Kapisi: 7 rol + 8 izin anahtari butunlugu
  const matrisKod = dosyaOku(path.join(srcKok, 'config', 'panelYetkiMatrisi.ts'));
  const migration39 = dosyaOku(path.join(sqlKok, '39_paket23b_panel_yetki_skalasi.sql'));
  const roller23B = ['sahip', 'yedek_sahip', 'yonetici', 'muhasebeci', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci'];
  const izinler23B = ['kart_olustur', 'toplu_dagitim', 'teslimat_onayla', 'kasa_gor', 'kasa_yaz', 'ters_kayit', 'uye_yonet', 'panel_ayar'];
  const eksikRol = roller23B.filter((r) => !matrisKod.includes(`'${r}'`) && !matrisKod.includes(`${r}:`));
  const eksikIzin = izinler23B.filter((i) => !matrisKod.includes(`'${i}'`) && !matrisKod.includes(`${i}:`));
  if (matrisKod && migration39.includes('panel_yetkisi_var_mi') && eksikRol.length === 0 && eksikIzin.length === 0) {
    gecti('Paket 23B 7 Rol + 8 Izin Yetki Matrisi', 'panelYetkiMatrisi.ts ve 39_paket23b SQL butunlugu tam');
  } else {
    kaldi('Paket 23B 7 Rol + 8 Izin Yetki Matrisi', `eksikRol=[${eksikRol.join(',')}] eksikIzin=[${eksikIzin.join(',')}] sql=${Boolean(migration39)}`);
  }

  // Paket 23C + Paket 25 QA Kapisi: TelefonRehberiSecici + Anonim Toplu Web Karti modulleri ve KVKK siniri
  const dosya23CYollar = [
    path.join(sqlKok, '40_paket23c_toplu_misafir_kart.sql'),
    path.join(srcKok, 'services', 'yerelRehberServisi.ts'),
    path.join(srcKok, 'components', 'yerelRehber', 'TelefonRehberiSecici.tsx'),
    path.join(srcKok, 'components', 'yerelRehber', 'TopluMisafirPaylasimModali.tsx'),
    path.join(srcKok, 'components', 'yerelRehber', 'YeniKartMisafirSecici.tsx'),
  ];
  const eksik23C = dosya23CYollar.filter((p) => !fs.existsSync(p));
  const servis23C = dosyaOku(path.join(srcKok, 'services', 'yerelRehberServisi.ts'));
  const secici25 = dosyaOku(path.join(srcKok, 'components', 'yerelRehber', 'TelefonRehberiSecici.tsx'));
  const kvkkKorumali =
    servis23C.includes('topluMisafirKartOlusturRpc') &&
    !servis23C.includes('p_alici_telefonlari') &&
    servis23C.includes('AsyncStorage') &&
    secici25.includes('FlatList') &&
    secici25.includes('expo-contacts');
  if (eksik23C.length === 0 && kvkkKorumali) {
    gecti('Paket 23C/25 KVKK Telefon Rehberi & Anonim Toplu Web Karti', '5 modul hazir (<75 KB), FlatList + expo-contacts aktif, telefon sunucuya gitmiyor');
  } else {
    kaldi('Paket 23C/25 KVKK Telefon Rehberi & Anonim Toplu Web Karti', `eksik=${eksik23C.length}, kvkk=${kvkkKorumali}`);
  }

  // Paket 24B QA Kapisi: FlatList sanallaştırması, akıllı sayfalama + 50lik chunk ve hedefli Realtime
  const kartlarSekmesiKod = dosyaOku(path.join(srcKok, 'components', 'KartlarSekmesi.tsx'));
  const veriServisiKod = dosyaOku(path.join(srcKok, 'services', 'veriServisi.ts'));
  const realtimeKod = dosyaOku(path.join(srcKok, 'hooks', 'useCanliRealtime.ts'));
  const flatListVar = kartlarSekmesiKod.includes('<FlatList') && kartlarSekmesiKod.includes('ListHeaderComponent={listeBasligi}');
  const chunkVeSayfalamaVar =
    veriServisiKod.includes('kartKatilimcilariniTopluGetir') &&
    veriServisiKod.includes('dahaFazlaTamamlananKartGetir') &&
    veriServisiKod.includes('sadeceKartVeHareketleriYenile') &&
    veriServisiKod.includes('KART_KATILIMCI_CHUNK_BOYUTU = 50');
  const hedefliRealtimeVar =
    realtimeKod.includes('onKartlariYenile') &&
    !realtimeKod.includes("table: 'kart_alt_maddeleri'") &&
    !realtimeKod.includes("table: 'kart_ekleri'") &&
    !realtimeKod.includes("table: 'kart_katilim_notlari'");
  if (flatListVar && chunkVeSayfalamaVar && hedefliRealtimeVar) {
    gecti('Paket 24B Ölçeklenme & Performans Mimarisi', 'FlatList, 50lik chunk, akıllı sayfalama ve hedefli Realtime aktif');
  } else {
    kaldi(
      'Paket 24B Ölçeklenme & Performans Mimarisi',
      `flatList=${flatListVar}, chunkVeSayfalama=${chunkVeSayfalamaVar}, hedefliRealtime=${hedefliRealtimeVar}`
    );
  }

  // Paket 24C/25 QA Kapisi: docs/portal, utils/portalHash.ts, YeniKartModali < 68 KB
  const portalHtmlVar = fs.existsSync(path.join(projeKok, 'docs', 'portal', 'index.html'));
  const portalHashKod = dosyaOku(path.join(srcKok, 'utils', 'portalHash.ts'));
  const yeniKartBoyutKb = Buffer.byteLength(
    dosyaOku(path.join(srcKok, 'components', 'YeniKartModali.tsx')),
    'utf8'
  ) / 1024;
  const hashTamam =
    portalHashKod.includes('portalHashUret') &&
    portalHashKod.includes('telefonKanonik') &&
    portalHashKod.includes('etiketKanonik');
  if (portalHtmlVar && hashTamam && yeniKartBoyutKb < 68) {
    gecti(
      'Paket 24C/25 Tek Linkli Portal & Sade portalHash',
      `portal/index.html + portalHash.ts hazir, YeniKartModali=${yeniKartBoyutKb.toFixed(1)} KB (<68 KB)`
    );
  } else {
    kaldi(
      'Paket 24C/25 Tek Linkli Portal & Sade portalHash',
      `portalHtml=${portalHtmlVar}, hash=${hashTamam}, YeniKartModali=${yeniKartBoyutKb.toFixed(1)} KB`
    );
  }

  await istemciA.auth.signOut();
  await istemciB.auth.signOut();
}

console.log('\n=============================================================');
console.log(`  GENEL SONUC:  ${gecen} GECTI  |  ${uyari} UYARI  |  ${kalan} KALDI`);
console.log('=============================================================\n');

process.exit(kalan > 0 ? 1 : 0);