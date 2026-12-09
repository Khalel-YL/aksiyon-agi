# Son Değişiklik Kaydı (`SON_DEGISIKLIK.md`)

## Tarih ve Özet
- **Tarih:** 9 Aralık 2026 — **Paket 22: Yayın Öncesi Tam Güvenlik & Google Play Uyumluluk Analizi + `aksiyon-agi-web` Public Web Vitrini Yayını**
- **Supabase Güvenlik Sertleştirmesi:** Canlı veritabanındaki tüm 43 tablo (RLS aktif), Storage politikaları (`kart-ekleri` gizli) ve 3 Edge Function denetlendi; `telefon_son10_normalize` fonksiyonuna `SET search_path = public` eklendi, `anon` rolüne açık kalan 15 `SECURITY DEFINER` fonksiyondan `PUBLIC/anon` yetkisi kaldırıldı ve çift onaylı `hesabimi_sil` RPC'si (`supabase/37_paket22_guvenlik_sertlestirme.sql`) canlıya uygulandı.
- **Public Web Vitrini (`aksiyon-agi-web`):** `docs/` altında 4 statik Türkçe HTML sayfası (`index.html`, `kart/index.html`, `gizlilik/index.html`, `hesap-silme/index.html`) hazırlanarak sıfır geçmişli tek commit ile `Khalel-YL/aksiyon-agi-web` (`main`) reposuna pushlandı; `helpers.ts` URL sabitleri güncellendi.
- **Google Play Uygulama İçi Uyumluluk:** `mobil/app.json` içine `android.blockedPermissions` (`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`) eklendi (`runtimeVersion` korundu); `HesapModali.tsx` içine **Gizlilik Politikası** bağlantısı ve `"SİL"` çift onaylı **Hesabımı Sil** akışı eklendi.

## Doğrulama
- `mobil/` içinde `npm run dogrula` (`npx tsc --noEmit` + `test:tam` + `test:ui` + `test:aksiyon`) çalıştırıldı.
- `eas update --channel preview` ile OTA güncellemesi yayınlandı.

## Değişen Dosyalar
- `supabase/37_paket22_guvenlik_sertlestirme.sql`
- `docs/index.html`, `docs/gizlilik/index.html`, `docs/hesap-silme/index.html`
- `mobil/app.json`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/HesapModali.tsx`
- `mobil/testler/tam-denetim.mjs`
- `mobil/testler/ui/hesapModaliUyumluluk.test.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
