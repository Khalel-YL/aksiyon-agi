# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 (Paket 7G)
- `mobil/src/utils/kvkkGorsel.ts` içindeki `Buffer` bağımlılığı tamamen kaldırılarak Hermes uyumlu saf JavaScript `Uint8Array` + base64 encode/decode yardımcılarıyla değiştirildi; `KvkkGorselModali.tsx` üst barına durum çubuğu koruması ve `react-native-svg` ile tam opak mozaik/dama deseni (`#09090B` siyah bant) eklendi.
- `KartDetayModali.tsx` içinde `Toplantı` gibi mali olmayan kartlarda `Tahsilat / Ödeme` rozeti ve `Dekont Çek / Dekont Ekle` görünmesi düzeltildi; teknik alt başlıklar insan diline (`İş / Görev · Karşı Onaylı`, `Randevu / Plan · Süreli Onay` vb.) çevrildi.
- `helpers.ts` içine `altMaddeKonfigurasyonuGetir` eklenerek `YeniKartModali.tsx`, `KartDetayModali.tsx` ve `IzoleKartDetayModali.tsx` içinde bağlama duyarlı alt madde başlıkları, placeholder'lar, mutabakat/ihtilaf kilit kuralları ve kare onay kutusu + `Not` butonu uygulandı.
- `KartlarSekmesi.tsx` (`person-outline`, kırmızı `İhtilaflı` rozeti, `yukleniyor` boş-durum koruması, `"Kişisel Alanın Henüz Yok"`), `YeniKartModali.tsx` (bireysel `Hatırlatma` için `notifications-outline`) ve `GecmisSekmesi.tsx` (çift tekrar ön ek temizliği) güncellendi.

## Doğrulama
- `Select-String` ile `mobil/src/` içinde global `Buffer` veya `buffer` importu kalmadığı doğrulandı (0 eşleşme).
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (çıkış kodu: 0).

## Değişen Dosyalar
- `mobil/src/utils/kvkkGorsel.ts`
- `mobil/src/components/KvkkGorselModali.tsx`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/GecmisSekmesi.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
