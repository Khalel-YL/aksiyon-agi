# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 (Paket 9)
- `supabase/25_paket9_sistem_loglari.sql` ile `public.sistem_loglari` tablosu, yalnızca kendi kaydına INSERT/SELECT izinli RLS kuralları ve `sistem_log_kaydet` `SECURITY DEFINER` RPC'si eklendi.
- `mobil/src/services/logServisi.ts` oluşturularak cihaz içi 150 kayıtlık AsyncStorage halka tamponu ve `warn`/`error` kayıtlarının sessizce sunucuya iletilmesi sağlandı; `HataSiniri.tsx`, `veriServisi.ts`, `bildirimServisi.ts` ve `personalPrivacyService.ts` hata/yavaş (>2500 ms) RPC noktalarına entegre edildi. `App.tsx` Tek Kimlik Hesabım modalının en altına "Tanı Kayıtları" (sayı, Kopyala/Paylaş, Temizle) eklendi.
- `mobil/src/components/AkilliTurSecici.tsx` (2×2 ana tür ızgarası → tek satır başlık + 2×2 alt tür → tek satır yol çubuğu) ve `mobil/src/components/PremiumTarihSaatSecici.tsx` (minimalist aylık takvim + snap-to-interval Saat:Dakika tekerleği + süre gerektiren türlerde `Süre (dk)`) yazıldı ve `YeniKartModali.tsx` içine entegre edildi; gereksiz tarih kısayolları ve dolgu alanları temizlendi.
- `KartDetayModali.tsx` ve `IzoleKartDetayModali.tsx` 3 katmanlı sakin düzene geçirildi: iç sistem terimleri (`Tekil`, `Karşı Onaylı`, `İhtilaflı` vb.) insan diliyle sadeleştirildi, varsayılan serbest "Yanıt Notu" kutusu kaldırıldı (yalnızca `Sorun Bildir` gerekçesi veya eksik alt maddede açılır) ve panel/oluşturan/işlem geçmişi varsayılan kapalı `Kayıt ve İşlem Geçmişi (N)` çekmecesine alındı.

## Doğrulama
- `mobil` klasöründe `npx tsc --noEmit` çalıştırıldı ve **0 hata** ile geçti.
- Ölü kod/buton, çıkışta/modal kapanışında state sızıntısı, açık/koyu tema kontrastı ve SQL ↔ TypeScript şema/RPC eşleşmesi kontrol edildi.

## Değişen Dosyalar
- `supabase/25_paket9_sistem_loglari.sql` (yeni)
- `mobil/src/services/logServisi.ts` (yeni)
- `mobil/src/components/AkilliTurSecici.tsx` (yeni)
- `mobil/src/components/PremiumTarihSaatSecici.tsx` (yeni)
- `mobil/src/components/HataSiniri.tsx`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/services/bildirimServisi.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
