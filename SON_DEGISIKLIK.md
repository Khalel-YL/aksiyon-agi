# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 21B)
- **Gerçek UI Etkileşim Test Altyapısı (`npm run test:ui`):** `mobil/package.json` `devDependencies` altına `jest`, `jest-expo`, `@testing-library/react-native` ve `@types/jest` eklenerek (native `dependencies` ve `app.json` değiştirilmeden) gerçek render + `fireEvent.press` test ortamı kuruldu ve `npm run dogrula` hattına bağlandı.
- **32 Alt Başlık ve Çekirdek Akış UI Testleri:** `mobil/testler/ui/` altında `yeniKart32AltTip.test.tsx`, `kartDetayMekanikleri.test.tsx` ve `kurumsalVeKopruler.test.tsx` yazıldı; 32 alt başlık matrisi, katı 5+5 izolasyon, state sıfırlama, zorunlu görsel kanıt, kapanan kart kilidi, duyuru modu, kasa izolasyonu ve HTTPS davet linkleri test edildi.
- **UI Testinin Yakaladığı Gerçek Hata Onarımı:** `PanelKopruleriModali.tsx` içinde `seciliHedefId` ilk render'da zaten bağlı olan panelde takılı kalıyor ve `digerPaneller` filtrelendikten sonra güncellenmiyordu; `useEffect` senkronizasyonu eklenerek düzeltildi.
- **Kalıcı QA Kuralı:** `AGENTS.md` ve `mobil/AGENTS.md` dosyalarına tüm UI değişikliklerinde gerçek render + `fireEvent.press` testi zorunluluğu eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **39 GEÇTİ | 0 UYARI | 0 KALDI**
- `npm run test:ui`: **3/3 test paketi, 15/15 test GEÇTİ**
- `npm run test:aksiyon`: **11 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `AGENTS.md`, `mobil/AGENTS.md`, `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
- `mobil/package.json`, `mobil/package-lock.json`, `mobil/tsconfig.json`, `mobil/jest.config.js`
- `mobil/src/components/PanelKopruleriModali.tsx`
- `mobil/testler/ui/setup.ts`, `mobil/testler/ui/testYardimcilari.ts`, `mobil/testler/ui/yeniKart32AltTip.test.tsx`, `mobil/testler/ui/kartDetayMekanikleri.test.tsx`, `mobil/testler/ui/kurumsalVeKopruler.test.tsx`
