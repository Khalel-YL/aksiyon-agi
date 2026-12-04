# Son Değişiklik Kaydı

## Tarih ve Özet
**Tarih:** 2026-12-04 (Paket 4C)
- **Yüzen Toast Bildirimleri:** `mobil/src/components/ToastBildirim.tsx` oluşturuldu ve `mobil/App.tsx` içindeki statik üst bildirim kutusu yerine ekran üstünde ortalanmış, yarı saydam koyu cam pill formunda, `Animated` ile yumuşak açılıp 2.2 saniyede (veya dokununca) kapanan toast eklendi.
- **Panel Kurulum & Boş Ekran Cilası:** `mobil/src/components/YeniPanelModali.tsx` içinde bireysel moda özel sade arketip açıklamaları eklendi; üye kimlik başlığı **Katılımcıdan İstenecek Ek Bilgi** olarak sadeleştirilip varsayılan `Yok (Sadece Profil Adı)` yapıldı; alt buton sabit ayırıcı ve `paddingBottom: 24` ile kesilmez hale getirildi. `KartlarSekmesi.tsx` içindeki kurumsal boş ekran metni **"Kurumsal Panelin Henüz Yok"** / **"Kurumsal Panel Kur"** olarak güncellendi.
- **Bireysel 3 Çember Sadeleştirmesi:** `mobil/src/components/CreateIsolatedCardModal.tsx` içinde paylaşım şablonu `Çekirdek Aile` (altında `Sadece Eş (İkimiz Arasında)` anahtarı), `Geniş Aile` ve `Arkadaş & Çevre` gruplarına indirgendi; `Kısa Not` alanına `mic-outline` dikte kısayolu ve `Tarih / Saat` alanına tek dokunuşlu hızlı tarih çipleri (`Tarih Yok`, `Bugün`, `Yarın`, `Hafta Sonu`, `Özel`) eklendi.
- **Özel Unvan, 6 Renkli Palet & Gerçek Ad Soyad:** `mobil/src/services/veriServisi.ts` içine `uyeUnvanGuncelle`, `panelKoprusuTalepEt` ve `kullaniciAdSoyadGuncelle` eklendi; `PanelUyeleriModali.tsx` üzerinden yöneticilere serbest metin özel unvan + 6 renkli rozet paleti (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`) desteği verildi; `helpers.ts` ve `App.tsx` içine en az 2 kelimelik harf tabanlı gerçek Ad Soyad doğrulaması eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` → **0 hata** ile geçti.
- `git status --short` → `.env` veya gizli dosya yok.

## Değişen Dosyalar
- `mobil/src/components/ToastBildirim.tsx` (yeni)
- `mobil/App.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/CreateIsolatedCardModal.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/types.ts`
- `mobil/src/utils/helpers.ts`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
