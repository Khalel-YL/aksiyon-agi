# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-02
- `supabase/09_ekler_ve_kvkk_gizlilik.sql` ile `paneller` KVKK saklama sütunları, `kart_ekleri` tablosu, gizli `kart-ekleri` Storage bucket'ı, RLS politikaları ve 3 `SECURITY DEFINER` RPC (`kart_eki_kaydet`, `kart_eklerini_listele`, `kart_eki_sil`) oluşturuldu.
- `mobil/` içine Expo Go uyumlu `expo-image-picker`, `expo-image-manipulator`, `jpeg-js` ve `buffer` paketleri kuruldu; `mobil/app.json` kamera/galeri izin metinleriyle güncellendi.
- `mobil/src/utils/kvkkGorsel.ts` ve `mobil/src/components/KvkkGorselModali.tsx` ile cihaz içi EXIF/GPS temizliği, parmakla çizilebilir mozaik/siyah bant kalıcı piksel sansürleme, saklama süresi seçimi ve zorunlu KVKK onay editörü eklendi.
- `mobil/src/services/veriServisi.ts`, `YeniKartModali.tsx`, `KartDetayModali.tsx` ve `App.tsx` içine ek yükleme, 10 dakikalık imzalı URL listeleme, tam ekran önizleme ve kalıcı silme akışları entegre edildi.
- `ortak/PROJE_DURUMU.md` yeni tablo, RPC'ler ve KVKK ekler modülüyle güncellendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/09_ekler_ve_kvkk_gizlilik.sql`
- `mobil/package.json`
- `mobil/package-lock.json`
- `mobil/app.json`
- `mobil/src/types.ts`
- `mobil/src/utils/kvkkGorsel.ts`
- `mobil/src/components/KvkkGorselModali.tsx`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
