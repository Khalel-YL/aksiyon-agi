# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 20:57 (+03:00)

- Android'de `dimezisBlurView` katmanının sayfa sonu veya parlak butonlar geçerken süt grisine dönmesini önlemek için `AltMenuDock` içine kontrast koruyucu yarı saydam cam perdesi (`rgba(10,12,16,0.78)` / `rgba(255,255,255,0.86)`) eklendi ve `BlurView` yoğunluğu Android'de `32`, iOS'ta `55` olarak ayarlandı.
- Dock pasif sekme ikon/etiket kontrastı (`rgba(255,255,255,0.68)` / `rgba(23,26,32,0.58)`) ve pasif mod noktaları (`rgba(255,255,255,0.40)` / `rgba(23,26,32,0.32)`) güçlendirildi.
- `App.tsx`, `KartlarSekmesi.tsx`, `PanellerSekmesi.tsx` ve `GirisEkrani.tsx` içindeki `ScrollView` bileşenlerine `overScrollMode="never"` eklenerek Android esneme/parlama artefaktları engellendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `mobil/App.tsx`
- `mobil/src/theme.ts`
- `mobil/src/styles.ts`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/GirisEkrani.tsx`
- `SON_DEGISIKLIK.md`
