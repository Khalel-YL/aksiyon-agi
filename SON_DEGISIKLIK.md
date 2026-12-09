# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-09 (Paket 15)
- `mobil/package.json` içine `dogrula` ve `yayinla` scriptleri, `AGENTS.md` içine ise veritabanı/servis dokunuşlarında `npm run dogrula` zorunluluğu eklendi.
- `mobil/testler/aksiyon-testi.mjs` dosyasına 6. E2E adımı olarak vadeli alacak oluşturma, bekleyende doğrulama, `finans_hareketi_tahsil_et` ile kasaya işleme ve sıfır artık kayıtla temizleme senaryosu eklendi.
- `App.tsx` ve `KartlarSekmesi.tsx` güncellenerek `KurumsalOzetSekmesi`'ne kullanıcı, hareketler, kullanıcı adları ve Akış yönlendirme prop'ları bağlandı; `teyit` hızlı süzgecinde hem `teyit_bekliyor` hem `ihtilafli` açık kartların gösterilmesi sağlandı.
- `KurumsalOzetSekmesi.tsx` içine finans açık panellerde `Operasyon | Kasa` segmenti, 2×2 tıklanabilir Operasyon kartları, `Kimde Ne Bekliyor?` kişi grubu çekmecesi, `Son Aksiyonlar`, tek satırlık Kasa Özet köprüsü ve Kasa Hero'sunda yüksek kontrastlı tam genişlikli `Gelir / Gider Kaydet` ana aksiyon butonu eklendi.

## Doğrulama
- `mobil/` içinde `npm run dogrula`:
  - `npx tsc --noEmit`: **0 hata**
  - `npm run test:tam`: **29 GEÇTİ | 1 UYARI | 0 KALDI**
  - `npm run test:aksiyon`: **6 GEÇTİ | 0 KALDI** (tüm canlı E2E test kayıtları sıfır artık ile temizlendi)

## Değişen Dosyalar
- `AGENTS.md`
- `mobil/package.json`
- `mobil/testler/aksiyon-testi.mjs`
- `mobil/App.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
