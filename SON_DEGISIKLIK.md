# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-05 (Paket 7E)
- Bireysel ve Kurumsal modlar için alt-tür matrisi (`MOD_ALT_TUR_MATRISI`), türe özgü dinamik form alanları (`altTurDinamikFormAlanlari`), akıllı akış kuralı varsayılanı ve 2×2 koyu tema kontrast/çift sembol iyileştirmeleri `helpers.ts`, `YeniKartModali.tsx` ve `KartDetayModali.tsx` içine eklendi.
- `App.tsx` ve `YeniKartModali.tsx` içine kurumsal üye açık iş sayısı rozeti ve 5+ açık iş uyarısı (yumuşak iş yükü freni) eklendi; `KartlarSekmesi.tsx` içine arama kutusu, `Acil` / `Teyit Bekleyen` hızlı süzgeçleri ve segment/yön/arama uyumlu izole kart hizalaması getirildi.
- `KisiselOzetSekmesi.tsx` içine aktif izole kartlar ile tek satırlık `Açık Hesaplaşmalar` özeti eklendi; `KurumsalOzetSekmesi.tsx` içindeki `Nakit Akışı Öngörüsü` dönem haplarının koyu tema kontrastı düzeltildi.
- `App.tsx` içinde `Geçmiş` sekmesi için kronolojik olay birleştirmesi (`kayit_hareketleri` + mevcut `kartlar` / `private_cards`) ve `PanellerSekmesi.tsx` içinde çok satırlı okunaklı panel kartı düzeni uygulandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (komut çıkış kodu: 0).

## Değişen Dosyalar
- `mobil/App.tsx`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
