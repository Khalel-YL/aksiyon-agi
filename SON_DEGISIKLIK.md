# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 20:35 (+03:00)

- Expo Go uyumlu `expo-blur`, `expo-linear-gradient` ve `expo-haptics` paketleri kurularak özgün karbon/taş renk paletine (`#09090B`/`#131418` ve `#F4F3EF`/`#FFFFFF`), Bakır/Adaçayı/Petrol gradient mod vurgularına ve rafine monokrom hap butonlara geçildi.
- `AltMenuDock.tsx` bileşeninde `BlurView` buzlu cam oval kapsül, liste kaydırmalarını altta eriten `LinearGradient` perde, `Haptics` + `Animated.spring` destekli squircle mod çekirdeği ve 3 noktalı mod göstergesi oluşturuldu.
- `KartlarSekmesi.tsx`, `PanellerSekmesi.tsx` ve `GecmisSekmesi.tsx` görünümleri yatay kaydırılabilir filtre çipleri, yumuşak ikon kapsülleri, 1px cam kenarlıklı ferah kartlar ve sadeleştirilmiş aksiyonlarla yenilendi.
- Ortak `BottomSheetKapsayici.tsx` bileşeniyle tüm modallar (`KartDetayModali`, `YeniKartModali`, `YeniPanelModali`, `KodaGoreKatilModali`, `PanelUyeleriModali`, Hesap Modalı) `BlurView` arka karartmalı ve alt kenara sıfır oturan bottom sheet yapısına geçirildi.
- `ortak/PROJE_DURUMU.md` dosyası yeni tasarım sistemi ve eklenen Expo paketleriyle güncellendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `mobil/package.json`
- `mobil/package-lock.json`
- `mobil/App.tsx`
- `mobil/src/theme.ts`
- `mobil/src/styles.ts`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/BottomSheetKapsayici.tsx` (yeni)
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/GecmisSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/KodaGoreKatilModali.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
