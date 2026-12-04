# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 6E — APK Çevrimdışı Testi Hata Giderimleri)
- `mobil/src/utils/helpers.ts` içine ağ, DNS ve zaman aşımı hatalarını sade Türkçe metne çeviren `kullaniciDostuHataMesaji` ve `agBaglantisiHatasiMi` yardımcıları eklendi.
- `mobil/src/services/personalPrivacyService.ts` içinde `requireAuthUserId()` önce yerel oturumu (`getSession()`) kontrol edecek şekilde güncellendi; `hataMesajiniCevir` ağ hatalarına özel mesaj döndürecek şekilde düzenlendi ve `kullaniciAdlariniGetir` için bellek içi + `AsyncStorage` (`aksiyon_agi_bagli_adlar_v1`) önbelleği eklendi.
- `mobil/src/components/KurumsalOzetSekmesi.tsx` içinde `ozetYukle` hata yakalamasında `kullaniciDostuHataMesaji` kullanıldı; mevcut özet verisi varken çevrimdışı yenilemede özet korunup üstte sakin bilgi şeridi gösterildi.
- `mobil/App.tsx` içinde `verileriYukle` sırasında `kartHatasi` oluştuğunda mevcut kartların silinmesi önlenip `setCevrimdisiMi(true)` yapıldı, `onEvrenselKartOlusturuldu` kuyruk durumunda gereksiz yenileme çağrısı kaldırıldı, `yenile()` içinde `kullaniciDostuHataMesaji` kullanıldı ve `cikisYap()` içinde isim önbelleği temizlendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** ile başarıyla geçti.
- `git status --short` ile `.env` ve `mobil/.env` dosyalarının değişiklik listesinde olmadığı doğrulandı.

## Değişen Dosyalar
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/App.tsx`
- `SON_DEGISIKLIK.md`
