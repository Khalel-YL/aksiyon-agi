# Son Değişiklik Kaydı

## Tarih ve Özet (2026-12-07 — Paket 14)
- `supabase/31_paket14_vadeli_finans_ve_sade_ozet.sql` ile `finans_hareketleri` tablosuna `durum` (`gerceklesti` | `bekliyor`) ve `vade_tarihi` eklendi; `finans_hareketi_ekle` geriye uyumlu 2 opsiyonel parametreyle genişletildi ve yeni `finans_hareketi_tahsil_et` RPC'si eklendi.
- `kurumsal_finans_ozeti_getir` ve `kurumsal_finans_detay_getir` güncellendi: Net Kasa ve kanal kırılımı yalnızca gerçekleşenleri sayar; Bekleyen Tahsilat, Vadesi Geçen, 30/60/90g öngörü ve yeni `bekleyen_hareketler` dizisi açık kartlar + vadeli defter kayıtlarını birleştirir.
- `types.ts` ve `veriServisi.ts` içine `FinansDurumu`, `bekleyen_hareketler`, `finansHareketiEkle` vadeli parametreleri ve `finansHareketiTahsilEt` eklendi.
- `KurumsalOzetSekmesi.tsx` 3 katmanlı sade yapıya geçirildi: tek panelde panel filtresi gizlendi, `30G/60G/90G` + `+ İşlem` Hero kart içine alındı, Vade çekmecesi vadeli defter kayıtlarını tek tık `Tahsil Edildi`/`Ödendi` aksiyonuyla birleştirdi, alt bölüm `Hareketler | Öngörü & Dağılım` 2'li segmentine taşındı ve kayıt formuna `Kasada / Vadeli` seçimi + `PremiumTarihSaatSecici` eklendi.

## Doğrulama
- `mobil/` içinde `npx tsc --noEmit`: **0 hata** (`TSC_EXIT=0`).
- `mobil/` içinde `npm run test:tam`: **29 GECTI | 1 UYARI | 0 KALDI** (`TEST_EXIT=0`).

## Değişen Dosyalar
- `supabase/31_paket14_vadeli_finans_ve_sade_ozet.sql` (yeni)
- `mobil/src/types.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
