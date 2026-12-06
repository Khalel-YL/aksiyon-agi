# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 (Paket 1)
- `supabase/18_paket1_cekirdek_onay_ihtilaf_ekler.sql` eklendi: kendine kartta otomatik `tekil`, mali karşı onaylı kartta 2 kademeli `kart_katilimcilari` (`islemde` -> `teyit_bekliyor` -> `tamamlandi`), `kapat` karşı onay kilidi, gerekçeli `reddet` + `yeniden_ac`, `kart_ekleri`/`storage.objects` RLS (`yedek_sahip`, `kart_katilimcilari`, `IS DISTINCT FROM`) ve Realtime yayını.
- `BottomSheetKapsayici.tsx`, `KvkkGorselModali.tsx` (`modalOlmadan`), `kvkkGorsel.ts` (`Buffer` Hermes güvencesi), `KartDetayModali.tsx` ve `YeniKartModali.tsx` içinde iç içe `<Modal>` kaldırılarak `ustKatman` mimarisiyle iOS modal donması ve Hermes Buffer çökmesi giderildi.
- `veriServisi.ts` içinde Android Storage yüklemesi için `ArrayBuffer` dilimi (`ek.bytes.buffer.slice(...)`), düz UUID `kartId` desteği, `createSignedUrl` hata logu ve yeni kullanıcıya tek `Kişisel Alanım` başlangıcı uygulandı.
- `KartDetayModali.tsx`, `YeniKartModali.tsx`, `types.ts` ve `App.tsx` içinde `yeniden_ac`, zorunlu gerekçeli itiraz formu, kademeli/karşı onay kilidi, kurumsalda panelsiz işlem yasağı ve mod değişiminde arama sıfırlama eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (çıkış kodu: 0).

## Değişen Dosyalar
- `supabase/18_paket1_cekirdek_onay_ihtilaf_ekler.sql`
- `mobil/src/components/BottomSheetKapsayici.tsx`
- `mobil/src/components/KvkkGorselModali.tsx`
- `mobil/src/utils/kvkkGorsel.ts`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/types.ts`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
