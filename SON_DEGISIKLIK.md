# Son Değişiklik Kaydı — Paket 23C

## Tarih ve Özet
- **Tarih:** 2026-12-09
- **Anonim Toplu Web Kartı RPC'si:** Canlı veritabanına `toplu_misafir_kart_olustur` (`40_paket23c_toplu_misafir_kart.sql`) eklendi; sunucuya telefon numarası göndermeden `1..250` anonim etiket için ortak `toplu_dagitim_id`, benzersiz `misafir_erisim_kodu` ve isteğe bağlı alt maddeler üretir.
- **KVKK Local-First Yerel Rehber Servisi:** `yerelRehberServisi.ts` ile cihaz içi `AsyncStorage` kişi rehberi, yerel misafir eşleşmeleri, Excel/CSV/düz liste ayrıştırıcısı (`topluListeAyristir`), numaralı WhatsApp açıcı (`numaraliWhatsappMesajiGonder`) ve CSV dışa aktarım (`dagitimCsvMetniUret`) eklendi.
- **Modüler Arayüz & Akış Entegrasyonu:** `YerelRehberModali.tsx`, `TopluMisafirPaylasimModali.tsx` ve `YeniKartMisafirSecici.tsx` oluşturularak `PanellerSekmesi`, `YeniKartModali`, `KartDetayMisafirKutusu`, `KartlarSekmesi` ve `App.tsx` ile bağlandı; yeni native paket kurulmadı (`package.json` ve `app.json` korunmuştur).
- **Cihaz İçi Güvenlik & İzolasyon:** `cikisYap()` ve hesap değişiminde kullanıcı kapsamı/bellek önbelleği sıfırlanır; sunucuda anonim etiket görünürken yöneticinin kendi cihazında yerel ad + maskeli telefon + doğrudan WhatsApp gönderimi çalışır.

## Doğrulama
- `npx tsc --noEmit`: 0 hata.
- `npm run test:tam` (`tam-denetim.mjs`): 47 GECTI | 0 UYARI | 0 KALDI (tüm 80 dosya `< 75 KB`).
- `npm run test:ui` (`jest --runInBand`): 7/7 test paketi, 30/30 test geçti (`yerelRehberVeTopluMisafir.test.tsx` KVKK sıfır telefon payload kanıtı dahil).
- `npm run test:aksiyon` (`aksiyon-testi.mjs`): 14/14 canlı E2E geçti (Adım 14: 3 anonim kart, `misafir_alici_telefon = NULL`, `misafir-kart-api` HTTP 200, sıfır artık temizlik).
- Supabase MCP `get_advisors` (security): 0 yeni bulgu, 0 duplicate overload.

## Değişen Dosyalar
- `supabase/40_paket23c_toplu_misafir_kart.sql`
- `mobil/src/services/yerelRehberServisi.ts`
- `mobil/src/components/yerelRehber/YerelRehberModali.tsx`
- `mobil/src/components/yerelRehber/TopluMisafirPaylasimModali.tsx`
- `mobil/src/components/yerelRehber/YeniKartMisafirSecici.tsx`
- `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/kartDetay/KartDetayMisafirKutusu.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/PanelIslemleriModallari.tsx`
- `mobil/App.tsx`
- `mobil/testler/ui/yerelRehberVeTopluMisafir.test.tsx`
- `mobil/testler/aksiyon-testi.mjs`
- `mobil/testler/tam-denetim.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
