# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 9 Aralık 2026 — **Paket 24A**
- `supabase/41_paket24a_kimlik_ve_hesap_silme.sql` canlıya uygulandı: `public.kullanicilar` tablosuna `eposta`, `telefon_dogrulandi_mi`, `auth_yontemi` eklendi; `auth_user_id` ve `telefon_e164` nullable yapılıp `kullanicilar_auth_user_id_fkey (ON DELETE SET NULL)` eklendi; `misafir_gecmis_kartlarimi_eslestir` telefon doğrulaması yoksa `0` dönecek şekilde kapatıldı; `hesabimi_sil` `eposta` ve `telefon_dogrulandi_mi` temizleyecek şekilde güncellendi.
- `supabase/functions/hesap-sil/index.ts` (v1, JWT korumalı) deploy edilerek profil anonimleştirme + `auth.users` kalıcı silme akışı devreye alındı; `supabase/functions/akilli-bildirim-motoru/index.ts` (v3, `--no-verify-jwt`) son 30 gün tek toplu sorgu + bellek içi `Map` ile N+1 sorgu sorunundan arındırıldı.
- `docs/sifre-sifirla/index.html` oluşturuldu, `docs/gizlilik/index.html`, `docs/hesap-silme/index.html` ve `docs/index.html` güncellenerek sıfır geçmişli tek temiz commit ile `Khalel-YL/aksiyon-agi-web` (`main`) reposuna pushlandı.
- Mobilde `mobil/src/services/authServisi.ts` kuruldu; `GirisEkrani.tsx` gerçek E-posta/Şifre + satır içi Şifremi Unuttum akışına geçirildi, `HesapModali.tsx` `hesabiTamamenSil` Edge Function çağrısına bağlandı, `App.tsx` `< 70 KB` (69,7 KB) sınırında tutuldu (`package.json` ve `app.json` dokunulmadı).

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **48 GECTI | 0 UYARI | 0 KALDI**
- `npm run test:ui`: **8/8 suite, 36/36 test geçti**
- `npm run test:aksiyon`: **15/15 canlı E2E adımı geçti** (Adım 15: numara gaspı koruması `eslesen_adet=0` ve `hesap-sil` ile `auth.users` silme + sıfır artık doğrulandı)
- Supabase `get_advisors(security)`: **0 yeni güvenlik bulgusu**
- Canlı web: `https://khalel-yl.github.io/aksiyon-agi-web/sifre-sifirla/` **HTTP 200**, 0 sayfa konsol hatası

## Değişen Dosyalar
- `supabase/41_paket24a_kimlik_ve_hesap_silme.sql`
- `supabase/functions/hesap-sil/index.ts`
- `supabase/functions/akilli-bildirim-motoru/index.ts`
- `docs/sifre-sifirla/index.html`, `docs/hesap-silme/index.html`, `docs/gizlilik/index.html`, `docs/index.html`
- `mobil/src/services/authServisi.ts`, `mobil/src/services/veriServisi.ts`, `mobil/src/types.ts`, `mobil/src/utils/helpers.ts`
- `mobil/src/components/GirisEkrani.tsx`, `mobil/src/components/HesapModali.tsx`, `mobil/src/components/BireyselModallar.tsx`, `mobil/App.tsx`
- `mobil/testler/tam-denetim.mjs`, `mobil/testler/aksiyon-testi.mjs`, `mobil/testler/ui/kimlikVeHesapSilme.test.tsx`, `mobil/testler/ui/paket23aUyumluluk.test.tsx`, `mobil/testler/ui/hesapModaliUyumluluk.test.tsx`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
