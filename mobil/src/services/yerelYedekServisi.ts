// Saf TypeScript (harici/native bağımlılıksız) SHA-256, HMAC-SHA256, PBKDF2 ve CTR şifreleme servisi
// Paket 24C: Portal tuzlu hash üretimi + Parolalı şifreli yerel rehber yedekleme/geri yükleme

const YEDEK_ONEKI = 'AKSIYON-YEDEK-V1.';
const PBKDF2_ITERASYON = 10000;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const len = data.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function utf8Encode(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
      }
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

function utf8Decode(bytes: Uint8Array): string {
  let res = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      res += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] & 0x3f;
      res += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      res += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
    } else {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      const b3 = bytes[i++] & 0x3f;
      const cp = ((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3;
      const adj = cp - 0x10000;
      res += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
    }
  }
  return res;
}

const B64_ALFABE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALFABE[(n >> 18) & 63];
    out += B64_ALFABE[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64_ALFABE[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64_ALFABE[n & 63] : '=';
  }
  return out;
}

function base64ToBytes(b64: string): Uint8Array {
  const temiz = b64.replace(/\s+/g, '');
  if (temiz.length % 4 !== 0) {
    throw new Error('Geçersiz Base64 uzunluğu.');
  }
  const out: number[] = [];
  for (let i = 0; i < temiz.length; i += 4) {
    const c0 = B64_ALFABE.indexOf(temiz[i]);
    const c1 = B64_ALFABE.indexOf(temiz[i + 1]);
    const c2 = temiz[i + 2] === '=' ? 0 : B64_ALFABE.indexOf(temiz[i + 2]);
    const c3 = temiz[i + 3] === '=' ? 0 : B64_ALFABE.indexOf(temiz[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      throw new Error('Geçersiz Base64 karakteri.');
    }
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out.push((n >> 16) & 0xff);
    if (temiz[i + 2] !== '=') out.push((n >> 8) & 0xff);
    if (temiz[i + 3] !== '=') out.push(n & 0xff);
  }
  return new Uint8Array(out);
}

export function sha256Hex(metin: string): string {
  const ozet = sha256Bytes(utf8Encode(metin));
  let hex = '';
  for (let i = 0; i < ozet.length; i++) {
    hex += ozet[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const blokBoyutu = 64;
  const k = key.length > blokBoyutu ? sha256Bytes(key) : key;
  const ipad = new Uint8Array(blokBoyutu + data.length);
  const opad = new Uint8Array(blokBoyutu + 32);
  for (let i = 0; i < blokBoyutu; i++) {
    const kb = i < k.length ? k[i] : 0;
    ipad[i] = kb ^ 0x36;
    opad[i] = kb ^ 0x5c;
  }
  ipad.set(data, blokBoyutu);
  const ic = sha256Bytes(ipad);
  opad.set(ic, blokBoyutu);
  return sha256Bytes(opad);
}

export function pbkdf2HmacSha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations = PBKDF2_ITERASYON,
  dkLen = 64
): Uint8Array {
  const blokSayisi = Math.ceil(dkLen / 32);
  const sonuc = new Uint8Array(blokSayisi * 32);
  const saltVeIndex = new Uint8Array(salt.length + 4);
  saltVeIndex.set(salt);

  for (let b = 1; b <= blokSayisi; b++) {
    saltVeIndex[salt.length] = (b >>> 24) & 0xff;
    saltVeIndex[salt.length + 1] = (b >>> 16) & 0xff;
    saltVeIndex[salt.length + 2] = (b >>> 8) & 0xff;
    saltVeIndex[salt.length + 3] = b & 0xff;

    let u = hmacSha256(password, saltVeIndex);
    const t = new Uint8Array(u);
    for (let i = 1; i < iterations; i++) {
      u = hmacSha256(password, u);
      for (let j = 0; j < 32; j++) {
        t[j] ^= u[j];
      }
    }
    sonuc.set(t, (b - 1) * 32);
  }
  return sonuc.slice(0, dkLen);
}

function sha256CtrXor(
  key: Uint8Array,
  iv16: Uint8Array,
  data: Uint8Array
): Uint8Array {
  const out = new Uint8Array(data.length);
  const blokGirdisi = new Uint8Array(key.length + iv16.length + 4);
  blokGirdisi.set(key, 0);
  blokGirdisi.set(iv16, key.length);

  let sayac = 0;
  for (let offset = 0; offset < data.length; offset += 32) {
    const pos = key.length + iv16.length;
    blokGirdisi[pos] = (sayac >>> 24) & 0xff;
    blokGirdisi[pos + 1] = (sayac >>> 16) & 0xff;
    blokGirdisi[pos + 2] = (sayac >>> 8) & 0xff;
    blokGirdisi[pos + 3] = sayac & 0xff;
    const akis = sha256Bytes(blokGirdisi);
    const kalan = Math.min(32, data.length - offset);
    for (let i = 0; i < kalan; i++) {
      out[offset + i] = data[offset + i] ^ akis[i];
    }
    sayac++;
  }
  return out;
}

function rastgeleByteUret(adet: number): Uint8Array {
  const buf = new Uint8Array(adet);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
    return buf;
  }
  for (let i = 0; i < adet; i++) {
    buf[i] = Math.floor(Math.random() * 256);
  }
  return buf;
}

function sabitZamanliEsitMi(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let fark = 0;
  for (let i = 0; i < a.length; i++) {
    fark |= a[i] ^ b[i];
  }
  return fark === 0;
}

export function yerelYedekSifrele(veri: unknown, parola: string): string {
  const temizParola = parola.trim();
  if (temizParola.length < 6) {
    throw new Error('Parola en az 6 karakter olmalıdır.');
  }
  const duzMetin = utf8Encode(JSON.stringify(veri));
  const salt = rastgeleByteUret(16);
  const iv = rastgeleByteUret(16);
  const anahtarlar = pbkdf2HmacSha256(utf8Encode(temizParola), salt, PBKDF2_ITERASYON, 64);
  const encKey = anahtarlar.slice(0, 32);
  const macKey = anahtarlar.slice(32, 64);

  const sifreli = sha256CtrXor(encKey, iv, duzMetin);
  const macVerisi = new Uint8Array(16 + 16 + sifreli.length);
  macVerisi.set(salt, 0);
  macVerisi.set(iv, 16);
  macVerisi.set(sifreli, 32);
  const mac = hmacSha256(macKey, macVerisi);

  const paket = new Uint8Array(16 + 16 + 32 + sifreli.length);
  paket.set(salt, 0);
  paket.set(iv, 16);
  paket.set(mac, 32);
  paket.set(sifreli, 64);
  return YEDEK_ONEKI + bytesToBase64(paket);
}

export function yerelYedekCoz<T = unknown>(yedekMetni: string, parola: string): T {
  const temizYedek = yedekMetni.trim();
  const temizParola = parola.trim();
  if (!temizYedek.startsWith(YEDEK_ONEKI) || temizParola.length < 6) {
    throw new Error('Parola hatalı veya yedek metni bozulmuş.');
  }
  let paket: Uint8Array;
  try {
    paket = base64ToBytes(temizYedek.slice(YEDEK_ONEKI.length));
  } catch {
    throw new Error('Parola hatalı veya yedek metni bozulmuş.');
  }
  if (paket.length < 65) {
    throw new Error('Parola hatalı veya yedek metni bozulmuş.');
  }

  const salt = paket.slice(0, 16);
  const iv = paket.slice(16, 32);
  const mac = paket.slice(32, 64);
  const sifreli = paket.slice(64);

  const anahtarlar = pbkdf2HmacSha256(utf8Encode(temizParola), salt, PBKDF2_ITERASYON, 64);
  const encKey = anahtarlar.slice(0, 32);
  const macKey = anahtarlar.slice(32, 64);

  const macVerisi = new Uint8Array(16 + 16 + sifreli.length);
  macVerisi.set(salt, 0);
  macVerisi.set(iv, 16);
  macVerisi.set(sifreli, 32);
  const beklenenMac = hmacSha256(macKey, macVerisi);

  if (!sabitZamanliEsitMi(mac, beklenenMac)) {
    throw new Error('Parola hatalı veya yedek metni bozulmuş.');
  }

  try {
    const duzBytes = sha256CtrXor(encKey, iv, sifreli);
    return JSON.parse(utf8Decode(duzBytes)) as T;
  } catch {
    throw new Error('Parola hatalı veya yedek metni bozulmuş.');
  }
}

export function telefonKanonik(ham: string): string {
  const rakamlar = String(ham ?? '').replace(/\D/g, '');
  if (rakamlar.length === 10 && rakamlar.startsWith('5')) {
    return '90' + rakamlar;
  }
  if (rakamlar.length === 11 && rakamlar.startsWith('0')) {
    return '9' + rakamlar;
  }
  if (rakamlar.length < 10) return '';
  return rakamlar;
}

const TR_HARF_HARITASI: Record<string, string> = {
  'İ': 'i',
  'I': 'i',
  'ı': 'i',
  'Ş': 's',
  'ş': 's',
  'Ğ': 'g',
  'ğ': 'g',
  'Ü': 'u',
  'ü': 'u',
  'Ö': 'o',
  'ö': 'o',
  'Ç': 'c',
  'ç': 'c',
};

export function etiketKanonik(ham: string): string {
  const metin = String(ham ?? '');
  let donusmus = '';
  for (const ch of metin) {
    donusmus += TR_HARF_HARITASI[ch] ?? ch;
  }
  return donusmus.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function portalHashUret(
  portalKodu: string,
  telefon: string,
  etiket: string
): string {
  const temizKod = String(portalKodu ?? '').trim().toUpperCase();
  const tel = telefonKanonik(telefon);
  const et = etiketKanonik(etiket);
  if (!temizKod || !tel || !et) return '';
  return sha256Hex(`${temizKod}|${tel}|${et}`);
}
