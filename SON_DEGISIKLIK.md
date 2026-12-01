# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **SQL Sözdizimi Düzeltmesi (`supabase/06_sureli_qr_ve_link_davetleri.sql`):** PL/pgSQL kayıt alanlarında `42601: syntax error at or near "::"` hatasına yol açan `::` tip dönüşümleri `CAST(... AS ...)` formatına çevrildi (`davet_onizleme_getir`, `sureli_davet_ile_katil` ve `sureli_davet_olustur`).
- **Doğrulama:** Dosyada kalan `::` operatörü olmadığı kontrol edildi.

## Doğrulama
- `Select-String` ile `supabase/06_sureli_qr_ve_link_davetleri.sql` içinde `::` kullanımı kalmadığı doğrulandı.
- `git status` kontrolünde `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/06_sureli_qr_ve_link_davetleri.sql`
- `SON_DEGISIKLIK.md`
