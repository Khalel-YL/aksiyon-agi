# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- 6. adım uç durum korumaları tamamlandı: Tutar <= 0 veya boş başlık ile taslak/revizyon kilitlenmesi hem `coreStateMachine.ts` hem de `supabase/12_cekirdek_modul_ve_hiyerarsi.sql` RPC'lerinde engellendi.
- Tahsil edilen tutarın kayıt + onaylı (`locked`) revizyon toplamını aşmaması için `computeApprovedRevisionTotal` ve `cekirdek_tahsilat_guncelle` üst sınır kontrolü eklendi.
- `interval_days` tarih güncellemesinde geçersiz format girişine karşı mevcut eşiği koruyan doğrulama eklendi.
- `micro` ölçekte hiyerarşi gizliliği, kilitli kayıt değişmezliği ve %20 sade arayüz korundu.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `supabase/12_cekirdek_modul_ve_hiyerarsi.sql` (güncellendi)
- `mobil/src/utils/coreStateMachine.ts` (güncellendi)
- `mobil/src/services/coreModuleService.ts` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
