# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 7C)
- **Dolgulu Tam-Profil Tek-Kimlik Orb SVG (`AltMenuDock`):** İnce çizgili ikon kaldırılarak `60×60` tam yuvarlak daire içini dolduran, sol yarımda sade gündelik silüet, sağ yarımda V-yaka ceket omzu ve yarım kravat, ortada hafif dikey ışık ekseni barındıran dolgulu `react-native-svg` profili eklendi.
- **2×2 Kaydırmasız Sabit Izgara (`YeniKartModali`):** `"Ne için?"` 4 ana tür seçimi ve `+ Detay Ekle` içindeki `"Alt Tür"` 4 seçeneği yatay kaydırmasız `2×2` (`width: '48.5%'`) sabit ızgaraya çevrildi.
- **Tekleştirilmiş Bireysel/İzole Kart Akışı (`KartlarSekmesi`, `KisiselOzetSekmesi`, `YeniKartModali`):** Üst çubuktaki ayrı kırmızı `+ İzole Kart` butonu kaldırıldı; bireysel modda tek `+ Yeni` kapısından `Kendime`, `Sadece Eşim`, `Çemberden Seç` ve panel üyelerine gönderim sağlandı. İzole kartlar `akisSegmenti` (`Aktif` / `Tamamlananlar`) ile filtrelenip sayaçlara dahil edildi ve tıklanabilir hale getirildi.
- **Etkileşimli İzole Kart Detay Modalı & SQL (`IzoleKartDetayModali`, `personalPrivacyService`, `16_paket_7c_izole_kart_etkilesim.sql`):** `private_cards` durum sütunları, `private_card_notes` tablosu + Realtime + RLS ve `toggle_private_card_status`, `upsert_private_card_note`, `delete_private_card` RPC'leri eklendi; `IzoleKartDetayModali` kardeş modal olarak `App.tsx` içine bağlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx` (Yeni)
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/types.ts`
- `mobil/App.tsx`
- `supabase/16_paket_7c_izole_kart_etkilesim.sql` (Yeni)
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
