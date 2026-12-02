# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `mobil/src/types.ts` ve `mobil/src/services/personalPrivacyService.ts` güncellendi: `PrivateCardMemberRow` ve `getMyPrivateCards` içinden olmayan `role` alanı kaldırıldı; `VISIBILITY_META.restricted` açıklaması RLS davranışına göre düzeltildi; `kullaniciAdlariniGetir` doğrudan tablo sorgusu yerine `get_connected_user_names` RPC'sine geçirildi ve 5 yeni kişisel davet RPC fonksiyonu (`createPersonalInvite`, `listMyPersonalInvites`, `revokePersonalInvite`, `previewPersonalInvite`, `redeemPersonalInvite`) eklendi.
- `mobil/app.json` içindeki var olmayan `expo-notifications` `sounds` dizisi kaldırıldı; `GirisEkrani.tsx` sabit `#FFFFFF` renkleri `tema.monokromButonYazi` ile değiştirildi; `KartlarSekmesi.tsx` üzerindeki `+ + İzole Kart` metin tekrarı düzeltildi.
- `CreateIsolatedCardModal.tsx` form sıfırlama etkisi yalnızca `visible` `false -> true` geçişine bağlandı ve `blurTargetRef` desteği eklendi.
- `PersonalConnectionsPanel.tsx` içindeki iç içe `PrivacyControlModal` kaldırılarak `App.tsx` seviyesine kardeş modal olarak taşındı; `cikisYap()` state sıfırlamaları, `bireyselVerileriYukle` hata loglaması, `yeniKartKaydet` ek yükleme hatasında çift kart koruması ve tüm modallara `blurTargetRef` aktarımı tamamlandı.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/app.json`
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/components/GirisEkrani.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/CreateIsolatedCardModal.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/src/components/PrivacyControlModal.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/KodaGoreKatilModali.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
