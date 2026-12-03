# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04
- `YeniKartModali.tsx` içinde 4×4 evrensel alt bölüm matrisi (`ALT_BOLUM_MATRISI`), `baslikElleDuzenlendi` başlık kilidi çözümü, premium **"Akış & Detaylar"** açılır satırı (onay kuralı, tek yerde `Normal/Yüksek/Acil` öncelik, fotoğraf ekleme) ve not alanında sesli dikte mikrofon kısayolu eklendi.
- `KartlarSekmesi.tsx` ve `KartDetayModali.tsx` içine üst satır yön rozetleri (`Sen → Hedef`, `Gönderen → Sen`, `Kendine`), `alt_tur_etiket` gösterimi ve Kurumsal/Bireysel kart kapatma skalası (`geri_cek`, *"Ben Hallettim"*, `tamamlanma_notu` rozeti) eklendi.
- `KisiselOzetSekmesi.tsx` içindeki 4 istatistik kartı tıklanabilir hale getirilip ilgili sekme/modallara bağlandı.
- `BottomSheetKapsayici.tsx` içine tutamaçtan aşağı/yana kaydırarak kapatma (`PanResponder`), `App.tsx` içine `BackHandler` geri kaydırma yığını, `PanellerSekmesi.tsx` + `veriServisi.ts` + Hesap Ayarları modalı içine ise Panel Silme / Arşivleme / Arşivden Geri Açma yaşam döngüsü eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/src/components/KartlarSekmesi.tsx` (güncellendi)
- `mobil/src/components/KartDetayModali.tsx` (güncellendi)
- `mobil/src/components/KisiselOzetSekmesi.tsx` (güncellendi)
- `mobil/src/components/PanellerSekmesi.tsx` (güncellendi)
- `mobil/src/components/BottomSheetKapsayici.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `ortak/PROJE_DURUMU.md` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
