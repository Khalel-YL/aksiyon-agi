# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- **Bireysel Mahremiyet ve İzole Kart** modülünün 1. Adımı (Tipler ve Servis Katmanı) mevcut kurumsal/panel akışlarına ve UI ekranlarına dokunmadan eklendi.
- `mobil/src/types.ts` içine `personal_connections`, `connection_privacy_controls`, `private_cards`, `private_card_members` tipleri ile `RELATION_LABELS` ve `VISIBILITY_META` (sayısal puan içermeyen Türkçe etiket ve renk sabitleri) eklendi.
- `mobil/src/services/personalPrivacyService.ts` oluşturularak `kullanicilar.auth_user_id` eşleştirmesiyle `getMyConnectionsWithPrivacy`, `sendConnectionInvite`, `respondToConnectionInvite`, `removeConnection`, `upsertPrivacyControl`, `createIsolatedCard` ve `getMyPrivateCards` fonksiyonları dışa aktarıldı.
- `ortak/PROJE_DURUMU.md` yeni tablolar, `create_isolated_card` RPC'si ve `personalPrivacyService.ts` ile güncellendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/src/types.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
