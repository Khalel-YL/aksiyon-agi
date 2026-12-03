# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `CoreModuleScreen.tsx` üzerinde sesli taslak (`draft` / `pending_approval`) tek ekran önizlemesi eklendi; kalemler (`voice_items`), tutar, tahmini maliyet, tahmini kâr farkı ve eşik durumu net olarak gösterildi.
- Kullanıcı onayıyla `cekirdek_kayit_kilitle` RPC'si üzerinden `locked` durumuna geçiş ve `audit_logs` izi korundu.
- Kilitli kayıtlarda `Bekliyor` / `Kısmi` / `Tahsil Edildi` (`pending` / `partial` / `paid`) tahsilat güncellemelerinin iş kilidinden ayrı çalışması ve yalnızca `parent_record_id` ile revizyon açılması netleştirildi.
- Mevcut `mobil/` mimarisi ve çekirdek kurallar bozulmadan %20 sade arayüz korundu.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
