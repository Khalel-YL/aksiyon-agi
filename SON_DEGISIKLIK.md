# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **Sessiz Saatler ve Acil Öncelik SQL Şeması:** `supabase/07_sessiz_saatler_ve_acil_oncelik.sql` ile `kullanicilar`, `paneller` ve `kartlar` (`acil_mi`) tablolarına sessiz saat/öncelik sütunları ile `kullanici_sessiz_saat_guncelle` ve `panel_sessiz_saat_guncelle` `SECURITY DEFINER` RPC fonksiyonları eklendi (ayrıca `toplu_tahsilat_karti_olustur` `p_acil_mi` ile güncellendi).
- **Tip, Yardımcı ve Servis Katmanı:** `types.ts`, `helpers.ts` (`sessizSaatteMi`, `saatMetniFormatla`, `SESSIZ_SAAT_SABLONLARI`) ve `veriServisi.ts` yeni alanlar ve RPC çağrılarıyla güncellendi.
- **Kişisel ve Panel Sessiz Saat Arayüzleri:** `App.tsx` içindeki Hesap Modalı'na kişisel Sessiz Saatler bölümü; `PanellerSekmesi.tsx` ve yeni `PanelSessizSaatModali.tsx` ile yönetici panel sessiz saat ayarları ve saat rozeti eklendi.
- **Acil Durum Önceliği ve Akış Koruması:** `YeniKartModali.tsx` içine `Acil Durum (Sessiz Saati Del)` anahtarı; `KartlarSekmesi.tsx` içine Mercan `Acil` rozeti, acil kart önceliklendirmesi ve standart kartlar için `Sessiz Saat Aktif` cam bandı eklendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile tamamlandı.

## Değişen Dosyalar
- `supabase/07_sessiz_saatler_ve_acil_oncelik.sql`
- `mobil/src/types.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PanelSessizSaatModali.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
