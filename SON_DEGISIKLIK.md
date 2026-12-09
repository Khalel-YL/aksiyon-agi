# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 9 Aralık 2026 — **Paket 23B: 7 Kademeli Hibrit Kurumsal Panel Yetki Skalası**
- `mobil/src/config/panelYetkiMatrisi.ts` ve `mobil/src/types.ts` ile 7 hazır rol (`sahip`, `yedek_sahip`, `yonetici`, `muhasebeci`, `saha_gorevlisi`, `katilimci`, `mali_musavir_denetci`) ve 8 kişiye özel izin anahtarı tanımlandı (`sahip` tüm izinler kilitli, `mali_musavir_denetci` salt-okunur `kasa_gor` kilitli).
- `supabase/39_paket23b_panel_yetki_skalasi.sql` canlı Supabase projesine uygulandı: `panel_uyelikleri.ozel_yetkiler`, `public.panel_yetkisi_var_mi` motoru ve finans/yönetim/davet/köprü/kart aksiyon RPC'leri sunucu taraflı yetki denetimiyle güncellendi.
- `mobil/src/components/panelUyeleri/` (`RolYetkiRozeti.tsx`, `YetkiIcerikModali.tsx`, `UyeYetkiDuzenleyici.tsx`, `UnvanRozeti.tsx`) oluşturularak tıklanabilir görev rozetleri, yetki içerik BottomSheet'i, 8 izinlik `Switch` özelleştirme çekmecesi ve kurumsal kartlarda renkli görsel unvan hapları eklendi.
- `PanellerSekmesi`, `PanelUyeleriModali`, `PanelDavetModali`, `PanelKopruleriModali`, `KurumsalOzetSekmesi`, `YeniKartModali`, `KartDetayModali`, `KartlarSekmesi` ve `veriServisi.ts` merkezi `panelYetkisiVarMi` motoruna bağlandı.

## Doğrulama
- `npx tsc --noEmit`: 0 hata
- `npm run test:tam`: 45 geçti, 0 uyarı, 0 kaldı (`App.tsx` ve `mobil/src/` içindeki 76 dosyanın tamamı `< 75 KB`)
- `npm run test:ui`: 6/6 test paketi, 26/26 UI testi geçti (`panelYetkiSkalasi.test.tsx` dahil)
- `npm run test:aksiyon`: 13/13 canlı E2E testi geçti (Adım 13 canlı `ozel_yetkiler` + Denetçi kilidi + temiz geri alma dahil)

## Değişen Dosyalar
- `supabase/39_paket23b_panel_yetki_skalasi.sql`
- `mobil/src/types.ts`, `mobil/src/config/panelYetkiMatrisi.ts`, `mobil/src/services/veriServisi.ts`, `mobil/src/hooks/useCanliRealtime.ts`, `mobil/App.tsx`
- `mobil/src/components/panelUyeleri/{RolYetkiRozeti,YetkiIcerikModali,UyeYetkiDuzenleyici,UnvanRozeti}.tsx`
- `mobil/src/components/{PanelUyeleriModali,PanellerSekmesi,PanelDavetModali,PanelKopruleriModali,PanelIslemleriModallari,KurumsalOzetSekmesi,YeniKartModali,KartDetayModali,KartlarSekmesi}.tsx`
- `mobil/src/components/kartDetay/{KartDetayKatilimcilar,KartDetayZamanCizelgesi}.tsx`, `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/testler/ui/panelYetkiSkalasi.test.tsx`, `mobil/testler/tam-denetim.mjs`, `mobil/testler/aksiyon-testi.mjs`, `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
