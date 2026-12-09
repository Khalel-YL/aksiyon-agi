# Son Değişiklik Kaydı (Paket 18)

## Tarih ve Özet
- **Tarih:** 2026-12-09
- **Paket 18 — Dokunsal Minimalizm (Kehribar & Safir) + Bölünmüş 3D Merkez Orb + Duyuru Modu + 3 Ekranlık Karşılama:**
  - Yeni görsel kimlik: Bireysel modda Sıcak Kehribar (`#D97706` / `#F59E0B`), Kurumsal modda Derin Safir/Buz Mavisi (`#1D4ED8` / `#38BDF8`), derin gece antrasiti (`#0A0F1A`) / kırık açık zemin (`#F5F7FB`), kartlarda sol `3px` durum kenar ışığı ve `tabular-nums` sayısal hiyerarşi uygulandı.
  - `MerkezOrb.tsx`: `react-native-svg` ile dikey çizgisiz, temiz negatif boşlukla bölünmüş 3D hisli insan silüeti, nefes alan hale, karşı dünya nabız sinyali ve uzun basma hızlı aksiyon menüsü (`Yeni Kart Aç` / `İşletme Değiştir`) eklendi.
  - `supabase/33_paket18_duyuru_modu.sql` canlıya uygulandı ve arayüze bağlandı: `Onaylı İş | Duyuru (Gördüm Yeterli)` seçicisi, `Gördüm / Okudum` tek tık butonu, `X/Y Gördü` rozeti ve saatli görenler listesi eklendi.
  - `KarsilamaAkisi.tsx`: 3 ekranlık sade karşılama akışı (AsyncStorage ile ilk açılışta 1 kez + Profil/Ayarlar altında `Nasıl Çalışır?` erişimi) eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **30 GEÇTİ | 0 UYARI | 0 KALDI** (tüm dosyalar `<75 KB`)
- `npm run test:aksiyon`: **9 GEÇTİ | 0 KALDI** (9. adım: çoklu kişili Duyuru kartı `1/2` açık -> `2/2` otomatik kapanış canlıda doğrulandı ve temizlendi)

## Değişen Dosyalar
- `supabase/33_paket18_duyuru_modu.sql` (yeni)
- `mobil/src/theme.ts`
- `mobil/src/components/YasayanAtmosferArkaPlan.tsx`
- `mobil/src/components/MerkezOrb.tsx` (yeni)
- `mobil/src/components/KarsilamaAkisi.tsx` (yeni)
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/HesapModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/kartDetay/KartDetayAksiyonCubugu.tsx`
- `mobil/src/components/kartDetay/KartDetayKatilimcilar.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/App.tsx`
- `mobil/testler/tam-denetim.mjs`
- `mobil/testler/aksiyon-testi.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
