# Son Değişiklik Kaydı (Paket 20A)

## Tarih ve Özet
- **Tarih:** 2026-12-09
- **Paket 20A — Veri-Odaklı Kart Motoru (32 Özgün Alt Başlık) + Modern Takvim/Vardiya Seçici + QA Kapısı:**
  - `YeniKartModali.tsx` & `AkilliTurSecici.tsx`: Ana kategori ve alt başlık başlangıçta `null` (seçimsiz) olarak açılacak şekilde güncellendi; bireysel modda 4 ana başlığın tümünün seçilebilmesi sağlandı ve her ana başlık yalnızca kendi 4 alt başlığını açacak şekilde düzeltildi. `Kişi Davet Et` çipindeki çift `+` kaldırıldı.
  - `mobil/src/config/kartAltTipSemalari.ts`: 16 Bireysel + 16 Kurumsal olmak üzere toplam **32 benzersiz alt başlık**, `baslikPlaceholder`, `tarihModu`, `checklistModu` ve `ozelAlanlar` tek veri-odaklı şemada toplandı.
  - `ModernTarihSaatSecici.tsx` & `AltTipOzelAlanlari.tsx`: Pazartesi başlangıçlı modern 7 sütunlu aylık takvim (`Bugün` / `Yarın` / `+3 Gün` / `Takvim`), tarih aralığı bandı, sade saat seçici, tek-tık vardiya çipleri (`08:00–16:00`, `16:00–00:00`, `00:00–08:00`, `09:00–18:00` + `Özel Saat`), Ortak Masraf kişi başı pay hesaplayıcı, Aidat dağıtım önizlemesi ve Teklif/Hakediş KDV hesaplayıcı eklendi.
  - `KartDetayModali.tsx`: 32 alt başlığın özel alanları (`ozel_alanlar`) okunaklı Türkçe etiket ve değerlerle detay ekranına bağlandı.
  - `mobil/testler/tam-denetim.mjs`: 32 benzersiz alt tip, `baslikPlaceholder`, `ozelAlanlar` ve `YeniKartModali` `null` başlangıç QA kapısı eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **32 GEÇTİ | 0 UYARI | 0 KALDI** (tüm dosyalar `<75 KB`)
- `npm run test:aksiyon`: **9 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `mobil/src/config/kartAltTipSemalari.ts` (yeni)
- `mobil/src/components/yeniKart/ModernTarihSaatSecici.tsx` (yeni)
- `mobil/src/components/yeniKart/AltTipOzelAlanlari.tsx` (yeni)
- `mobil/src/components/yeniKart/YeniKartHedefSecici.tsx`
- `mobil/src/components/AkilliTurSecici.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/testler/tam-denetim.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
