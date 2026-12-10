# Son Değişiklik (Paket 26 — `expo-contacts/legacy`, İtiraz/Düzeltme Akışı, Madde Kilidi & `1.0.1` OTA)

## Tarih ve Özet
- **Tarih:** 2026-12-11
- `TelefonRehberiSecici.tsx` & `setup.ts`: `expo-contacts` yerine `expo-contacts/legacy` API importuna geçildi.
- `supabase/43_paket26_itiraz_duzeltme_ve_madde_kilidi.sql`: `kartlar` (`misafir_itiraz_notu`, `misafir_itiraz_tarihi`, `revizyon_no`, `'itiraz_edildi'`), `trg_kart_alt_maddesi_kilit_kontrol` kesin madde kilidi trigger'ı, `kart_alt_maddesi_sil` ve `kart_duzelt_ve_tekrar_onaya_sun` RPC'leri canlıya uygulandı.
- `misafir-kart-api` (v8, `--no-verify-jwt`), `docs/kart/index.html` & `docs/portal/index.html`: `itiraz_et` akışı, stale revizyon/madde koruması (`409`), eksik madde kart içi onay uyarısı ve `Düzeltme İstendi` rozetleri eklendi ve `aksiyon-agi-web` (`main`) reposuna pushlandı.
- Mobil (`KartDetayDuzeltmeKutusu.tsx`, `KartDetayModali.tsx`, `KartDetayMisafirKutusu.tsx`, `KartlarSekmesi.tsx`, `KartDetayZamanCizelgesi.tsx`): Onay sonrası madde kilidi, onay öncesi madde silme, `odenen_tutar > 0` tutar kilidi, tek tıkla düzeltme ve `yerelEklenenOdeme` çift sayım sıfırlaması eklendi.

## Doğrulama
- `npm run dogrula` (`mobil/`):
  - `npx tsc --noEmit`: 0 hata
  - `npm run test:tam`: 50/50 geçti (`87` dosya `< 75 KB`; `KartDetayModali.tsx` 69.92 KB)
  - `npm run test:ui`: 12/12 paket, 51/51 test geçti
  - `npm run test:aksiyon`: 17/17 canlı E2E aksiyon testi geçti

## Değişen Dosyalar
- `supabase/43_paket26_itiraz_duzeltme_ve_madde_kilidi.sql`, `supabase/functions/misafir-kart-api/index.ts`
- `docs/kart/index.html`, `docs/portal/index.html`
- `mobil/src/components/yerelRehber/TelefonRehberiSecici.tsx`, `mobil/src/types.ts`, `mobil/src/services/veriServisi.ts`
- `mobil/src/components/kartDetay/KartDetayDuzeltmeKutusu.tsx`, `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/kartDetay/KartDetayMisafirKutusu.tsx`, `mobil/src/components/kartDetay/KartDetayZamanCizelgesi.tsx`, `mobil/src/components/kartDetay/KartBumerangVeErteleBolumu.tsx`, `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/testler/ui/setup.ts`, `mobil/testler/ui/paket25bOnarimlar.test.tsx`, `mobil/testler/ui/portalVeYerelYedek.test.tsx`, `mobil/testler/ui/paket26ItirazVeKilit.test.tsx`, `mobil/testler/aksiyon-testi.mjs`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
