# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 20:46 (+03:00)

- `mobil/src/theme.ts` ve `mobil/src/styles.ts` Airbnb × Tesla monokrom tasarım çizgisine geçirildi (`#FFFFFF` / `#060709` zeminler, `#171A20` / `#FFFFFF` yüksek kontrastlı aksiyon butonları, Titanyum / Mercan `#FF385C` / Safir `#3E6AE1` mod imzaları).
- Deprecated `experimentalBlurMethod` prop'u kaldırılıp `App.tsx` ana ekran kapsayıcısı `BlurTargetView` ile sarıldı; `AltMenuDock.tsx` ve `BottomSheetKapsayici.tsx` içinde `blurTarget` + `blurMethod="dimezisBlurView"` kullanılarak Android'de sıfır uyarılı canlı blur sağlandı.
- `AltMenuDock.tsx` arka cam katmanı (`overflow: 'hidden'`) ve ön etkileşim katmanı (`overflow: 'visible'`) olarak ikiye ayrıldı; orta çekirdek butonun üstten kırpılması tamamen giderildi ve `Animated.spring` ile modlara göre köşe geometrisi (`20` / `28` / `15`) dönüşen yapı kuruldu.
- Üst başlık alanı (`fontSize: 28`, keskin tipografi), yatay filtre çipleri ve görsel gürültüsü azaltılmış ferah kartlar (`padding: 20`) güncellendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `mobil/App.tsx`
- `mobil/src/theme.ts`
- `mobil/src/styles.ts`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/BottomSheetKapsayici.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/GecmisSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
