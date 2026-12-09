# Son Değişiklik (Paket 21A-Fix)

## Tarih ve Özet
- **"Bumerang" Jargonu Temizliği:** Tüm arayüz metinleri, butonlar ve etiketlerden `"Bumerang"` kelimesi kaldırıldı; yerine **`Sonraki Kontrol Tarihi`** / **`Yenileme / Kontrol Tarihi`** / **`Takip Günü Gelenler`** ifadeleri getirildi.
- **Katı Alan İzolasyonu (5 + 5):** `kartDetaySemalari.ts` ve `DetayEkleBolumu.tsx` içindeki "fallback açma" butonları tamamen kaldırıldı. `Plaka / Cihaz / Daire` yalnızca 5 izinli alt başlıkta (`bakim_dongusu`, `sayac_olcum`, `envanter_zimmet`, `kaynak_rezervasyon`, `evrak_bakim`), `Sonraki Kontrol Tarihi` ise yalnızca 5 izinli alt başlıkta (`bakim_dongusu`, `sozlesme`, `teslim_kontrol`, `evrak_bakim`, `randevu_ziyaret`) görünür.
- **Kırık Toggle & Tam State Sıfırlama Onarımı:** `BumerangTakipSecici.tsx` ve `DetayEkleBolumu.tsx` içindeki kaybolan/boş açılan toggle'lar kaldırılarak doğrudan temiz input ve tek-satır çip seçiciye geçirildi; `YeniKartModali.tsx` içinde kategori/alt başlık değişiminde tüm detay state'leri (`akisDetayAcik`, `varlikEtiketi`, `sonrakiTakip`, `ozelAlanDegerleri`, `altMaddeler`) anında sıfırlanır.
- **Bağlama Uygun Şablon Kaydı & 4 Yeni QA Kapısı:** Şablon saklama yalnızca Kurumsal modda ve Bireysel'de tekrar eden 3 tipte (`alisveris_liste`, `evrak_bakim`, `duzenli_odeme`) alt başlığa özel dinamik placeholder ile gösterilir; `tam-denetim.mjs` içine 4 kalıcı QA kapısı eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **39 GEÇTİ | 0 UYARI | 0 KALDI** (`<75 KB`)
- `npm run test:aksiyon`: **11 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `mobil/src/config/kartDetaySemalari.ts`, `mobil/src/config/kartAltTipSemalari.ts`
- `mobil/src/components/yeniKart/DetayEkleBolumu.tsx`, `mobil/src/components/yeniKart/BumerangTakipSecici.tsx`
- `mobil/src/components/kartDetay/KartBumerangVeErteleBolumu.tsx`, `mobil/src/components/YeniKartModali.tsx`
- `mobil/testler/tam-denetim.mjs`, `ortak/PROJE_DURUMU.md`
