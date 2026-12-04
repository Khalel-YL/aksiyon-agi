# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04
- `mobil/src/components/KartDetayModali.tsx` içinde `if (!kart || !kullanici) return null;` erken dönüşünün altında kalan `yanitNotuHaritasi` ve `ekstraNotluKullanicilar` `useMemo` hook'ları erken dönüşün üstüne taşındı.
- Böylece `kart` null iken açılış/kapanış geçişlerinde oluşan `Rendered more hooks than during the previous render` hatası giderildi.
- `KartDetayModali.tsx` içindeki diğer hook'lar ve `mobil/App.tsx` tarafındaki hook sıralaması kontrol edildi; başka koşullu hook kullanımı olmadığı doğrulandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/KartDetayModali.tsx`
- `SON_DEGISIKLIK.md`
