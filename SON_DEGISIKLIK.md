# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **Acil Kart Enum Hatası Düzeltmesi:** `bildirim_kademesi` PostgreSQL enum'unda `'acil'` değeri bulunmadığı için tekli (`veriServisi.ts`) ve toplu (`07_sessiz_saatler_ve_acil_oncelik.sql`) kart oluşturma akışlarında `bildirim_kademesi` değerinin her zaman geçerli `'standart'` değeriyle yazılması sağlandı.
- **Acil Öncelik Korundu:** Acil durum bilgisi yalnızca `kartlar.acil_mi` boolean sütunu üzerinden kaydedilip okunmaya devam edecek şekilde düzenlendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile tamamlandı.
- Tüm `.sql`, `.ts` ve `.tsx` dosyalarında `bildirim_kademesi` alanına `'acil'` gönderilmediği doğrulandı.

## Değişen Dosyalar
- `supabase/07_sessiz_saatler_ve_acil_oncelik.sql`
- `mobil/src/services/veriServisi.ts`
- `SON_DEGISIKLIK.md`
