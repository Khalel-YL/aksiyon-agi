# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `coreModuleService.ts` içinde `resolveCandidateUserIds` eklendi; `fetchKvkkConsent` ve `recordKvkkConsent` akışında hem `kullanici.id` hem de `supabase.auth.getUser()` (`authUser.id`) kontrol edilerek `kvkk_consents` kalıcılığı sağlandı.
- `fetchUserContexts` ve `createCoreContext` fonksiyonları her iki kullanıcı/auth kimliğiyle uyumlu sorgulama ve yazma yapacak şekilde güncellendi.
- `formatSchemaError` yardımcısı ile şema, RLS ve FK hataları kullanıcıya net Türkçe hata mesajı olarak yansıtıldı.
- Kilitli kayıt, revizyon, tahsilat ayrımı ve veri tüneli kuralları korundu.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/services/coreModuleService.ts` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
