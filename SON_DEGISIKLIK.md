# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `core_schedule_rules` tablosu ve `cekirdek_esik_guncelle` RPC'si (`supabase/13_sektorel_esik_ve_mali_takvim.sql`) `target_value`, `step_delta` ve `last_observed_value` alanlarıyla tam uyumlu hale getirildi.
- `coreTypes.ts` ve `coreModuleService.ts` yeni eşik alanlarıyla senkronize edildi.
- `CoreModuleScreen.tsx` içine ayrı mağaza modu açmadan bağlam içi tek dokunuşluk **Hızlı Kalem** çipleri (`Aidat`, `Bakım / Onarım`, `Malzeme / Montaj`, `Danışmanlık`) ve sade %20 çekirdek akışı eklendi.
- Tek adımlı KVKK onayı, kilitli kayıt + `parent_record_id` revizyonu, tahsilat ayrımı ve `micro` ölçekte hiyerarşi gizleme kuralları korundu.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `supabase/13_sektorel_esik_ve_mali_takvim.sql` (güncellendi)
- `mobil/src/types/coreTypes.ts` (güncellendi)
- `mobil/src/services/coreModuleService.ts` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
