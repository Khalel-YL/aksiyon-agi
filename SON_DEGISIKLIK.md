# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04
- `types.ts`, `offlineKuyrukServisi.ts` ve `veriServisi.ts` içine `finans_yonu`, `odenen_tutar`, `KurumsalFinansOzeti`, `FinansHareketi`, `kurumsalFinansOzetiGetir`, idempotent `finansHareketiEkle` ve `finansHareketiTersKayit` eklendi.
- `mobil/src/components/KurumsalOzetSekmesi.tsx` oluşturularak `App.tsx` içinde `kurumsal` mod `Özet` sekmesine bağlandı: finans kapalıyken operasyon özeti, finans açıkken 2x2 özet, 30/60/90 günlük nakit akışı öngörüsü, hızlı gelir/gider ekleme, panel kırılımı, defter/ters kayıt ve `mali_musavir_denetci` salt-okunur koruması sağlandı.
- `KartDetayModali.tsx` içine finans açık kurumsal kartlar için ödeme ilerleme çubuğu (`Ödenen / Toplam / Kalan`) ve satır içi **"Tahsilat / Ödeme İşle"** formu eklendi.
- `YeniKartModali.tsx` açılışta aktif modun ilk panelini (`modPanelleri[0]`) seçecek şekilde hizalandı ve sticky footer üstündeki `ScrollView` alt boşluğu `paddingBottom: 24` yapıldı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/services/offlineKuyrukServisi.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/KurumsalOzetSekmesi.tsx` (yeni)
- `mobil/src/components/KartDetayModali.tsx` (güncellendi)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `ortak/PROJE_DURUMU.md` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
