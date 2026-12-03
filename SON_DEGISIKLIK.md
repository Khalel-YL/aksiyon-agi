# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `App.tsx`, `theme.ts` ve `AltMenuDock.tsx` içinde varsayılan açılış modu `bireysel` (1. nokta sol, 2. nokta `kurumsal` sağ) olarak ayarlandı.
- `AltMenuDock.tsx` içindeki köşeli kalkan butonu kaldırılarak yerine nefes alan dış parlama halkalı, aurora `LinearGradient` geçişli ve yaylanan 58x58 Siri tarzı yuvarlak Orb mod küresi eklendi.
- `YeniKartModali.tsx` içinde `ozel_akis` şablonları `Ek Seçenekler` altına taşındı, çift "Acil" alanı kaldırıldı, manuel `YYYY-AA-GG` yerine hızlı tarih çipleri (`Tarih Yok`, `Bugün`, `Yarın`, `3 Gün`, `1 Hafta`, `Özel`) + `GG.AA.YYYY` formatlayıcı eklendi ve `Kartı Yayınla` butonu sabit (sticky) alt alana alındı.
- `CoreModuleScreen.tsx` ve `styles.ts` alt boşlukları `paddingBottom: 160` olarak güncellendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/App.tsx` (güncellendi)
- `mobil/src/theme.ts` (güncellendi)
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/styles.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/AltMenuDock.tsx` (güncellendi)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
