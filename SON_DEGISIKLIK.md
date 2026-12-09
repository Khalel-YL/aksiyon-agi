# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 16)
- **Oturum Kalıcılığı & Giriş:** `App.tsx`, `veriServisi.ts` ve `GirisEkrani.tsx` güncellendi; `oturumYukleniyor` açılış yükleme ekranı, `onAuthStateChange` dinleyicisi, geçici ağ hatalarında oturumu koruyan yeniden deneme ekranı, eksik profil tamamlama (`telefonNormalizeEt`) ve varsayılan `Giriş Yap | Hesap Oluştur` ayrımı eklendi.
- **Çemberim Çift Yönlü Görünürlük:** `App.tsx` Realtime/yenileme akışı `cemberRefreshKey` + `disBaglantilar`/`disGruplar` prop senkronuyla birleştirildi; `PersonalConnectionsPanel.tsx` içindeki bekleyen davetleri gizleyen boş ekran koşulu düzeltildi.
- **Geri Navigasyon & Çoklu İşletme Sadeleştirmesi:** `oncekiSekme` ile `İşlem Geçmişi` geri dönüşü ve `Kasa -> Operasyon` Android donanım geri tuşu akışı eklendi; `KurumsalOzetSekmesi.tsx` üst çipleri tek satırlık İşletme Seçici çekmecesine dönüştürülüp `Kasa`'da tek işletme / açık `Konsolide Kasa` ayrımı getirildi.
- **7. E2E Testi & Otomatik OTA Protokolü:** `aksiyon-testi.mjs` içine 7. Çemberim çift yönlü doğrulama adımı, `AGENTS.md` içine otomatik `eas update` protokolü ve `mobil/package.json` `yayinla` scriptine `--non-interactive` eklendi.

## Doğrulama
- `mobil/` içinde `npm run dogrula`:
  - `npx tsc --noEmit`: **0 hata**
  - `npm run test:tam`: **29 GEÇTİ | 1 UYARI | 0 KALDI**
  - `npm run test:aksiyon`: **7/7 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `AGENTS.md`
- `mobil/package.json`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/GirisEkrani.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/App.tsx`
- `mobil/testler/aksiyon-testi.mjs`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
