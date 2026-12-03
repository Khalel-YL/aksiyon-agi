# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `veriServisi.ts`, `App.tsx`, `KartlarSekmesi.tsx` ve `PanellerSekmesi.tsx` içinde `paneller`, `kartlar` ve `hareketler` sorguları `Promise.allSettled` ile izole edildi; aktif yükleme hatası varken yanıltıcı "her şey yolunda" boş durumu yerine hata kartı ve "Tekrar Dene" butonu gösterildi.
- `YeniPanelModali.tsx` sadeleştirildi: çift "3." numaralandırma ve paket alt yazısındaki tekrar eden Finans metinleri kaldırıldı, seçili paket çerçevesi tek tip marka vurgu rengine alındı, "Panel Bağ Tipi", "Üyeden İstenecek Bilgi Başlığı" ve "Hangi Şapkada Görünsün?" alanları kapalı "Gelişmiş Ayarlar (İsteğe Bağlı)" akordeonuna taşındı.
- `CoreModuleScreen.tsx` ve `styles.ts` içinde üst hata/bilgi kutularının dikey kesilmesi (`minHeight: 44`, `flexShrink: 0`) giderildi, sesli taslak sayısal kutularına üst etiketler ("Tutar (₺)", "Tahmini Maliyet", "Onay Eşiği (₺)") eklendi ve alt menü için `paddingBottom` artırıldı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/KartlarSekmesi.tsx` (güncellendi)
- `mobil/src/components/PanellerSekmesi.tsx` (güncellendi)
- `mobil/src/components/YeniPanelModali.tsx` (güncellendi)
- `mobil/src/components/CoreModuleScreen.tsx` (güncellendi)
- `mobil/src/styles.ts` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
