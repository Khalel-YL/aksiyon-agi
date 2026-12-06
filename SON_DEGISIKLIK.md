# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 (Paket 2)
- `AGENTS.md`, `mobil/AGENTS.md`, `ortak/sistem_anayasasi.md` ve `ortak/PROJE_DURUMU.md` dosyalarına 360° Örümcek Ağı, Sıfır Ölü Buton, Kurumsal Sınır, Karşı Onay/İhtilaf Dokunulmazlığı, iOS Modal/Android Binary kuralları ve Zorunlu İş Sonu Öz-Denetim Protokolü işlendi.
- `supabase/19_paket2_push_ve_canli_akis.sql` oluşturuldu: `push_token_kaydet` (aynı cihazda hesap değişiminde eski tokenı pasife alma), `izole_kart_push_tokenlarini_getir` `SECURITY DEFINER` RPC (gizlilik & sessiz saat filtreli) ve `personal_connections` Realtime yayını.
- `bildirimServisi.ts`, `types.ts`, `YeniKartModali.tsx`, `KartDetayModali.tsx` ve `IzoleKartDetayModali.tsx` içine çift yönlü push bildirimleri, Expo Push teslimat hata loglaması ve `bildirimdenHedefAl` (normal + izole kart yönlendirme) eklendi.
- `App.tsx` içine `kart_ekleri`, `kart_katilimcilari`, `kart_alt_maddeleri` ve `personal_connections` Realtime dinleyicileri eklendi; ölü kodlar (`yeniKartKaydet`, `topluTahsilatKaydet`) ve `app.json` içindeki tekrarlı izin/UIBackgroundModes kayıtları temizlendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (çıkış kodu: 0).
- Öz-denetim: `cikisYap()` içinde `bekleyenBildirimIzoleKartId` sıfırlaması, `mobil/google-services.json` disk kontrolü (`Yok`) ve `.env` gizlilik kontrolü tamamlandı.

## Değişen Dosyalar
- `AGENTS.md`, `mobil/AGENTS.md`, `ortak/sistem_anayasasi.md`, `ortak/PROJE_DURUMU.md`
- `supabase/19_paket2_push_ve_canli_akis.sql`
- `mobil/src/types.ts`, `mobil/src/services/bildirimServisi.ts`
- `mobil/src/components/YeniKartModali.tsx`, `mobil/src/components/KartDetayModali.tsx`, `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/App.tsx`, `mobil/app.json`, `SON_DEGISIKLIK.md`
