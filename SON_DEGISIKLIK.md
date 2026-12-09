# Son Değişiklik Kaydı (`SON_DEGISIKLIK.md`)

## Tarih ve Özet
- **Tarih:** 9 Aralık 2026 — **Paket 22B Canlı Uçtan Uca QA Doğrulaması & Kalıcı Tarayıcı/Cihaz QA Kuralı**
- **Canlı Web Kartı Tarayıcı QA (`390x844`):** `https://khalel-yl.github.io/aksiyon-agi-web/kart/` gerçek Chrome tarayıcısında açılıp test edildi; `AKSİYON AĞI · DİJİTAL KART`, `Tarih`, `Öncelik`, `Not`, madde tikleme (`1/2 tamamlandı` + reload kalıcılığı) ve onay (`Alıcı Onayladı ✓`, `"Otomatik QA onayı"`) 0 konsol hatası ve 0 taşmayla doğrulandı; 3 ekran görüntüsü gözle incelendi.
- **Maestro Akışı & Temizlik:** USB/ADB bu ortamda bağlı olmadığından [05-misafir-web-karti.yaml](file:///c:/Users/Halit/Desktop/aksiyon-agi/mobil/testler/canli-cihaz/05-misafir-web-karti.yaml) akışı hazırlandı; geçici `[CANLI-WEB-QA] Test` kartı ve bağlı tüm kayıtlar sıfır artıkla temizlendi.
- **Kalıcı QA Kuralı:** `AGENTS.md` ve `mobil/AGENTS.md` içine canlı tarayıcı (mobil viewport) ve USB bağlıysa Maestro görsel QA zorunluluğu eklendi.

## Doğrulama
- Canlı Chrome (`390x844`): 3/3 ekran görüntüsü + reload + onay doğrulandı (`0` konsol hatası, `0` taşma).
- Veritabanı temizlik sorgusu: `kalan_kart=0`, `kalan_madde=0`, `kalan_hareket=0`, `kalan_bildirim=0`.
- `mobil/` içinde `npx tsc --noEmit`: 0 hata.

## Değişen Dosyalar
- `AGENTS.md`, `mobil/AGENTS.md`
- `mobil/testler/canli-cihaz/05-misafir-web-karti.yaml`
- `mobil/testler/canli-cihaz/ekranlar/web-01-acilis.png`, `web-02-madde-tikli.png`, `web-03-onaylandi.png`
- `SON_DEGISIKLIK.md`
