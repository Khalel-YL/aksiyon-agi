# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 6D — Bağımsız Kod & SQL Denetimi Bulguları)
- `YeniKartModali.tsx` ve `veriServisi.ts` içinde evrensel kart oluşturma sonrası `kartOdemeDetayiGuncelleRpc` ile IBAN/alıcı/banka/vade kaydı ve `kartEkiYukle` ile KVKK korumalı fotoğraf/dekont eklerinin yüklenmesi sağlandı; bireysel modda `BIREYSEL_ARKETIP_ETIKETLERI` kullanıldı.
- `personalPrivacyService.ts` içindeki `kullaniciAdlariniGetir` fonksiyonu `get_connected_user_names` çıktısından `full_name` sütununu da okuyacak şekilde düzeltildi.
- `KartDetayModali.tsx` içinde gelen bireysel kartlarda `Katılamıyorum` butonu her zaman görünür yapıldı; `odemeBilgisiVarMi` ve `vadeBilgisi` kontrolleri `transfer_deger` arketipini de kapsayacak şekilde genişletildi.
- `helpers.ts` (`panelYoneticiMi`, `birimEtiketiTemizle`) ve `PanelUyeleriModali.tsx` içinde `yedek_sahip` yetkisi ve sahte şapka etiketi temizliği tamamlandı; `KartDetayModali.tsx`, `YeniKartModali.tsx` ve `KodaGoreKatilModali.tsx` içindeki iç içe `<Modal>` yapıları kardeş fragment'lara taşındı.
- `KartlarSekmesi.tsx`, `KisiselOzetSekmesi.tsx`, `ToastBildirim.tsx`, `PanellerSekmesi.tsx` ve `App.tsx` bireysel dil, animasyon güvenliği, `__DEV__` koruması ve kullanılmayan `sapkaFiltresi` temizliği ile güncellendi; `supabase/14_paket_4c_6c_omurga_ve_sertlestirme.sql` ve `supabase/15_paket_6d_yedek_sahip_ve_kart_odeme.sql` senkronize edildi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` → **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/services/veriServisi.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/KodaGoreKatilModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/ToastBildirim.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/App.tsx`
- `supabase/14_paket_4c_6c_omurga_ve_sertlestirme.sql`
- `supabase/15_paket_6d_yedek_sahip_ve_kart_odeme.sql`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
