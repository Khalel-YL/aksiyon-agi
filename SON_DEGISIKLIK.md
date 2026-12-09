# Son Değişiklik Kaydı — Paket 23A

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 23A)
- **9 P0 Kritik Onarım:** `veriServisi.ts` `kartlar` select'ine 8 eksik `misafir_*` sütunu eklenip açılış sorguları paralelleştirildi; `misafir-kart-api` (v5) & `bildirimServisi.ts` push payload anahtarları eşitlendi; `YeniKartModali.tsx` içinde `paylasimTipi`, sözleşme/onay `tutar` kaydı ve senkron `evrenselKilitRef` double-submit koruması eklendi; `ModernTarihSaatSecici.tsx` Hook sırası, `KisiselOzetSekmesi.tsx` "Aktif Kartlar" yönlendirmesi, `KartlarSekmesi.tsx` bağımlılık/Bireysel rozet metinleri ve `KurumsalOzetSekmesi.tsx` birleşik kasa filtresi düzeltildi.
- **Giriş, İlk Deneyim ve 32 Alt Başlık Uyumu:** `GirisEkrani.tsx` `Şifre` alanı (`secureTextEntry`, göz ikonu, `KeyboardAvoidingView`) ve `App.tsx` çift oturum kilidi/hata mesajı iyileştirildi; başlangıç hoş geldin kartı güncellendi; `YeniKartHedefSecici.tsx` çift "Uygulamasız Kişi" butonu temizlendi; 87/87 anahtarlı ortak `ozelAlanEtiketleri.ts` sözlüğü oluşturulup 32 alt başlık kodları eşitlendi.
- **Edge Functions & 75 KB Hijyen:** `akilli-bildirim-motoru` (v2) ve `push-gonder` (v1) canlıya alındı; yetim `OnboardingModali.tsx` silindi; `.gitignore` içine `supabase/.temp/` eklendi; `App.tsx` (67.35 KB), `KurumsalOzetSekmesi.tsx` (67.27 KB) ve `KartDetayModali.tsx` (65.79 KB) modülerleştirildi.

## Doğrulama
- `npx tsc --noEmit`: 0 hata.
- `npm run test:tam`: **43 GECTI | 0 UYARI | 0 KALDI**.
- `npm run test:ui`: **5/5 paket, 22/22 test geçti** (`paket23aUyumluluk.test.tsx` dahil).
- `npm run test:aksiyon`: **12/12 geçti**.

## Değişen Dosyalar
- `mobil/App.tsx`, `mobil/src/components/UstBaslikCubugu.tsx`, `mobil/src/components/BireyselModallar.tsx`, `mobil/src/hooks/useCanliRealtime.ts`
- `mobil/src/services/veriServisi.ts`, `mobil/src/services/bildirimServisi.ts`, `mobil/src/utils/akisKurallariMotoru.ts`, `mobil/src/utils/helpers.ts`
- `mobil/src/config/ozelAlanEtiketleri.ts`, `mobil/src/components/GirisEkrani.tsx`, `mobil/src/components/YeniKartModali.tsx`, `mobil/src/components/yeniKart/ModernTarihSaatSecici.tsx`, `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`, `mobil/src/components/KartlarSekmesi.tsx`, `mobil/src/components/KurumsalOzetSekmesi.tsx`, `mobil/src/components/kurumsalOzet/KurumsalOngoruVeDagilim.tsx`
- `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/IzoleKartDetayModali.tsx`, `mobil/src/components/OnboardingModali.tsx` (silindi)
- `supabase/functions/misafir-kart-api/index.ts`, `supabase/functions/akilli-bildirim-motoru/index.ts`, `.gitignore`
- `mobil/testler/tam-denetim.mjs`, `mobil/testler/ui/paket23aUyumluluk.test.tsx`, `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
