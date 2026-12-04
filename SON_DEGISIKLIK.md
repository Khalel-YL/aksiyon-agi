# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 7D)
- `AltMenuDock.tsx` içindeki Tek-Kimlik Orb ikonu, `react-native-svg` radyal/lineer gradyanları, düşme gölgesi, katlı ceket yakası, 3D kravat ve cam kubbe parlamasıyla heykelsi 3D cam-seramik tasarıma yükseltildi.
- `YeniKartModali.tsx`, `KartDetayModali.tsx`, `IzoleKartDetayModali.tsx`, `veriServisi.ts`, `personalPrivacyService.ts` ve `types.ts` içine çoklu alt maddeler (kart içi kontrol listesi, mazeret notu ve Realtime dinleyici) eklendi.
- `KartDetayModali.tsx` ödeme bilgileri kutusuna panelin varsayılan IBAN'ı ile kart IBAN'ını karşılaştıran **IBAN Güvenlik Kalkanı** uyarı bandı eklendi.
- `supabase/17_paket_7d_coklu_alt_maddeler.sql` dosyası (`kart_alt_maddeleri` tablosu, RLS, Realtime yayını ve 3 `SECURITY DEFINER` RPC) depoya eklendi ve `ortak/PROJE_DURUMU.md` güncellendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (komut çıkış kodu: 0).

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `supabase/17_paket_7d_coklu_alt_maddeler.sql`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
