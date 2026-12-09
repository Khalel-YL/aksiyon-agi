# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-10 (Paket 25)
- **Sadeleştirme:** `YerelRehberModali.tsx`, `YerelRehberYedekBolumu.tsx` ve `yerelYedekServisi.ts` silindi; `portalHashUret`, `telefonKanonik`, `etiketKanonik` fonksiyonları `mobil/src/utils/portalHash.ts` dosyasına taşındı; `yerelRehberServisi.ts` ve panel çekmecesi sadeleştirildi.
- **Gerçek Telefon Rehberi (`expo-contacts`):** `expo-contacts` kuruldu, `mobil/app.json` `1.0.1` sürümüne (`READ_CONTACTS` + `expo-contacts` eklentisi) güncellendi; `FlatList` tabanlı `TelefonRehberiSecici.tsx` eklendi ve `YeniKartMisafirSecici.tsx` Tek Kişi / Çoklu Kişi olarak sadeleştirildi.
- **7 Ekran Kusuru & Web Fişi:** `AKSIYON_ETIKETLERI.misafir_onayladi` ve `KartDetayZamanCizelgesi.tsx` web alıcısı adı düzeltildi; `docs/kart/index.html` ve `misafir-kart-api` (v6) ile onay sonrası alt madde kilidi ve genel `"Kişi"` gizlemesi uygulandı; `KartDetayMisafirKutusu.tsx` (`Onaylı Fişi Paylaş`) ve `KartDetayModali.tsx` alt başlık tekrarı temizlendi; `docs/gizlilik/index.html` güncellenip `aksiyon-agi-web` reposuna temiz commit ile pushlandı.

## Doğrulama
- `mobil/` içinde `npm run dogrula` 0 hata ile geçti:
  - `npx tsc --noEmit`: 0 hata
  - `npm run test:tam`: 50 GECTI | 0 UYARI | 0 KALDI (tüm dosyalar `< 75 KB`)
  - `npm run test:ui`: 10/10 suite, 43/43 test geçti
  - `npm run test:aksiyon`: 16/16 canlı E2E geçti

## Değişen Dosyalar
- Silinenler: `mobil/src/components/yerelRehber/YerelRehberModali.tsx`, `mobil/src/components/yerelRehber/YerelRehberYedekBolumu.tsx`, `mobil/src/services/yerelYedekServisi.ts`
- Eklenenler: `mobil/src/utils/portalHash.ts`, `mobil/src/components/yerelRehber/TelefonRehberiSecici.tsx`
- Güncellenenler: `mobil/app.json`, `mobil/package.json`, `mobil/package-lock.json`, `mobil/App.tsx`, `mobil/src/types.ts`, `mobil/src/services/yerelRehberServisi.ts`, `mobil/src/components/PanellerSekmesi.tsx`, `mobil/src/components/PanelIslemleriModallari.tsx`, `mobil/src/components/YeniKartModali.tsx`, `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`, `mobil/src/components/yerelRehber/YeniKartMisafirSecici.tsx`, `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/kartDetay/KartDetayMisafirKutusu.tsx`, `mobil/src/components/kartDetay/KartDetayZamanCizelgesi.tsx`, `docs/kart/index.html`, `docs/gizlilik/index.html`, `supabase/functions/misafir-kart-api/index.ts`, `mobil/testler/*`, `ortak/PROJE_DURUMU.md`
