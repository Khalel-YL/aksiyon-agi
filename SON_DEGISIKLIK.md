# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 7A)
- **Çift Yarımküreli Tek Orb (Dual-Aura Orb):** `AltMenuDock` içindeki tek yuvarlak küre, `96×50` boyutunda yatay cam kapsül tasarımına dönüştürüldü; Bireysel (`#FF4D8D` -> `#A855F7`) ve Kurumsal (`#2563EB` -> `#06B6D4`) gradyanları tek gövdede birleştirildi, kayan `Animated.spring` ışık vurgusu, pasif yarı koyu cam perdesi ve nefes alan kapsül parlama halkası eklendi.
- **Akıllı Yarı Dokunuş ve Canlı Rozetler:** Sol (`person-outline`) ve sağ (`briefcase-outline`) yarılar için akıllı mod geçişi (`onGorunumModuSec`), dokunsal titreşim (`Haptics`) ve acil durum duyarlı (`#FF385C` / mod rengi, `9+` sınırlı) canlı bildirim rozetleri eklendi.
- **Canlı Mod Sayaçları ve Geçmiş Sekmesi Erişimi:** `App.tsx` içinde açık kartlar, bekleyen kişisel davetler ve bekleyen köprü sayıları `useMemo` ile hesaplanarak `AltMenuDock`'a bağlandı; üst bar sağındaki ayar ikonu `time-outline` / `time` ikonlu Geçmiş sekmesi geçiş butonuna dönüştürüldü.
- **Dar Ekran Dock Düzeni:** `styles.ts` içindeki `dockOrtaYuva` esnekliği `1.55` olarak güncellendi ve yan sekme etiketlerine `numberOfLines={1}` eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/styles.ts`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
