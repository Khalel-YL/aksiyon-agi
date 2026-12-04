# Son Değişiklik Kaydı — Paket 6B (Ekran Hataları, Samimi Dil & Katılımcı Yanıt Notu)

## Tarih ve Özet
- **Tarih:** 2026-12-04
- **Hesap Modalı Taşması & Arşiv Panelleri (`App.tsx`, `veriServisi.ts`):** `Tek Kimlik Hesabım` modalında Ad Soyad alanı `flex: 1`, `flexShrink: 1`, `numberOfLines={1}` ve `ellipsizeMode="tail"` ile düzeltildi. `arsivPanellerimiGetir` yanıtı (`ad` / `panel_adi` / `arsivlenme_tarihi`) normalize edilerek `Arşivlenen Paneller` listesinde panel adı ve arşiv tarihi net görünür hale getirildi.
- **Ham Metadata Temizliği & Bireysel Samimi Dil (`KartDetayModali.tsx`):** `alt_tur`, `alt_tur_etiket`, `tamamlanma_notu` iç alanları gizlendi; `oncelik`, `hedef_tarih`, `saat`, `konum`/`mekan` okunaklı Türkçe'ye ve `10 Ara 2026` tarih biçimine çevrildi. Bireysel kartlarda `Ortak Plan`, `Yanıt Bekliyor`, `Ortak Katılım`, `Geliyorum`/`Katılıyorum`, `Katılamıyorum`, kompakt `Fotoğraf Ekle` çubuğu ve tekil `Katılımcı` gösterimi uygulandı.
- **4×4 Bireysel Çatı Etiketleri (`types.ts`, `YeniPanelModali.tsx`):** DB değerleri korunarak bireysel arayüzde `Görev & Karar`, `Buluşma & Plan`, `Ev, Araç & Bakım`, `Hesap & Paylaşım` etiketleri (`BIREYSEL_ARKETIP_ETIKETLERI`) aktif edildi.
- **Evrensel 4×4 Katılımcı Yanıt Notu & Realtime (`veriServisi.ts`, `KartDetayModali.tsx`, `App.tsx`):** `kartYanitNotlariniGetir` (`kart_katilim_notlari`) ve `kartYanitNotuKaydet` (`kart_yanit_notu_kaydet`) eklendi. Kart detayında opsiyonel tek satırlık `Yanıt Notu` + `Notu Kaydet` alanı, aksiyon butonlarıyla otomatik not kaydı, `Katılımcı Durumları` altında not/saat gösterimi ve `aksiyon-agi-canli` Realtime kanalında `kart_katilim_notlari` dinleyicisi bağlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** (geçti).

## Değişen Dosyalar
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
