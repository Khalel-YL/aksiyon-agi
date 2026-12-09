# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 24C — Tek Linkli Sakin/Müşteri Portalı, Şifreli Yerel Rehber Yedekleme ve Konsolide Preview OTA)
- **Canlı Veritabanı ve Edge Function:** `supabase/42_paket24c_portal_ve_rate_limit.sql` ile `paneller.portal_kodu`, `kartlar.misafir_portal_aktif`/`misafir_portal_hash`, `portal_deneme_gunlugu` (RLS kapalı `service_role`-özel rate limit) ve `toplu_misafir_kart_olustur` güncellendi; `misafir-portal-api` (`--no-verify-jwt`) canlıya alındı.
- **Web Portalı (`docs/portal/index.html`):** Mobil öncelikli tek linkli portal sayfası ve `docs/gizlilik/index.html` KVKK hash şeffaflık maddesi eklenip `Khalel-YL/aksiyon-agi-web` (`main`) reposuna sıfır geçmişli tek commit olarak pushlandı.
- **Saf-TS Kripto & Şifreli Yerel Yedek:** `yerelYedekServisi.ts` içinde harici/native bağımlılıksız `SHA-256`, `HMAC-SHA256`, `PBKDF2-HMAC-SHA256` (10.000 iterasyon), `SHA-256 CTR + Encrypt-then-MAC` ve `portalHashUret` yazıldı; `YerelRehberModali.tsx` içine **Yedekle / Geri Yükle** sekmesi eklendi.
- **Opt-in Portal Anahtarı & Modülerlik:** `YeniKartMisafirSecici.tsx` ve `TopluMisafirPaylasimModali.tsx` içine opt-in tek portal linki paylaşımı eklendi; `YeniKartModali.tsx` ayrıştırılarak `64.90 KB` (< 68 KB) altına indirildi.

## Doğrulama
- `npx tsc --noEmit`: 0 hata.
- `npm run test:tam`: 50 geçti, 0 uyarı, 0 kaldı.
- `npm run test:ui`: 10/10 test paketi, 42/42 test geçti (`portalVeYerelYedek.test.tsx` dahil).
- `npm run test:aksiyon`: 16/16 canlı uçtan uca aksiyon testi geçti.
- Web Portal HTTP kontrolü: `https://khalel-yl.github.io/aksiyon-agi-web/portal/` HTTP 200 (11.667 bayt).

## Değişen Dosyalar
- `supabase/42_paket24c_portal_ve_rate_limit.sql`
- `supabase/functions/misafir-portal-api/index.ts`
- `docs/portal/index.html`, `docs/gizlilik/index.html`
- `mobil/src/services/yerelYedekServisi.ts`, `mobil/src/services/yerelRehberServisi.ts`, `mobil/src/services/veriServisi.ts`
- `mobil/src/types.ts`, `mobil/src/utils/helpers.ts`, `mobil/App.tsx`, `mobil/src/components/PanelIslemleriModallari.tsx`
- `mobil/src/components/yerelRehber/YerelRehberYedekBolumu.tsx`, `YerelRehberModali.tsx`, `YeniKartMisafirSecici.tsx`, `TopluMisafirPaylasimModali.tsx`
- `mobil/src/components/yeniKart/yeniKartYardimcilari.ts`, `YeniKartSecenekAnahtarlari.tsx`, `YeniKartHedefSecici.tsx`, `mobil/src/components/YeniKartModali.tsx`
- `mobil/testler/ui/portalVeYerelYedek.test.tsx`, `yerelRehberVeTopluMisafir.test.tsx`, `mobil/testler/aksiyon-testi.mjs`, `mobil/testler/tam-denetim.mjs`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
