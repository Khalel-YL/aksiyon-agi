# Son Değişiklik (Paket 8)

## Tarih ve Özet
- **Tarih:** 2026-12-06
- **Çöp Dosya Temizliği & Ayarlar:** `tum_sql_dosyalari.txt`, `mobil/tum_sql_dosyalari.txt`, `mobil/kod_ciktisi/` ve `mobil/skills-lock.json` diskten ve git takibinden kaldırıldı; `.gitignore` güncellendi, `mobil/.easignore` doğrulandı, `mobil/app.json` içindeki `expo-notifications` ikonu `./assets/android-icon-monochrome.png` olarak güncellendi.
- **Supabase Tam Onarımı (`supabase/24_paket8_tam_onarim_ve_guvenlik.sql`):** `evrensel_kart_olustur` ve `kart_aksiyon_isle` eski overload'ları temizlenerek `p_istemci_islem_id` destekli kanonik sürümler oluşturuldu; `panel_uye_rol_guncelle`, `kopru_karti_aktar`, `sureli_davet_ile_katil` ve 05–07 yönetici RPC'leri ENUM-güvenli ve `yedek_sahip` uyumlu hale getirildi; Yıldız Panel RLS mahremiyeti sertleştirildi; `hedef_push_tokenlarini_getir` ve `izole_kart_push_tokenlarini_getir` push RPC'leri onarıldı.
- **Android Push Canlı Teşhis & Test:** `bildirimServisi.ts` içine `tokenOzet`, `sonGonderimDurumu`, `acilMi` desteği ve `kendiCihazimaTestPushGonder()` eklendi; `App.tsx` Hesabım ekranına canlı teşhis detayları ve **Test Gönder** butonu eklendi.
- **Mobil Hata Temizliği & Ölü Kod Kaldırma:** `PanelUyeleriModali`, `YeniKartModali`, `IzoleKartDetayModali`, `PrivacyControlModal`, `KartlarSekmesi`, `PanellerSekmesi`, `PanelSessizSaatModali`, `PanelIbanModali`, `YeniPanelModali`, `ToastBildirim`, `KartDetayModali`, `veriServisi.ts`, `types.ts` ve `App.tsx` üzerinde iOS Modal Kalkanı, rol eşitleme, state sıfırlama, özel alan/tutar gösterimi ve ölü kod temizliği tamamlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata** ile geçti.
- `git ls-files` kontrolünde `.env`, `mobil/.env` ve `*firebase-adminsdk*` dosyalarının repoda olmadığı doğrulandı.

## Değişen Dosyalar
- `.gitignore`
- `mobil/app.json`
- `supabase/24_paket8_tam_onarim_ve_guvenlik.sql`
- `mobil/src/services/bildirimServisi.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/types.ts`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/PrivacyControlModal.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/PanelSessizSaatModali.tsx`
- `mobil/src/components/PanelIbanModali.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/ToastBildirim.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
