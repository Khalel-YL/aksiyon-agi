# Son Değişiklik Kaydı (`SON_DEGISIKLIK.md`)

## Tarih ve Özet
- **Tarih:** 9 Aralık 2026 — **Paket 22B: Misafir Web Kartında Etkileşimli Madde Tikleme, Bilgi Satırları, Bireysel/Kurumsal Dil ve Mobil Onay Kutusunun Üste Taşınması**
- **`misafir-kart-api` Güncellemesi (v3):** `GET` yanıtına `alan_tipi`, `durum`, `son_tarih`, `oncelik`, güvenli `not` ve madde `id` eklendi; `POST` içine `aksiyon: 'madde_degistir'` (kapanmamış kartlarda `kart_alt_maddeleri` güncellemesi + Realtime tetiklemesi) eklendi ve deploy edildi.
- **Misafir Web Kartı (`docs/kart/index.html`):** Dokunulabilir kontrol maddeleri + `X/Y tamamlandı` sayacı, `Tarih`/`Öncelik`/`Not` alanları ve `alan_tipi === 'bireysel'` / `'kurumsal'` dil ayrımı eklenerek `Khalel-YL/aksiyon-agi-web` (`main`) reposuna sıfır geçmişli tek commit ile pushlandı.
- **Mobil `KartDetayModali.tsx`:** Misafir Web Kartı Durum Kutusu özet bilgi kutusunun hemen altına (Yapılacak Adımlar'ın üstüne) taşındı, Bireysel (`Alıcı Onayladı ✓` / `Alıcı Notu`) ve Kurumsal (`Müşteri Onayladı ✓` / `Müşteri Notu`) dil uyumu sağlandı.
- **Testler:** `aksiyon-testi.mjs` 12. adımına web üzerinden `madde_degistir` + DB doğrulaması, `kartDetayMekanikleri.test.tsx` içine Kurumsal & Bireysel Misafir Onay Kutusu UI testleri eklendi.

## Doğrulama
- `mobil/` içinde `npm run dogrula` (`npx tsc --noEmit` + `test:tam` + `test:ui` + `test:aksiyon`) çalıştırıldı.
- `eas update --channel preview` ile OTA güncellemesi yayınlandı.

## Değişen Dosyalar
- `supabase/functions/misafir-kart-api/index.ts`
- `docs/kart/index.html`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/testler/aksiyon-testi.mjs`
- `mobil/testler/ui/kartDetayMekanikleri.test.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
