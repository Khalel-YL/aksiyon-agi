# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `public.core_schedule_rules` tablosu, RLS politikaları ve `cekirdek_esik_guncelle` `SECURITY DEFINER` RPC'si (`supabase/13_sektorel_esik_ve_mali_takvim.sql`) oluşturuldu.
- Sektörel dinamik eşikler (`odometer_km`, `interval_days`, `date`) ve kullanıcı/müşavir tarafından doğrulanmış mali/resmî takvim (`official_fiscal_calendar` / `tax_official_date`) servis fonksiyonları (`coreModuleService.ts`) ve tipleri (`coreTypes.ts`) eklendi.
- `CoreModuleScreen.tsx` içine yeni sekme eklemeden sade "Eşik ve Mali Takvim" bloğu ve tek dokunuşla `cekirdek_esik_guncelle` güncelleme akışı eklendi.
- Çekirdek kilitli kayıt (`locked`) koruma kuralları ve `parent_record_id` revizyon / tahsilat ayrımı korundu.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `supabase/13_sektorel_esik_ve_mali_takvim.sql` (yeni)
- `mobil/src/types/coreTypes.ts` (güncellendi)
- `mobil/src/services/coreModuleService.ts` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `ortak/PROJE_DURUMU.md` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
