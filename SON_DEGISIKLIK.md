# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **SQL Şema Uyumluluğu (`supabase/06_sureli_qr_ve_link_davetleri.sql`):** Supabase'de daha önce farklı sütunlarla oluşturulmuş olabilecek `public.panel_davetleri` tablosu için `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` ile eksik tüm sütunlar (`olusturma_tarihi` dahil) güvenli şekilde eklendi.
- **Eski Tarih Sütunu Eşitlemesi:** Mevcut tabloda `olusturulma_tarihi` veya `created_at` varsa `olusturma_tarihi` değeri otomatik eşitlendi; indeksler ve benzersiz `davet_kodu` indeksi idempotent hale getirildi.
- **RPC Dönüş Güvenliği:** `sureli_davet_olustur`, `panel_davetlerini_listele` ve `sureli_davet_iptal_et` fonksiyonları `DROP FUNCTION IF EXISTS` + sabit `RETURNS TABLE(...)` dönüşüyle `mobil/src/types.ts` içindeki `PanelDaveti` arayüzüne birebir uyumlu hale getirildi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile geçti.
- `git status` kontrolünde `.env` ve `mobil/.env` dosyalarının izlenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/06_sureli_qr_ve_link_davetleri.sql`
- `SON_DEGISIKLIK.md`
