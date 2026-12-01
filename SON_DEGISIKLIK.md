# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-01
- `supabase/08_canli_push_bildirimleri.sql` ile `kullanici_push_tokenlari` tablosu, RLS politikaları ve 3 `SECURITY DEFINER` RPC (`push_token_kaydet`, `push_token_sil`, `hedef_push_tokenlarini_getir`) idempotent olarak eklendi.
- `mobil/` içine `expo-notifications` ve `expo-device` paketleri kuruldu; `mobil/app.json` iOS/Android bildirim izinleri ve plugin ayarlarıyla güncellendi.
- `mobil/src/services/bildirimServisi.ts` oluşturularak izin/token yönetimi, Android `acil-kanal` / `genel-kanal` kanalları, sessiz saat filtreli Expo Push API gönderimi ve yerel bildirim fallback'i eklendi.
- `mobil/App.tsx` ve `mobil/src/services/veriServisi.ts` içinde oturum açılış/çıkış token kaydı, yeni kart, toplu tahsilat, teyit isteme ve onaylama anlarında bildirim tetikleme ile bildirime tıklayınca kart detayını açma akışı entegre edildi.
- `ortak/PROJE_DURUMU.md` yeni tablo, RPC ve Canlı Push Bildirimleri modülüyle güncellendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/08_canli_push_bildirimleri.sql`
- `mobil/package.json`
- `mobil/package-lock.json`
- `mobil/app.json`
- `mobil/src/types.ts`
- `mobil/src/services/bildirimServisi.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
