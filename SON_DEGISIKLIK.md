# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 — Paket 5: SQL Onarımı, 360° Çember→Panel Daveti, YeniKartModali & Panel Ayarları ve Premium 3D Cam Orb
- **Supabase SQL Onarımı & 360° Davet:** `20_paket3` başına `private_card_erisimi_var_mi(uuid)` fonksiyonu, güvenli UUID cast'li storage politikaları ve `NOTIFY pgrst, 'reload schema'` eklendi; `21_paket5_cemberden_panel_daveti_ve_onarim.sql` ile `panel_davet_talepleri` tablosu, Realtime ve 3 `SECURITY DEFINER` RPC oluşturuldu.
- **Çemberden Kurumsal Panele 1 Tıkla Davet:** `PanelUyeleriModali` ve `PanelDavetModali` içine "Çemberimden Davet Et" listesi ve push bildirimli davet akışı, `PanellerSekmesi` + `KartlarSekmesi` + `App.tsx` içine Realtime senkronize "Gelen Panel Davetleri" kabul/red kartı eklendi.
- **YeniKartModali, Kişisel Davet & Panel Ayarları:** Kendime açılan kartlarda ve tek seçenekli akışlarda anlamsız tekil buton gizlendi, Alt Türler yatay tek satır çiplere alındı, alt madde unutma koruması ve Türkçe şema cache hata mesajı eklendi; `PersonalInviteModal` 3 sade seçeneğe (`Eş`, `Aile`, `Arkadaş & Çevre`) indirildi ve `PanelAyarlariModali` 4 çatı 2×2 kompakt ızgaraya dönüştürüldü.
- **Premium 3D Cam Orb:** `AltMenuDock.tsx` içinde siyah/koyu yarımküre ve kafa bölünmesi kaldırılarak Bireysel (mercan-gül) ve Kurumsal (buz-mavi/safir) tam simetrik inci beyazı ikonlu 3D mücevher-cam küre tasarlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata**
- `git status --short` -> `.env` ve `mobil/.env` izlenmiyor.

## Değişen Dosyalar
- `supabase/20_paket3_cember_gruplar_kopru_ve_panel_yonetimi.sql`
- `supabase/21_paket5_cemberden_panel_daveti_ve_onarim.sql` (yeni)
- `mobil/src/types.ts`, `mobil/src/services/veriServisi.ts`, `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/components/PanelUyeleriModali.tsx`, `mobil/src/components/PanelDavetModali.tsx`, `mobil/src/components/PanellerSekmesi.tsx`, `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/YeniKartModali.tsx`, `mobil/src/components/PersonalInviteModal.tsx`, `mobil/src/components/PersonalConnectionsPanel.tsx`, `mobil/src/components/PanelAyarlariModali.tsx`, `mobil/src/components/AltMenuDock.tsx`
- `mobil/App.tsx`, `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
