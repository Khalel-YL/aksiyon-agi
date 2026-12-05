# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-05 (Paket 7F)
- `App.tsx` üst barına Akış için açılır/kapanır Arama ikonu ve bireysel mod için Çember & Gizlilik ikonu (bekleyen davet noktalı) taşındı; üst bar ayırıcı çizgisi, liste üst/alt boşlukları (`paddingBottom: 160`) ve yatay çip sağ boşluğu (`paddingRight: 28`) güncellendi.
- `KartlarSekmesi.tsx` içinde `İzole Kartlarım` ayrı bölümü kaldırılarak normal ve izole kartlar aynı sakin kart yüzeyinde, ince sol pembe şeritli (`#FF4D8D`) tek birleşik kronolojik akışta birleştirildi; kendi oluşturulan izole kartlarda paylaşım hedefi ve `izoleTarihBicimle` ile okunaklı Türkçe tarih gösterildi.
- `KurumsalOzetSekmesi.tsx` içinde `Gelir / Gider Kaydet` butonu dönem filtrelerinden ayrı tam genişlikli vurgu butonuna alındı, `Gerçekleşen:` / `Önümüzdeki Dönem:` etiketleri ayrıştırıldı ve `0 ₺` değerlerindeki gereksiz `+`/`-` işaretleri kaldırıldı.
- `YeniKartModali.tsx` bireysel alt madde placeholder'ı `"Örn: Süt, ekmek, meyve..."` olarak kısaltıldı ve `styles.ts` kart iç dolgusu sıkılaştırıldı.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti (komut çıkış kodu: 0).

## Değişen Dosalar
- `mobil/App.tsx`
- `mobil/src/styles.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
