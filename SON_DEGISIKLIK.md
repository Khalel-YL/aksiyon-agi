# Son Değişiklik (Paket 21A)

## Tarih ve Özet
- **32 Alt Başlığa Özel Sıfır-Tekrarlı Detay Ekle:** `kartDetaySemalari.ts` ve `DetayEkleBolumu.tsx` ile 32 alt başlığın tamamına ana form alanlarıyla çakışmayan özel detay alanları, not/öncelik kuralları ve çift liste engelleyen `adimlarGoster` mantığı eklendi.
- **Bumerang Takip & Varlık/Plaka Karnesi:** `supabase/35_paket21a_bumerang_sablon_bildirim.sql` ile `sonraki_takip_tarihi/notu/durumu`, `varlik_etiketi` ve `erteleme_hatirlatma_tarihi` eklendi; `KartlarSekmesi` içine **Takip Günü Gelenler** bandı ve tıklanabilir `🏷️ Varlık Karnesi` kronolojik görünümü bağlandı.
- **Tek Tıkla Şablonlar:** `kart_sablonlarimi_getir`, `kart_sablonu_kaydet`, `kart_sablonu_sil` RPC'leri + `SablonlarimSeridi.tsx` ile tek dokunuşta kategori, başlık, adımlar ve takip günü dolan bireysel/kurumsal şablonlar eklendi.
- **Akıllı Bildirim Motoru & Kart İçi Erteleme:** `supabase/functions/akilli-bildirim-motoru/index.ts` (`--no-verify-jwt`) canlıya alındı; öncelik bazlı tempo (`Acil` 2s/4s, `Yüksek` 6s, `Normal` 1g), sessiz saatte sabah brifingi gruplaması, 24s/48s eskalasyon ve `KartDetayModali` içi `Bana Hatırlat / Ertele` çipleri eklendi.
- **Kalıcı QA Kapısı & 11. E2E Testi:** `tam-denetim.mjs` 32/32 `detaySemasi` sıfır-tekrar kapısı ve `aksiyon-testi.mjs` 11. adım eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **35 GEÇTİ | 0 UYARI | 0 KALDI** (`<75 KB`)
- `npm run test:aksiyon`: **11 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `supabase/35_paket21a_bumerang_sablon_bildirim.sql`
- `supabase/functions/akilli-bildirim-motoru/index.ts`
- `mobil/src/config/kartDetaySemalari.ts`, `mobil/src/config/kartAltTipSemalari.ts`
- `mobil/src/components/yeniKart/BumerangTakipSecici.tsx`, `SablonlarimSeridi.tsx`, `DetayEkleBolumu.tsx`
- `mobil/src/components/kartDetay/KartBumerangVeErteleBolumu.tsx`
- `mobil/src/components/YeniKartModali.tsx`, `KartDetayModali.tsx`, `KartlarSekmesi.tsx`, `GirisEkrani.tsx`, `mobil/App.tsx`
- `mobil/src/types.ts`, `mobil/src/services/veriServisi.ts`
- `mobil/testler/tam-denetim.mjs`, `mobil/testler/aksiyon-testi.mjs`, `ortak/PROJE_DURUMU.md`
