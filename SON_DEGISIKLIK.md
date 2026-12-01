# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **Enum Düzeltmesi (`supabase/06_sureli_qr_ve_link_davetleri.sql`):** `sureli_davet_ile_katil` fonksiyonunda `panel_rolu` enum'ına uygun olmayan `'uye'` rolü yerine geçerli `'katilimci'` rolü kullanıldı.
- **Dönüş Tipi Eşitlemesi:** `davet_onizleme_getir` (`v_panel.bag_tipi::text` dahil) ve `sureli_davet_ile_katil` fonksiyonlarındaki `RETURN QUERY SELECT` ifadeleri `RETURNS TABLE` tipleriyle açık cast'lerle birebir eşitlendi.
- **Eski Şema NOT NULL Koruması:** `panel_davetleri` tablosunda eski şemadan kalabilecek `olusturan_kullanici_id` ve benzeri fazladan `NOT NULL` sütunlar için otomatik `DROP NOT NULL` bloğu eklendi.

## Doğrulama
- İstemci TypeScript dosyalarında değişiklik yapılmadı; önceki `npx tsc --noEmit` kontrolü 0 hata ile geçmiştir.
- `git status` kontrolünde `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/06_sureli_qr_ve_link_davetleri.sql`
- `SON_DEGISIKLIK.md`
