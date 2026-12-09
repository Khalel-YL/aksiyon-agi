# Son Değişiklik Kaydı (Paket 17)

## Tarih ve Özet
- **Tarih:** 2026-12-09
- **Paket 17 — Kart Mekanikleri + Büyük Modal Parçalama + Sıfır Uyarı Doğrulama:**
  - `supabase/32_paket17_kart_mekanikleri.sql` canlı veritabanına uygulandı: `gorsel_zorunlu`, `kapanis_modu` (`herkes_ayri` | `tek_kisi_yeterli`), `revize_turu`, `son_revize_notu` sütunları ve `teslim_et` / `kisi_onayla` / `revize_iste` aksiyonları eklendi; kapanan kartlarda ve onaylanmış katılımcı paylarında ek silme/düzenleme kilitlendi.
  - Çoklu kişi seçildiğinde `Herkes Ayrı Tamamlasın` / `Tek Kişinin Bitirmesi Yeterli` seçicisi eklendi; `KartlarSekmesi` ve `KartDetayKatilimcilar` katılımcı bazlı kapanışı (`X/Y Tamamlandı`), `Revize Bekliyor` ve `Görsel` rozetlerini gösterecek şekilde güncellendi.
  - Zorunlu görsel kanıt (`gorsel_zorunlu`) ve revize sonrası yeni görsel zorunluluğu eklendi; eksik görselde uyarı verilip fotoğraf bölümüne kaydırma bağlandı, kronolojik zaman çizelgesi oluşturuldu.
  - `KartDetayModali.tsx`, `YeniKartModali.tsx`, `KurumsalOzetSekmesi.tsx` ve `App.tsx` alt bileşenlere bölünerek tüm dosyalar `< 75 KB` altına indirildi; `mobil/package.json` `yayinla` scriptine `--environment preview` eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **30 GEÇTİ | 0 UYARI | 0 KALDI** (Dosya modülerlik kontrolü `<75 KB` dahil tüm kontroller yeşil)
- `npm run test:aksiyon`: **8 GEÇTİ | 0 KALDI** (8. adım: zorunlu görsel + revize + yeni görsel + 1/2 katılımcı onayı canlıda doğrulandı ve temizlendi)

## Değişen Dosyalar
- `supabase/32_paket17_kart_mekanikleri.sql` (yeni)
- `mobil/package.json`
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/PanelYasamModali.tsx` (yeni)
- `mobil/src/components/PanelIslemleriModallari.tsx` (yeni)
- `mobil/src/components/kartDetay/*` (yeni: `KartDetayKatilimcilar`, `KartDetayAksiyonCubugu`, `KartDetayZamanCizelgesi`, `KartDetayOdemeKutusu`)
- `mobil/src/components/yeniKart/*` (yeni: `YeniKartHedefSecici`, `YeniKartEkVeAltMaddeler`)
- `mobil/src/components/kurumsalOzet/*` (yeni: `KurumsalKasaModallari`, `IsletmeSecici`, `KurumsalSonAksiyonlarKarti`)
- `mobil/testler/aksiyon-testi.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
