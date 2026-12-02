# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-02
- `KartlarSekmesi.tsx` ana akışı `Aktif (X)` | `Tamamlananlar (Y)` monokrom segment geçişiyle sadeleştirildi; kart satırları 3 net bilgi katmanına (başlık/tutar/acil, yön/birim, durum rozeti) indirildi ve tek cümlelik boş durum eklendi.
- `YeniKartModali.tsx` kademeli gösterime geçirildi: üstte Panel -> yatay Kart Tipi -> Kişi/Başlık/Kısa Not, tahsilat seçilince tutar/vade ve açılır IBAN bloğu, altta tek satırlık açılır "Ek Seçenekler" (KVKK fotoğraf/belge + acil durum).
- `PanellerSekmesi.tsx` kartlarındaki buton kalabalığı tek bir "Yönet" (`•••`) butonuna ve yetkiye duyarlı `BottomSheetKapsayici` yönetim menüsüne toplandı; boş durumda 2 aksiyonlu karşılama kartı ("İlk Panelini Kur" / "QR / Kod ile Katıl") eklendi.
- `KartDetayModali.tsx` içinde birincil aksiyon ("Ödemeyi Yaptım", "Ödemeyi Onayla", "Tamamlandı İşaretle") en belirgin üst konuma alındı; teknik detaylar ve hareket geçmişi alt bloka taşındı ("aksiyon kartı silinmez" ilkesi korundu).

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `SON_DEGISIKLIK.md`
