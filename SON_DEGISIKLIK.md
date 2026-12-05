# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-05 (Paket 7F-Fix)
- **Kök Neden & Çözüm:** `mobil/src/components/KartlarSekmesi.tsx` içinde `birlesikAkisOgeleri` `useMemo` hook'unun `if (paneller.length === 0) return ...` erken dönüşünden sonra (satır 478) çağrılması React Hook sırası ihlaline ("Rendered more hooks than during the previous render") ve ErrorBoundary çöküşüne yol açıyordu; `useMemo` erken dönüşün üstüne taşındı.
- `mobil/src/utils/helpers.ts` (`izoleTarihBicimle`), `mobil/src/components/KartlarSekmesi.tsx` (`birlesikAkisOgeleri`) ve `mobil/App.tsx` (üst bar `bireyselBaglantilar` erişimleri) içine tam null/undefined ve `try/catch` korumaları eklendi.
- `mobil/src/components/HataSiniri.tsx` içine `getDerivedStateFromError(error)` ile `hataMesaji` yakalama ve "Yeniden Dene" butonunun altında silik teknik teşhis özeti satırı eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (çıkış kodu: 0).
- `cd mobil; npx expo export --platform android --no-bytecode`: **1176 modül** hatasız bundle edildi (çıkış kodu: 0).

## Değişen Dosyalar
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/HataSiniri.tsx`
- `mobil/src/utils/helpers.ts`
- `mobil/App.tsx`
- `SON_DEGISIKLIK.md`
