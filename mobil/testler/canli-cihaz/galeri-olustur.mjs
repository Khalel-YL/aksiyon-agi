import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ekranlarDir = path.join(__dirname, 'ekranlar');
const maestroCiktiDir = path.join(ekranlarDir, 'maestro-cikti');

if (!fs.existsSync(ekranlarDir)) {
  fs.mkdirSync(ekranlarDir, { recursive: true });
}

function pngleriTopla(dir, sonuc = []) {
  if (!fs.existsSync(dir)) return sonuc;
  for (const girdi of fs.readdirSync(dir, { withFileTypes: true })) {
    const tam = path.join(dir, girdi.name);
    if (girdi.isDirectory()) {
      pngleriTopla(tam, sonuc);
    } else if (girdi.isFile() && girdi.name.toLowerCase().endsWith('.png')) {
      if (tam.includes(`${path.sep}takeScreenshot${path.sep}`)) {
        sonuc.push(tam);
      }
    }
  }
  return sonuc;
}

// Maestro ciktilarindaki en guncel takeScreenshot/*.png dosyalarini ekranlar/ kokune kopyala
const maestroPngler = pngleriTopla(maestroCiktiDir);
maestroPngler.sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs);
for (const kaynak of maestroPngler) {
  const ad = path.basename(kaynak);
  if (/^\d{2}-/.test(ad)) {
    fs.copyFileSync(kaynak, path.join(ekranlarDir, ad));
  }
}

const dosyalar = fs
  .readdirSync(ekranlarDir)
  .filter((f) => f.toLowerCase().endsWith('.png'))
  .sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));

const tarih = new Date().toLocaleString('tr-TR');

const kartlarHtml = dosyalar
  .map(
    (ad) => `
    <figure class="card" onclick="openLightbox('${ad}')">
      <img src="${encodeURIComponent(ad)}" alt="${ad}" loading="lazy" />
      <figcaption>${ad}</figcaption>
    </figure>`
  )
  .join('\n');

const html = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <title>Aksiyon Ağı — Canlı Cihaz Görsel QA Galerisi</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #0b1120; color: #e2e8f0; padding: 24px; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px; border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 20px; color: #f8fafc; }
    .meta { color: #94a3b8; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .card { margin: 0; background: #131c31; border: 1px solid #24314c; border-radius: 14px; overflow: hidden; cursor: zoom-in; transition: transform .15s ease, border-color .15s ease; }
    .card:hover { transform: translateY(-2px); border-color: #38bdf8; }
    .card img { width: 100%; height: auto; display: block; background: #020617; }
    .card figcaption { padding: 10px 12px; font-size: 12px; font-weight: 600; color: #cbd5e1; word-break: break-word; }
    .lightbox { position: fixed; inset: 0; background: rgba(2, 6, 23, 0.92); display: none; align-items: center; justify-content: center; flex-direction: column; padding: 24px; z-index: 999; }
    .lightbox.open { display: flex; }
    .lightbox img { max-width: 92vw; max-height: 86vh; border-radius: 12px; border: 1px solid #334155; }
    .lightbox p { margin-top: 12px; font-size: 14px; color: #f1f5f9; }
  </style>
</head>
<body>
  <header>
    <h1>Aksiyon Ağı — Canlı Cihaz Görsel QA Galerisi</h1>
    <div class="meta">Toplam Kare: <strong>${dosyalar.length}</strong> · Oluşturma: ${tarih}</div>
  </header>
  <main class="grid">
    ${kartlarHtml || '<p>Henüz ekran görüntüsü bulunamadı.</p>'}
  </main>
  <div id="lb" class="lightbox" onclick="this.classList.remove('open')">
    <img id="lb-img" src="" alt="" />
    <p id="lb-cap"></p>
  </div>
  <script>
    function openLightbox(name) {
      document.getElementById('lb-img').src = encodeURIComponent(name);
      document.getElementById('lb-cap').textContent = name;
      document.getElementById('lb').classList.add('open');
    }
  </script>
</body>
</html>`;

const raporYolu = path.join(ekranlarDir, 'rapor.html');
fs.writeFileSync(raporYolu, html, 'utf8');
console.log(`Galeri guncellendi (${dosyalar.length} kare): ${raporYolu}`);
