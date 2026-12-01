# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 18:45 (+03:00)

- Panel oluşturma akışına (`YeniPanelModali` + `veriServisi`) varsayılan `yildiz_panel` ("Yıldız Panel (Üyeler birbirini görmez)") / `ortak_havuz` bağ tipi seçimi ve hızlı çip destekli `etiket_basligi` alanı eklendi.
- Davet kodu ile katılma modalına (`KodaGoreKatilModali`) "Kodu Kontrol Et" butonu, 6+ karakterde otomatik çalışan `panel_kod_onizle` önizleme kutusu ve panelin `etiket_basligi` değerine göre dinamik etiket girişi bağlandı.
- Panellerim sekmesine (`PanellerSekmesi`) bağ tipi rozetleri, rol + `sapka_etiketi` gösterimi ve kart filtrelemesini bozmayan **Üyeler** butonu eklendi; yeni `PanelUyeleriModali` ile üye listesi ve Yıldız Panel koruma şeridi devreye alındı.
- `gorulebilir_panel_etiketleri` RPC çağrısıyla `panel_id + kullanici_id` etiket haritası oluşturularak `YeniKartModali` hedef seçiminde `Ad Soyad • Etiket` ve `KartlarSekmesi` kartlarında `Ad Soyad (Etiket)` gösterimi sağlandı.
- `ortak/PROJE_DURUMU.md` dosyası yeni RPC'ler, modüller ve tamamlanan Yıldız Panel mahremiyeti ile güncellendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `ortak/PROJE_DURUMU.md`
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/styles.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/KodaGoreKatilModali.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx` (yeni)
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `SON_DEGISIKLIK.md`
