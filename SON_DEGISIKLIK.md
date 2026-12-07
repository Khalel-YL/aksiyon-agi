# Son Değişiklik Kaydı

## Tarih ve Özet (2026-12-07 — Paket 13)
- Canlıda çalışan 4 temel RPC'nin (`aktif_baglamlarimi_getir`, `create_isolated_card`, `panel_kod_onizle`, `zamanli_tetikleyicileri_isle`) idempotent repo yedeği (`supabase/00_temel_rpc_yedek.sql`) oluşturuldu.
- `supabase/30_paket13_kusur_temizligi_ve_push.sql` ile panel yaşam döngüsü, arşiv filtreleme, Yıldız Panel denetçi görünürlüğü, kodla katılma engel/şapka koruması, `evrensel_kart_olustur` `finans_yonu` yazımı, `kurumsal_finans_ozeti_getir` NULL fallback'i ve `yedek_sahip` RLS/RPC eksikleri onarıldı.
- Sunucu taraflı push gönderimi için `supabase/functions/push-gonder/index.ts` Deno Edge Function oluşturuldu; `bildirimServisi.ts` Edge Function öncelikli ve güvenli istemci fallback'li yapıya geçirildi.
- `veriServisi.ts` (`panelYasamDongusuIslem` eşlemesi + 4 ölü fonksiyon temizliği), `personalPrivacyService.ts` (2 ölü v1 fonksiyon temizliği), `senaryo-testi.mjs` (`custom_group`), `app.json` (`RECORD_AUDIO` izni kaldırma), `.gitignore` (`tam_analiz_paketi/`) ve `ortak/PROJE_DURUMU.md` temizlendi.

## Doğrulama
- `mobil/` içinde `npx tsc --noEmit`: **0 hata** (`TSC_EXIT=0`).
- `mobil/` içinde `npm run test:tam`: **29 GECTI | 1 UYARI | 0 KALDI** (`TEST_EXIT=0`).

## Değişen Dosyalar
- `supabase/00_temel_rpc_yedek.sql` (yeni)
- `supabase/30_paket13_kusur_temizligi_ve_push.sql` (yeni)
- `supabase/functions/push-gonder/index.ts` (yeni)
- `mobil/src/services/bildirimServisi.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/testler/senaryo-testi.mjs`
- `mobil/app.json`
- `.gitignore`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
