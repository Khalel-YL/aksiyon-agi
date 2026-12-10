# Son Değişiklik (Paket 25B — 1.0.1 Gerçek Cihaz Kusur Onarımları & Preview OTA)

## Tarih ve Özet
- **Tarih:** 2026-12-11
- `App.tsx` & `GirisEkrani.tsx`: `getSession()` ile `INITIAL_SESSION` arasındaki yarış durumu `oturumYuklemePromiseRef` ile giderildi; yükleme sırasında `Hazırlanıyor...` korunur ve `Tekrar Dene` butonu tam genişliğini korur.
- `TelefonRehberiSecici.tsx`: Android status bar SafeArea (`StatusBar.currentHeight`) eklendi; `getPermissionsAsync` + `pageSize: 300` sayfalı okuma, null-safe alan okuma ve teknik hata detayı eklendi.
- `KartDetayModali.tsx`: Kapanmış kartta `Tahsilat / Ödeme İşle` gizlendi, ödeme sonrası anlık tutar + zaman çizelgesi kaydı + `Alert` eklendi, ödenmemiş bakiyede `Tamamla` onayı eklendi ve tutarlı `onay` kartının kategori rozetinin ezilmesi düzeltildi.
- `helpers.ts` (`genelMisafirEtiketiMi`), `KartlarSekmesi.tsx`, `KartDetayMisafirKutusu.tsx`, `docs/kart/index.html` & `misafir-kart-api` (v7): `"Gizli"` yer tutucuları temizlendi, 32 alt başlık web/mobil eşitlendi, onaylı misafir kartında çelişkili `Bekliyor` rozeti gizlendi.

## Doğrulama
- `npm run dogrula` (`mobil/`):
  - `npx tsc --noEmit`: 0 hata
  - `npm run test:tam`: 50/50 geçti (tüm 86 dosya < 75 KB; en büyük `KartDetayModali.tsx` 67.79 KB)
  - `npm run test:ui`: 11/11 test paketi, 48/48 test geçti
  - `npm run test:aksiyon`: 16/16 canlı E2E aksiyon testi geçti
- `misafir-kart-api` v7 (`--no-verify-jwt`) canlıya alındı; `docs/` sıfır geçmişli tek commit ile `aksiyon-agi-web` (`main`) reposuna pushlandı.

## Değişen Dosyalar
- `mobil/App.tsx`, `mobil/src/components/GirisEkrani.tsx`, `mobil/src/types.ts`, `mobil/src/utils/helpers.ts`
- `mobil/src/components/yerelRehber/TelefonRehberiSecici.tsx`
- `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/kartDetay/KartDetayMisafirKutusu.tsx`, `mobil/src/components/KartlarSekmesi.tsx`
- `docs/kart/index.html`, `supabase/functions/misafir-kart-api/index.ts`
- `mobil/testler/ui/setup.ts`, `mobil/testler/ui/portalVeYerelYedek.test.tsx`, `mobil/testler/ui/paket25bOnarimlar.test.tsx`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
