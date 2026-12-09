# Son Değişiklik Kaydı (Paket 19)

## Tarih ve Özet
- **Tarih:** 2026-12-09
- **Paket 19 — Bireysel Pudra Pembe Tema + 3D Noktasal Işıklı Merkez Orb + WhatsApp Tek Tık Davet + Bireysel 4. Kategori & UI Düzeltmeleri:**
  - `theme.ts` & `YasayanAtmosferArkaPlan.tsx`: Bireysel mod Pudra Pembe / Soft Blush Rose (`#BE185D` / `#F472B6`, zemin `#FDF7FA` / `#110B10`) paletine geçirildi; Kurumsal Derin Safir/Buz Mavisi (`#1D4ED8` / `#38BDF8`) korundu.
  - `MerkezOrb.tsx`: Açık temada inci beyazı kristal cam küre (`#FFFFFF` -> `#F5F0F6`), koyu temada derin safir-gece küre, ortada çizgisiz negatif boşlukla ayrılmış sade bireysel yarı + ceket yakalı, koyu lacivert kravatlı ve yaka kartlı kurumsal yarı, 16 noktasal (stardust) ışık parçacığı ve karşı dünya nabız sinyaliyle yenilendi.
  - `AkilliTurSecici.tsx` & `YeniKartModali.tsx` & `YeniKartHedefSecici.tsx`: Bireysel 4. kategori (`Hesap / Paylaşım`) geri getirildi, aktif kategori vurgusu netleştirildi, üst büyük sekme kaldırılarak yalnızca başkasına ve ödeme dışı kartlarda `Sadece bilgilendirme (Gördüm yeterli)` anahtarı bağlandı, Bireysel `Kime?` satırına `+ Kişi Davet Et` kısayolu eklendi.
  - `helpers.ts` (`whatsappIleDavetPaylas`), `PersonalInviteModal.tsx`, `PanelDavetModali.tsx`: Tek tıkla WhatsApp davet mesajı + `aksiyonagi://` deep link desteği eklendi, çift "Süresi doldu" metni temizlendi.
  - Dil birliği (`Kişisel` -> `Bireysel`, `Onay / İhtilaf` -> `Onay / Revize`), `KurumsalOzetSekmesi` alt başlık sadeleştirmesi, 2 satırlı Kasa Özeti şeridi ve eksi bakiye (`#FDA4AF`) vurgusu tamamlandı.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **30 GEÇTİ | 0 UYARI | 0 KALDI** (tüm dosyalar `<75 KB`)
- `npm run test:aksiyon`: **9 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `mobil/src/theme.ts`
- `mobil/src/components/YasayanAtmosferArkaPlan.tsx`
- `mobil/src/components/MerkezOrb.tsx`
- `mobil/src/components/KarsilamaAkisi.tsx`
- `mobil/src/components/AkilliTurSecici.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/src/components/PersonalInviteModal.tsx`
- `mobil/src/components/PanelDavetModali.tsx`
- `mobil/src/components/PanelIslemleriModallari.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/utils/helpers.ts`
- `mobil/App.tsx`
- `mobil/testler/tam-denetim.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
