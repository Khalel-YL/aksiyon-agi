# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `mobil/src/services/offlineKuyrukServisi.ts` oluşturularak saf TypeScript UUID v4 (`yeniIslemIdUret`), `AsyncStorage` tabanlı `idempotentRpcCalistir` ve `kuyruguBosalt` altyapısı eklendi.
- `mobil/src/types.ts` ve `mobil/src/services/veriServisi.ts` içine 4 Evrensel Arketip, 6 Kapanış Kuralı, dinamik şablonlar (`kart_sablonlari`), dış bağlantılar (`dis_baglantilar`), `aktif_baglamlarimi_getir`, `evrensel_kart_olustur`, `kart_aksiyon_isle`, `kart_kismi_ilerleme_ekle`, `toplu_kart_dagit` ve `zamanli_tetikleyicileri_isle` entegre edildi.
- `YeniPanelModali.tsx` içine 4 başlangıç paketi eklendi; `YeniKartModali.tsx` şablon seçimi, en fazla 3 dinamik alan (`alan_semasi`), `toplu_dagitim` ve `finans_katmani_aktif === false` gizleme kurallarına göre güncellendi.
- `KartDetayModali.tsx`, `KartlarSekmesi.tsx`, `AltMenuDock.tsx` ve `App.tsx` içine `mali_musavir_denetci` salt-okunur denetim modu, kısmi ilerleme çubuğu, katılımcı aksiyon butonları, `40001` versiyon çakışması tazelemesi ve çevrimdışı kuyruk durum çubuğu eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/services/offlineKuyrukServisi.ts` (yeni)
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/services/veriServisi.ts` (güncellendi)
- `mobil/src/components/YeniPanelModali.tsx` (güncellendi)
- `mobil/src/components/YeniKartModali.tsx` (güncellendi)
- `mobil/src/components/KartDetayModali.tsx` (güncellendi)
- `mobil/src/components/KartlarSekmesi.tsx` (güncellendi)
- `mobil/src/components/AltMenuDock.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `ortak/PROJE_DURUMU.md` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
