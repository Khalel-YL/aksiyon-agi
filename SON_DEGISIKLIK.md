# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **Veritabanı (`supabase/06_sureli_qr_ve_link_davetleri.sql`):** `public.panel_davetleri` tablosu RLS ile oluşturuldu; `sureli_davet_olustur`, `panel_davetlerini_listele`, `sureli_davet_iptal_et`, `davet_onizleme_getir` ve `sureli_davet_ile_katil` `SECURITY DEFINER` RPC fonksiyonları eklendi.
- **Paketler ve Yapılandırma:** `expo-camera`, `react-native-svg`, `expo-linking` ve `react-native-qrcode-svg` kuruldu; `mobil/app.json` içine `aksiyonagi` şeması ve iOS/Android kamera izinleri eklendi.
- **Yönetici QR ve Davet Yönetimi:** `PanellerSekmesi.tsx` ve yeni `PanelDavetModali.tsx` ile süre/limit seçimi, beyaz zeminli QR kod kartı, kopyalama, paylaşım, iptal ve davet geçmişi eklendi.
- **QR Tarayıcı, Önizleme ve Deep Link:** Yeni `QrTarayiciModali.tsx` (`CameraView`), `KodaGoreKatilModali.tsx` (`davet_onizleme_getir` + `sureli_davet_ile_katil` desteği) ve `App.tsx` içine `Linking` deep link yakalama eklendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile geçti.
- `git status` kontrolünde `.env` ve `mobil/.env` dosyalarının izlenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/06_sureli_qr_ve_link_davetleri.sql` (yeni)
- `mobil/app.json`
- `mobil/package.json` & `mobil/package-lock.json`
- `mobil/src/types.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PanelDavetModali.tsx` (yeni)
- `mobil/src/components/QrTarayiciModali.tsx` (yeni)
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/KodaGoreKatilModali.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
