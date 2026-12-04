# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-04 (Paket 7B)
- **Dairesel Tek-Kimlik Orb (Split-Aura + Kravatlı Tek Kişi SVG):** `AltMenuDock` içindeki yatay kapsül kaldırılarak `60×60` tam yuvarlak daireye (`68×68` dış nefes alan halka) dönüldü; aktif moda göre keskin çizgisiz blurlu iki yarımküre renk geçişi, `react-native-svg` ile ortadan bölünmüş tek kişi + sağda kravat/yaka ikonu ve sol/sağ üst kenarda zarif bildirim rozetleri eklendi.
- **3 Saniyelik İnsan Dili Kart Formu (`YeniKartModali`):** Numaralı mühendis başlıkları ve sahte mikrofon dikte butonu kaldırıldı; ilk görünüm `Ne için?`, `Başlık` (+ tahsilatta `Tutar (₺)`) ve `Kime?` (2+ panelde kompakt panel seçici + yatay üye çipleri) olarak sadeleştirildi. Alt tür, tarih, not, akış kuralı, öncelik, IBAN, dış bağlantı ve KVKK görsel ekleme `+ Detay Ekle` çekmecesinde toplandı; alt buton metni `Kendime Kaydet` / `Gönder` / `${n} Kişiye Gönder` olarak güncellendi.
- **İnsan Dili Panel Formu (`YeniPanelModali`):** `"Bu alanda neler takip edilecek?"` başlığı, günlük Türkçe tür isimleri ve sonuç odaklı bağ tipi etiketleri (`Üyeler Birbirini Görmesin` / `Herkes Birbirini Görsün`) uygulandı.
- **Sahte Mikrofon Temizliği (`CreateIsolatedCardModal`):** Yanıltıcı `Dikte` (`mic-outline`) butonu, `mikrofonIpucu` state'i ve ilgili zamanlayıcı kaldırıldı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/styles.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/CreateIsolatedCardModal.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
