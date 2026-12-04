# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04
- `mobil/app.json` içinde `expo.android.package` değeri `"com.aksiyonagi.mobil"` olarak eklendi.
- `mobil/app.json` içinde `expo.ios.bundleIdentifier` değeri `"com.aksiyonagi.mobil"` olarak eklendi.
- Mevcut ikon, splash, scheme ve plugin yapılandırmaları korundu.
- Android Preview APK (`buildType: "apk"`), `development` ve `production` profillerini içeren `mobil/eas.json` oluşturuldu (`cli.version`: `">= 13.0.0"`).

## Doğrulama
- `cd mobil; npx tsc --noEmit`: 0 hata ile geçti.
- `git status --short`: `.env` ve `mobil/.env` dosyalarının izlenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/app.json` (güncellendi)
- `mobil/eas.json` (eklendi)
- `SON_DEGISIKLIK.md` (güncellendi)
