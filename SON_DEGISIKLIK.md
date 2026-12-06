# Son Değişiklik (Paket 11B)

## Tarih ve Özet
- **Tarih:** 2026-12-07
- `supabase/28_paket11b_acil_ve_finans_onarim.sql` ile `evrensel_kart_olustur` içindeki `bildirim_kademesi` ENUM uyuşmazlığı, `finans_hareketi_ekle` içindeki `v_kart` atanmamış kayıt hatası, `panel_uyelerini_getir` eksik `ozel_unvan`/`unvan_rengi` sütunları ve `create_isolated_card_v2` boş hedef desteği onarıldı; `kategori`, `muhatap`, `belge_yolu` alanları, `kurumsal_finans_detay_getir` ve `e2e_test_kaydi_temizle` eklendi.
- `mobil/testler/aksiyon-testi.mjs` ve `mobil/package.json` (`test:aksiyon`) ile canlı veritabanında normal/acil kart, manuel gelir/gider, izole kart gizliliği ve üye unvanı yazıp iz bırakmadan silen gerçek E2E aksiyon testi eklendi.
- `PremiumTarihSaatSecici.tsx`, `AkilliTurSecici.tsx`, `helpers.ts` ve `YeniKartModali.tsx` güncellendi: dev takvim ve `Onayla` kaldırılıp anlık 14 günlük yatay kapsül şeridi + `saatModu` (`yok` / `tek_saat` / `saat_araligi`), çift saat temizliği ve 54–56 px yatay 2×2 tür kapsülleri getirildi.
- `KurumsalOzetSekmesi.tsx`, `PanellerSekmesi.tsx`, `PanelAyarlariModali.tsx`, `PanelUyeleriModali.tsx`, `YasayanAtmosferArkaPlan.tsx`, `KartlarSekmesi.tsx`, `KisiselOzetSekmesi.tsx` ve `styles.ts` bileşen tasarım yükseltmesiyle yenilendi (`LinearGradient` Net Kasa Hero kartı, kategori/cari/fiş, 3+4 panel menüsü, 3×2 rozet rengi ve mikro-renkli akış/özet kartları).

## Doğrulama
- `mobil/` içinde `node --check testler/aksiyon-testi.mjs`: Hatasız.
- `mobil/` içinde `npx tsc --noEmit`: 0 hata.
- `mobil/` içinde `npm run test:tam`: 29 GEÇTİ, 1 UYARI (>75 KB dosya notu), 0 KALDI.
- `mobil/` içinde `npm run test:aksiyon` (ilk canlı SQL 28 öncesi): Adım 3 (Manuel Gelir & Gider) geçti; Adım 1/2/4/5 canlıda yakaladığı `kayit_hareketleri` FK kısıtı, `panel_uyelerini_getir` eksik unvan alanları ve `create_isolated_card_v2` boş hedef bulguları `28_paket11b_acil_ve_finans_onarim.sql` içine eklendi (Supabase'de tekrar uygulanması bekleniyor).

## Değişen Dosyalar
- `supabase/28_paket11b_acil_ve_finans_onarim.sql` (yeni)
- `mobil/testler/aksiyon-testi.mjs` (yeni)
- `mobil/package.json`
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/styles.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PremiumTarihSaatSecici.tsx`
- `mobil/src/components/AkilliTurSecici.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/PanelAyarlariModali.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/YasayanAtmosferArkaPlan.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
