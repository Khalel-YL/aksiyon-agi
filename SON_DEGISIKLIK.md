# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-01
- `mobil/app.json` içindeki `expo-notifications` eklenti yapılandırmasına özel ses dosyaları (`./assets/sounds/genel_bildirim.wav`, `./assets/sounds/acil_bildirim.wav`) ve `genel-kanal-v3` varsayılan kanalı eklendi.
- `mobil/src/services/bildirimServisi.ts` içinde tek noktadan yönetilen `OZEL_SESLER` / `bildirimSesiGetir(acilMi)` yapısı kurularak ses dosyası yokluğunda derlemeyi kırmadan `'default'` sese düşen güvenli fallback sağlandı.
- Android bildirim kanalları `acil-kanal-v3` (`MAX`) ve `genel-kanal-v3` (`HIGH`) olarak güncellendi; `vibrationPattern`, `enableVibrate`, `showBadge` ve ön plan `setNotificationHandler` ayarları sağlamlaştırıldı.
- Expo Push API gönderiminde `sound`, `priority: 'high'` ve ilgili `channelId` değerleri ile token kaydı, sessiz saat atlamaları ve gönderim sonuçları için açıklayıcı loglama eklendi; `mobil/App.tsx` açılışında kanalların hazırlanması sağlandı.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/app.json`
- `mobil/src/services/bildirimServisi.ts`
- `mobil/App.tsx`
- `SON_DEGISIKLIK.md`
