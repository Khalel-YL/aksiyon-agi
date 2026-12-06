# Son Değişiklik Kaydı

## Tarih ve Özet
- **2026-12-06 — Paket 7 Tam Hata Temizliği:**
- `supabase/23_paket7_izole_aksiyon_ve_davet_onarim.sql` eklendi: `panel_davetine_yanit_ver` içinde `sapka_etiketi` NOT NULL hatası giderildi, `private_card_action` tüm mobil aksiyon adlarını (`complete`, `confirm`, `approve`, `dispute`, `reject`, `reopen`) destekleyecek şekilde güncellendi ve `kart_aksiyon_isle` ENUM-güvenli durum yazımıyla onarıldı.
- `YeniKartModali.tsx` içinde `Alt Tür` seçimi 4 ana çatının hemen altına tek satır yatay kaydırmalı çip şeridine taşındı; 6 oluşturma senaryosundaki sessiz `return` açık `formHatasi` ile değiştirildi; `helpers.ts` içinde ham PostgreSQL hatalarını Türkçe mesajlara çeviren hata çevirici güçlendirildi.
- `IzoleKartDetayModali.tsx` ve `KartDetayModali.tsx` içinde ek madde not girişi açıkken üst satırdaki `Not` butonu gizlendi, `Kaydet` yanına kapat ikonu eklendi ve kaydırma sırasında başlık kırpılması giderildi; izole kart aksiyon/onay butonları SQL akışıyla birebir hizalandı.
- `ToastBildirim.tsx` içinde iOS toast konumu `top: 56` olarak ayarlandı; `bildirimServisi.ts` ve `App.tsx` (Tek Kimlik Hesabım) içine canlı **Bildirim Durumu** teşhisi ve **Yenile** kontrolü eklendi (`mobil/google-services.json` diskte bulunmadığı doğrulandı).

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti.
- `AltMenuDock.tsx` 3D Split-Aura Orb açık/koyu tema uyumu, `cikisYap()` state sıfırlaması, ölü buton/prop yokluğu ve `.env` gizliliği doğrulandı.

## Değişen Dosyalar
- `supabase/23_paket7_izole_aksiyon_ve_davet_onarim.sql` (yeni)
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/ToastBildirim.tsx`
- `mobil/src/services/bildirimServisi.ts`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
