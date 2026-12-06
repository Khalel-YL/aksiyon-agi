# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 — Paket 6: Orijinal 3D Split-Aura Orb & Yaka/Kravat Polish, SQL 22 ENUM/Kart/Davet Tam Onarımı ve Premium Üst Bar
- **Orijinal 3D Split-Aura Orb:** `AltMenuDock.tsx` içinde `0131569` sürümündeki iki yarımküreli 3D Split-Aura Orb geri yüklendi; aktif aura opaklığı (`0.24–0.54`), metalik gümüş-lacivert ceket (`#94A3B8`–`#334155`), temiz beyaz V-yaka + `#E2E8F0` lapel konturu ve parlak safir 3D kravat (`#7DD3FC`–`#1E3A8A`) ile netleştirildi, `Çemberim` sekmesi/rozetleri korundu.
- **SQL 22 Tam Onarımı:** `supabase/22_paket6_sql_enum_ve_kart_onarim.sql` ile `create_isolated_card_v2`, `cemberden_panele_davet_et`, `panel_davetine_yanit_ver` (`RETURNS text`) ve `evrensel_kart_olustur` fonksiyonları `jsonb_populate_record` ve `::text` karşılaştırmalarıyla ENUM-güvenli hale getirildi.
- **Mobil Hata & Davet Rozetleri:** `veriServisi.ts` (`panelDavetineYanitVerRpc`) yeni `text` dönüşe uyumlu hale getirildi; `PanelUyeleriModali` ve `PanelDavetModali` içinde davet edilen kişiler `"Davet Gönderildi ✓"` rozetine çevrildi.
- **Premium Üst Bar & 1 Tıkla Kişi Ekleme:** `App.tsx` ve `styles.ts` içinde Geçmiş ekranına `<` geri butonu eklendi (saat ikonu gizlendi), ana ekrana mod-duyarlı `person-add-outline` (Bireysel: bekleyen davet varsa Çemberim, yoksa `PersonalInviteModal`; Kurumsal: yönetici paneli varsa `PanelDavetModali`, yoksa `KodaGoreKatilModali`) ve aktif mod halkalı `İY` avatar eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata**
- `git status --short` -> `.env` ve `mobil/.env` izlenmiyor.

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `supabase/22_paket6_sql_enum_ve_kart_onarim.sql` (yeni)
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PanelUyeleriModali.tsx`, `mobil/src/components/PanelDavetModali.tsx`
- `mobil/App.tsx`, `mobil/src/styles.ts`
- `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
