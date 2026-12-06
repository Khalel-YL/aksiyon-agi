# Son Değişiklik Kaydı

## Tarih ve Özet
- **2026-12-06 — Android FCM (`google-services.json`) Yapılandırması:**
- `mobil/google-services.json` dosyasının diskte bulunduğu doğrulandı ve `.gitignore` / `mobil/.gitignore` tarafından engellenmediği (`git status` ile takip edilebilir olduğu) teyit edildi.
- `mobil/app.json` içinde `expo.android.googleServicesFile` alanı `"./google-services.json"` olarak eklendi.
- Repo içinde `firebase-adminsdk` gizli anahtar dosyasının ve `.env` dosyalarının bulunmadığı doğrulandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti.
- `git check-ignore -v mobil/google-services.json` ve `git status --short` kontrolleri başarılı.

## Değişen Dosyalar
- `mobil/app.json`
- `mobil/google-services.json` (yeni)
- `SON_DEGISIKLIK.md`
