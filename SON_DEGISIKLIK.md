# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 24B — Ölçeklenme ve Performans Mimarisi)
- **50'lik Chunk ve Akıllı Sayfalama:** `veriServisi.ts` içinde ortak `KART_SELECT_SUTUNLARI` tanımlandı, `kartKatilimcilariniTopluGetir` maksimum 50'lik chunk'larla `Promise.all` sorgusu atacak şekilde güncellendi; `kullaniciVerileriniGetir` aktif (`limit(250)`) + ilk 50 tamamlanan (`range(0, 49)`) sorgulara bölündü ve `dahaFazlaTamamlananKartGetir` ile `sadeceKartVeHareketleriYenile` eklendi.
- **Gerçek FlatList Sanallaştırması:** `KartlarSekmesi.tsx` içindeki akış `<FlatList>` (`initialNumToRender={12}`, `maxToRenderPerBatch={10}`, `windowSize={7}`, `removeClippedSubviews`, klavye odak korumalı `ListHeaderComponent`, `Daha Fazla Yükle` alt butonu ve `RefreshControl`) yapısına geçirildi.
- **Dış ScrollView Ayrımı ve `App.tsx` Küçültme:** `App.tsx` içinde `aktifSekme === 'gelenler'` dış `<ScrollView>` dışına alındı; `UstDurumBandi.tsx` ve `useUygulamaKopruEfektleri.ts` ayrıştırılarak `App.tsx` `65.83 KB` (< 66 KB) boyutuna indirildi.
- **Hedefli Realtime:** `useCanliRealtime.ts` içinden gereksiz alt tablo dinleyicileri (`kart_alt_maddeleri`, `kart_ekleri`, `kart_katilim_notlari`) çıkarıldı; kalan tablolar Kart, Panel & Ağ ve Finans & Bireysel olmak üzere 3 ayrı 600 ms debounce'lu hedefli işleyiciye ayrıldı.

## Doğrulama
- `npx tsc --noEmit`: 0 hata.
- `npm run test:tam`: 49 geçti, 0 uyarı, 0 kaldı.
- `npm run test:ui`: 9/9 test paketi, 39/39 test geçti (`performansVeSayfalama.test.tsx` dahil).
- `npm run test:aksiyon`: 15/15 canlı uçtan uca aksiyon testi geçti.
- **Not:** EAS OTA (`npm run yayinla`) bu pakette kural gereği çalıştırılmadı.

## Değişen Dosyalar
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/UstDurumBandi.tsx`
- `mobil/src/hooks/useCanliRealtime.ts`
- `mobil/src/hooks/useUygulamaKopruEfektleri.ts`
- `mobil/App.tsx`
- `mobil/testler/ui/performansVeSayfalama.test.tsx`
- `mobil/testler/tam-denetim.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
