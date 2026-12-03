# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `mobil/src/components/KisiselOzetSekmesi.tsx` oluşturularak `bireysel` modda `Özet` sekmesi kurumsal `CoreModuleScreen`'den tamamen ayrıldı; kişisel kartlar, kişisel alanlar ve izole çember/bağlantı özeti sade biçimde gösterildi.
- `App.tsx` içinde `CoreModuleScreen` yalnızca `gorunumModu === 'kurumsal'` iken render edilecek şekilde sınırlandı; üst başlıktaki sabit ayar ikonu (`settings-outline`) korundu (kod tabanında yüzen çark butonu bulunmadığı doğrulandı).
- `YeniKartModali.tsx` içinde açılışta `modPanelleri` uyumu zorunlu hale getirildi ve `kartSablonlari` boş dönse bile seçili arketipe göre (`ARKETIP_VARSAYILAN_ALANLARI`) 2 dinamik alanın her zaman kullanılabilir olması sağlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/KisiselOzetSekmesi.tsx` (yeni)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
