# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Canlı Cihaz USB Test Altyapısı: ADB + Java 17 + Maestro)
- **Windows Canlı Cihaz Araçları Kuruldu:** `C:\android-platform-tools\adb.exe` (`37.0.3-16887417`), Temurin OpenJDK 17 (`17.0.21.1`) ve `C:\maestro\bin\maestro.bat` (`2.13.0`) kurularak kullanıcı `PATH` ve `JAVA_HOME` değişkenlerine eklendi.
- **Canlı Cihaz Akışı ve Ekran Görüntüsü Betikleri:** `mobil/testler/canli-cihaz/` altında `01-temel-gezinme.yaml`, `ekran-al.ps1` ve ADB+UIAutomator yedekli `calistir.ps1` oluşturuldu; `mobil/package.json` içine `"test:cihaz"` scripti eklendi ve `.gitignore` içine `mobil/testler/canli-cihaz/ekranlar/` eklendi.
- **Gerçek Telefonda Canlı Doğrulama:** Bağlı Android cihazda (`a729470d`, `com.aksiyonagi.mobil`) `npm run test:cihaz` ile Maestro akışı uçtan uca çalıştırıldı; Merkez Orb Bireysel/Kurumsal geçişi, Yeni Kart (Bireysel Yapılacak + Kurumsal Alacak/Tahsilat) ve Kurumsal Özet (Operasyon + Kasa) ekran görüntüleri incelendi.
- **Kalıcı Kural:** `mobil/AGENTS.md` dosyasına USB bağlıyken büyük UI değişikliklerinden sonra `npm run test:cihaz` ile görsel QA yapılması kuralı eklendi.

## Doğrulama
- `npm run dogrula`: **0 hata** (`tsc --noEmit` 0 hata, `test:tam` 39/39, `test:ui` 15/15, `test:aksiyon` 11/11)
- `npm run test:cihaz` (Maestro `2.13.0` + `adb` `37.0.3-16887417` üzerinde `a729470d`): **TÜM ADIMLAR COMPLETED**

## Değişen Dosyalar
- `.gitignore`, `SON_DEGISIKLIK.md`, `mobil/AGENTS.md`, `mobil/package.json`
- `mobil/testler/canli-cihaz/01-temel-gezinme.yaml`, `mobil/testler/canli-cihaz/ekran-al.ps1`, `mobil/testler/canli-cihaz/calistir.ps1`
