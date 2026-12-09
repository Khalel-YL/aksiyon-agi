# Aksiyon Ağı — Proje Kuralları (AGENTS.md)

## 1. Dil ve Çalışma Akışı (Language & Workflow)
- Kullanıcıyla her zaman açık, doğal ve sade **Türkçe** ile iletişim kur.
- Çok dosyalı veya büyük bir değişikliğe başlamadan önce yapılacak planı kısaca maddeler halinde belirt.

## 2. Mimari Koruma Kuralı (Architecture Guardrail)
- Mobil uygulama giriş noktası `mobil/index.ts` -> `mobil/App.tsx` ve alt modülleri `mobil/src/` yapısıdır.
- **Kesinlikle Expo Router veya `src/app/` yapısına geçme**; mevcut bileşen tabanlı mimariyi, koyu temayı, Türkçe arayüz etiketlerini ve `telefonToDevEmail` geliştirme giriş akışını koru.

## 3. Token Dostu Bağlam Yükleme (Token-Efficient Context Loading)
- Yeni bir sohbetin başında tüm kod tabanını taramak yerine önce **`ortak/PROJE_DURUMU.md`** dosyasını oku; ardından yalnızca ilgili görev için gereken spesifik dosyaları aç.
- Yeni bir özellik, modül, tablo veya Supabase RPC eklendiğinde `ortak/PROJE_DURUMU.md` dosyasını kısa ve güncel tutacak şekilde güncelle.

## 4. Hafif Devir Kaydı (`SON_DEGISIKLIK.md`) ve Otomatik Git Yedekleme
Tamamlanan ve doğrulanan (`mobil/` içinde `npx tsc --noEmit` **0 hata** ile geçtikten sonra) her kod değişikliğinin ardından:

1. **Gizlilik Koruması (`.env`):**
   - `.env` ve `mobil/.env` dosyalarını asla okuma, değiştirme, `SON_DEGISIKLIK.md` içine yazma veya Git'e ekleme (`git status` ile doğrula).
2. **Kompakt `SON_DEGISIKLIK.md` Güncellemesi (Commit Öncesi):**
   - Kök dizindeki `SON_DEGISIKLIK.md` dosyasının üzerine yazarak (ekleme yapmadan, büyük `git diff` çıktısı koymadan) yalnızca şu üç Türkçe bölümü kaydet:
     - **Tarih ve Özet:** Yapılan değişiklikleri anlatan 4-5 kısa Türkçe madde.
     - **Doğrulama:** Çalıştırılan `npx tsc --noEmit` ve diğer kontrollerin sonucu.
     - **Değişen Dosyalar:** Eklenen / güncellenen dosyaların kısa listesi.
3. **Otomatik Commit ve Push:**
   - Depo kök dizininden (`c:\Users\Halit\Desktop\aksiyon-agi`) çalıştır:
     ```bash
     git add .
     git commit -m "<kısa Türkçe özet>"
     git push origin main
     ```

## 5. Kod Kalitesi ve Sızdırmazlık Kuralları
- **Şema Doğrulama (Sütun Uydurma Yasağı):** Herhangi bir `.from(...).select(...)` veya `.rpc(...)` yazmadan önce tablo/sütun adlarını `supabase/*.sql` ve `ortak/PROJE_DURUMU.md` ile birebir doğrula. Var olmayan sütunu asla sorgulama.
- **RLS ve Başka Kullanıcı Verisi:** Başka kullanıcıların profil/ad bilgisi için doğrudan `public.kullanicilar` tablosuna `SELECT` atma (RLS engeller). Her zaman yetkili `SECURITY DEFINER` RPC kullan; yoksa yeni RPC ihtiyacını kullanıcıya bildir.
- **Sessiz Hata Yutma Yasağı:** `Promise.allSettled`, `catch` veya Supabase yanıt hatalarını sessizce yutma; en azından `console.warn` ile logla ve kritik akışlarda kullanıcıya Türkçe hata mesajı göster.
- **SQL Repo Senkronu:** Yeni tablo, RLS, trigger veya RPC eklendiğinde ilgili `.sql` dosyasını `supabase/` klasörüne kaydet ve `ortak/PROJE_DURUMU.md` içine işle.
- **Bilinçli Kapsam:** Bir servis fonksiyonu eklendiyse (örn. davet gönderme), kullanıcıya ulaşan gerçek UI giriş noktası yoksa bunu raporunda açıkça "eksik UI bağlantısı" olarak belirt.
- **360° Örümcek Ağı Mimarisi:** Bireysel, kurumsal, çember bağlantıları ve panel köprüleri tek kimlik (`Tek Telefon = Tek Kimlik`) üzerinde birbirine bağlı çalışır; kopuk ada veya ölü modül bırakılmaz.
- **Sıfır Ölü Buton ve Akış Kuralı:** Arayüze konulan her butonun, filtrenin ve akış kuralının çalışan bir servis/RPC karşılığı olmak zorundadır; karşılığı olmayan seçenek ekranda gösterilmez.
- **Kurumsal Sınır:** Yeni kullanıcıya otomatik kurumsal panel açılmaz; kurumsal paneli olmadan kurumsal kart üretilemez (gelecekteki kurumsal paket sınırının temelidir).
- **Karşı Onay ve İhtilaf Dokunulmazlığı:** Karşı onaylı kart gönderen tarafından tek taraflı kapatılamaz; itiraz mutlaka gerekçeli olur ve ayrı çözüm akışıyla (`yeniden_ac` / `geri_cek`) sonuçlanır.
- **Objektiflik ve Dürüstlük Kuralı:** Kodda hata, çakışma, yarım akış veya mimari handikap tespit edildiğinde yumuşatılmadan, doğrudan ve somut şekilde kullanıcıya raporlanır.
- **Zorunlu İş Sonu Öz-Denetim Protokolü:** Her görev bitiminde `npx tsc --noEmit` (0 hata) dışında şu 4 kontrol zorunludur:
  1) Dokunulan dosyalarda ölü buton / çağrılmayan prop / ölü kod taraması,
  2) State sızıntısı kontrolü (mod değişimi, panel değişimi, modal aç/kapa ve `cikisYap()`),
  3) Açık ve koyu tema kontrast kontrolü,
  4) SQL ↔ TypeScript şema/RPC/rol (`yedek_sahip` dahil) birebir eşleşme kontrolü.
  Her yeni ekran, modal, buton veya kullanıcı akışı için `mobil/testler/ui/` altında gerçek render + `fireEvent.press` etkileşim testi yazılması ZORUNLUDUR. Yalnızca statik tarama (`test:tam`) veya DB RPC testi (`test:aksiyon`) ile UI değişikliği onaylanamaz. Her değişiklikten sonra `mobil/` içinde `npm run dogrula` (`npx tsc --noEmit` + `test:tam` + `test:ui` + `test:aksiyon`) 0 hata, 0 uyarı ile geçmeden commit veya OTA yapılamaz.
  `npm run dogrula` 0 hata + tüm canlı E2E testleri yeşil geçtikten ve `main` dalına push tamamlandıktan sonra ajan, kullanıcıya manuel komut bırakmadan kendisi `mobil/` içinde `eas update --channel preview --message "<Paket Özeti>" --non-interactive` komutunu çalıştırıp OTA güncellemesini canlıya alır ve yayın URL/ID bilgisini raporda paylaşır.
  - **Canlı Tarayıcı ve Cihaz Görsel QA Zorunluluğu:** Web (`docs/`) veya mobil ekran değişikliği yapıldığında kullanıcıya 'deneyin' demeden önce Antigravity kendi kendine canlı tarayıcı (mobil viewport) ve USB bağlıysa Maestro ile gerçek tıklama + ekran görüntüsü incelemesi yapmak zorundadır.
