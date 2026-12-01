# Son Değişiklik Özeti

## Tarih ve Özet
- **Tarih:** 2026-12-01
- **Veritabanı (`supabase/05_tahsilat_iban_ve_toplu_dagitim.sql`):** `paneller` ve `kartlar` tablolarına IBAN, alıcı, banka, vade tarihi, ödeme açıklaması ve `toplu_dagitim_id` sütunları eklendi; `panel_tahsilat_bilgisi_guncelle`, `toplu_tahsilat_karti_olustur` ve `panel_tahsilat_ozeti_getir` `SECURITY DEFINER` RPC fonksiyonları yazıldı.
- **Servis ve Yardımcılar:** `expo-clipboard` kuruldu; `types.ts`, `helpers.ts` ve `veriServisi.ts` içine TR IBAN temizleme/4'lü formatlama/doğrulama, vade günü hesaplama ve yeni RPC bağlantıları eklendi.
- **Panel IBAN ve Tahsilat Özeti:** `PanellerSekmesi.tsx` ve yeni `PanelIbanModali.tsx` ile sahip/yöneticilere varsayılan IBAN tanımlama ve toplu tahsilat ilerleme özeti eklendi.
- **Tekli/Toplu Tahsilat ve Kopyalama:** `YeniKartModali.tsx` içine otomatik IBAN ön-dolumu, vade hızlı seçim çipleri ve çoklu üyeye toplu dağıtım eklendi; `KartlarSekmesi.tsx` ve `KartDetayModali.tsx` içine vade rozeti, monokrom Ödeme Bilgileri kutusu ve tek dokunuşla kopyalama eklendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu **0 hata** ile geçti.
- `git status` kontrolünde `.env` ve `mobil/.env` dosyalarının izlenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/05_tahsilat_iban_ve_toplu_dagitim.sql` (yeni)
- `mobil/package.json` & `mobil/package-lock.json` (`expo-clipboard` eklendi)
- `mobil/src/types.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PanelIbanModali.tsx` (yeni)
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
