# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 21B — Uygulamasız Misafir Web Kartı, Telefon Eşleştirme, GitHub Actions Cron ve 5 Katmanlı Doğrulama)
- **Veritabanı & Edge Function:** `supabase/36_paket21b_misafir_web_karti.sql` canlıya uygulandı (`misafir_*` sütunları, `telefon_son10_normalize`, `evrensel_kart_olustur` misafir desteği, `misafir_gecmis_kartlarimi_eslestir`) ve `misafir-kart-api` (`--no-verify-jwt`) deploy edildi.
- **Dijital İş Fişi Web Sayfası & Cron:** `docs/kart/index.html` mobil uyumlu web kartı (`https://khalel-yl.github.io/aksiyon-agi/kart/`) ve `.github/workflows/akilli-bildirim-cron.yml` (`*/20 * * * *`) eklendi.
- **Mobil UI & Görsel Düzeltme:** `YeniKartHedefSecici`/`YeniKartModali`'na `Uygulamasız Kişi` ve otomatik WhatsApp paylaşımı; `KartlarSekmesi`/`KartDetayModali`'na misafir onay rozetleri; `App.tsx`'e geçmiş kart eşleştirme; `KurumsalOzetSekmesi`'ne `+16px` alt `paddingBottom` eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **40 GEÇTİ | 0 UYARI | 0 KALDI**
- `npm run test:ui`: **3/3 suite, 17/17 test GEÇTİ**
- `npm run test:aksiyon`: **12 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `supabase/36_paket21b_misafir_web_karti.sql`, `supabase/functions/misafir-kart-api/index.ts`
- `docs/kart/index.html`, `.github/workflows/akilli-bildirim-cron.yml`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
- `mobil/App.tsx`, `mobil/src/types.ts`, `mobil/src/utils/helpers.ts`, `mobil/src/services/veriServisi.ts`, `mobil/src/components/YeniKartModali.tsx`, `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`, `mobil/src/components/KartlarSekmesi.tsx`, `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/testler/tam-denetim.mjs`, `mobil/testler/aksiyon-testi.mjs`, `mobil/testler/ui/yeniKart32AltTip.test.tsx`, `mobil/testler/ui/kartDetayMekanikleri.test.tsx`
