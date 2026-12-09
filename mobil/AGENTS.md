# Mobil Uygulama Kuralları (`mobil/AGENTS.md`)

Bu dizin bir Expo / React Native (TypeScript) mobil uygulamasıdır. Mobil öncelikli kalıplara, performansa ve platformlar arası uyumluluğa öncelik ver.

## 1. Genel Kurallar Referansı
- Dil/planlama, mimari sınır (`mobil/index.ts` -> `mobil/App.tsx` + `mobil/src/`, **Expo Router veya `src/app/` yok**), token dostu bağlam (`../ortak/PROJE_DURUMU.md`) ve kod kalitesi/sızdırmazlık kuralları için kök **`../AGENTS.md`** (Bölüm 1–3 ve 5) geçerlidir.

## 2. Expo SDK Kuralları ve Komutlar
Expo API'lerine dokunmadan önce `package.json` içindeki `expo` ana sürümünü kontrol et; ezberden eski API kullanma (`https://docs.expo.dev/llms.txt`).

```bash
npx expo install <paket>    # Paket kurarken her zaman SDK uyumlu sürüm için bunu kullan
npx expo start              # Geliştirme sunucusu
npx tsc --noEmit            # TypeScript tip kontrolü (her görev sonunda 0 hata zorunlu)
npx expo-doctor             # Bağımlılık ve yapılandırma kontrolü
```

- `ios/` ve `android/` klasörlerini elle oluşturma veya düzenleme (`app.json` üzerinden yönetilir).

## 3. Devir Kaydı ve Git Yedekleme
- `npx tsc --noEmit` **0 hata** ile geçtikten sonra `../AGENTS.md` (Bölüm 4) adımlarını uygula (`.env` ve `mobil/.env` kontrolü, `../SON_DEGISIKLIK.md` güncellemesi, kök dizinden commit ve push).

## 4. React Native & Expo Hata Kalkanı
- **İç İçe `<Modal>` Yasağı:** Bir `<Modal>` / `BottomSheetKapsayici` içinde ikinci bir `<Modal>` render etme (Android odak/geri tuşu, iOS açılmama hatası yapar). Kardeş modalları üst bileşene (`App.tsx`) taşı.
- **Çıkışta Tam State Sıfırlama:** `App.tsx` içine eklenen her yeni state ve modal bayrağını mutlaka `cikisYap()` içinde sıfırla.
- **Tema ve Kontrast Kuralı:** `styles.anaButon` veya temalı bileşenlerde sabit `#FFFFFF` / `#000000` yazma; daima `tema.monokromButonYazi`, `tema.metin` vb. tema tokenlarını kullan (açık/koyu tema uyumu).
- **Android Blur Uyumu:** `BottomSheetKapsayici` kullanan tüm modallara `blurTargetRef` geç.
- **Form Sıfırlama Koruyucusu:** Modal içi `useEffect` resetlerinde yalnızca `visible`/`acikMi` açılışını izle; arka plan veri yenilenmesinde kullanıcının yazdığı formu silme.
- **Asset & `app.json` Doğrulaması:** `app.json` içine eklenen her yerel dosya yolunun (`sounds`, `icon`, vb.) diskte fiziksel olarak var olduğunu doğrula; olmayan dosyayı asla `app.json`'a yazma.
- **Teslim Öncesi 10 Saniye Öz-Denetim:** İkon + metin tekrarlarını (örn. `+` ikonu yanında `+ ` metni) ve UI açıklama metinlerinin gerçek RLS davranışıyla örtüştüğünü kontrol et.
- **iOS Modal & Unmount Kalkanı:** İkinci bir native `<Modal>` iç içe veya aynı render karesinde açılmaz; üst ekranlar (KVKK editörü, tam ekran önizleme vb.) `BottomSheetKapsayici`'nin `ustKatman` / `onUstKatmanKapat` mekanizmasıyla render edilir. Açık `<Modal>` bileşenleri `if (!acikMi) return null` ile aniden ağaçtan sökülmez.
- **Android Binary Storage Kuralı:** Supabase Storage yüklemeleri ham `Uint8Array` ile değil `ArrayBuffer` (`bytes.buffer.slice(byteOffset, byteOffset + byteLength)`) ile yapılır. `jpeg-js` gibi kütüphaneler kullanıldığında `globalThis.Buffer` polyfill güvencesi korunur.
- **Bağlamsal Görsel Etiketi:** Standart kartlarda yalnızca **"Görsel Ekle"**, yalnızca mali kartlarda (*Hesap / Paylaşım*, *Tahsilat / Ödeme*) **"Görsel / Dekont Ekle"** kullanılır.
- **Gerçek UI Etkileşim Testi Zorunluluğu:** Her yeni ekran, modal, buton veya kullanıcı akışı için `mobil/testler/ui/` altında gerçek render + `fireEvent.press` etkileşim testi yazılması ZORUNLUDUR. Yalnızca statik tarama (`test:tam`) veya DB RPC testi (`test:aksiyon`) ile UI değişikliği onaylanamaz. Her değişiklikten sonra `npm run dogrula` (`tsc` + `test:tam` + `test:ui` + `test:aksiyon`) 0 hata, 0 uyarı ile geçmeden commit veya OTA yapılamaz.
- **Canlı Cihaz Görsel QA (USB + ADB + Maestro):** Telefon USB ile bağlıyken (`adb devices` üzerinde `device` görünürken) büyük UI değişikliklerinden sonra `mobil/` içinde `npm run test:cihaz` (Maestro akışı `mobil/testler/canli-cihaz/01-temel-gezinme.yaml` + gerekirse `ekran-al.ps1`) çalıştırılarak gerçek cihaz ekran görüntüleriyle görsel/hizalama/kontrast doğrulaması yapılır. Kablo takılı değilken `npm run dogrula` bu adımı zorunlu tutmaz.
- **Canlı Tarayıcı ve Cihaz Görsel QA Zorunluluğu:** Web (`docs/`) veya mobil ekran değişikliği yapıldığında kullanıcıya 'deneyin' demeden önce Antigravity kendi kendine canlı tarayıcı (mobil viewport) ve USB bağlıysa Maestro ile gerçek tıklama + ekran görüntüsü incelemesi yapmak zorundadır.
