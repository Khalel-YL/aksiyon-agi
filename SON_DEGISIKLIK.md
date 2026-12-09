# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 21C — Derin Canlı Cihaz Görsel & Scroll Denetimi + Çift Plaka Alanı Onarımı)
- **3 Parçalı Derin Maestro Akışı:** `mobil/testler/canli-cihaz/` altında `02-bireysel-derin.yaml`, `03-kurumsal-derin.yaml`, `04-hesap-ve-koyu-tema.yaml` ve `galeri-olustur.mjs` (`ekranlar/rapor.html`) oluşturuldu; gerçek Android telefonda (`a729470d`) 34 kare (üst+alt scroll ve Koyu Tema dahil) çekilip tek tek incelendi.
- **Yakalanan ve Düzeltilen Kusur (`kartAltTipSemalari.ts`):** Canlı ekran görüntülerinde (`09`–`10` `Evrak / Bakım Takibi` ve `24`–`25` `Bakım Döngüsü`) ana formdaki `Belge / Cihaz / Plaka` / `Varlık / Cihaz / Plaka` alanıyla `Detay Ekle` içindeki `Plaka / Cihaz / Daire` alanının çift göründüğü tespit edilerek `kartAltTipSemalari.ts` içindeki tekrarlı alanlar kaldırıldı.

## Doğrulama
- `npm run dogrula`: **0 hata** (`tsc --noEmit` 0 hata, `test:tam` 39/39, `test:ui` 15/15, `test:aksiyon` 11/11)
- Canlı cihaz Maestro taraması (`a729470d`): **34/34 kare** çekildi ve `ekranlar/rapor.html` üretildi.

## Değişen Dosyalar
- `SON_DEGISIKLIK.md`, `mobil/src/config/kartAltTipSemalari.ts`
- `mobil/testler/canli-cihaz/02-bireysel-derin.yaml`, `mobil/testler/canli-cihaz/03-kurumsal-derin.yaml`, `mobil/testler/canli-cihaz/04-hesap-ve-koyu-tema.yaml`, `mobil/testler/canli-cihaz/galeri-olustur.mjs`, `mobil/testler/canli-cihaz/calistir.ps1`
