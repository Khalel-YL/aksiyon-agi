# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 20:50 (+03:00)

- Android'de `BlurView` katmanının alt menü ikonlarını ve orta çekirdeği örtmesini engellemek için `AltMenuDock` katman sırası (`LinearGradient` `zIndex: 1, elevation: 0` -> cam arka katman `zIndex: 2, elevation: 2` -> ön etkileşim katmanı `zIndex: 20, elevation: 10, collapsable: false` -> orta çekirdek `zIndex: 30, elevation: 14`) yeniden düzenlendi.
- `BottomSheetKapsayici` içinde arka `BlurView` karartması `zIndex: 1, elevation: 0` ile en alta, modal gövdesi ise `zIndex: 10, elevation: 12, collapsable: false` ile üste sabitlendi.
- `App.tsx` içinde `<AltMenuDock>` bileşeninin `<BlurTargetView>` dışında kardeş (sibling) olarak render edilmesi doğrulandı.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `mobil/src/styles.ts`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/BottomSheetKapsayici.tsx`
- `SON_DEGISIKLIK.md`
