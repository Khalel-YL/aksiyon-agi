# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `'tumu'` modu `types.ts`, `theme.ts`, `AltMenuDock.tsx`, `PanellerSekmesi.tsx`, `KartlarSekmesi.tsx` ve `App.tsx` içinden kaldırılarak yalnızca `bireysel` (`panel.tip === 'kisisel'`) ve `kurumsal` (`panel.tip !== 'kisisel'`) modları bırakıldı; ikincil şapka filtresi kaldırıldı.
- `YeniPanelModali.tsx` içinde 4 sektör paketi kaldırılıp doğrudan 4 Çatı Arketipi (`Süreç & Görev`, `Zaman & Kaynak`, `Varlık & Döngü`, `Transfer & Değer`) çoklu seçimi, moda göre `Yeni Kişisel Alan` / `Yeni Kurumsal Panel` ayrımı ve `yeniPanelEkle` dönüşüyle anında listeleme eklendi.
- `YeniKartModali.tsx` içinde eski `2. Kart Tipi` kaldırıldı; başlık/panel listesi moda göre ayrıldı, şablonlar `kapsam`, `aktif_arketipler` ve `finans_katmani_aktif` kurallarına göre filtrelendi, standart kartlar `evrensel_kart_olustur` ile bağlandı.
- `App.tsx` üst başlığında profil (`İB`) butonunun soluna sabit ayar ikonu (`settings-outline`) yerleştirildi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/theme.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/AltMenuDock.tsx` (güncellendi)
- `mobil/src/components/PanellerSekmesi.tsx` (güncellendi)
- `mobil/src/components/KartlarSekmesi.tsx` (güncellendi)
- `mobil/src/components/YeniPanelModali.tsx` (güncellendi)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
