# Son Değişiklik Kaydı — Paket 12

## Tarih ve Özet
- **Tarih:** 2026-12-07
- **Veritabanı Bütünlüğü & İdempotency:** `supabase/29_paket12_tam_butunluk_ve_onarim.sql` ile `panel_uyelerini_getir` RPC'sine `auth_user_id` eklendi; `kartlar.istemci_islem_id` + kısmi benzersiz indeks ve `islem_idempotency_kayitlari` tablosu üzerinden `evrensel_kart_olustur` ile `kart_aksiyon_isle` gerçek idempotent hale getirildi; `cogunluk_onayi` eşik (`onay_esik_yuzde`) hesabı düzeltildi ve `finans_hareketleri` `supabase_realtime` yayınına eklendi.
- **Mobil Kritik Bug Onarımları:** Bireysel modda `akisKurallariMotoru.ts` yalnızca `tekil` ve `ikili_mutabakat` sunacak şekilde kısıtlandı; `YeniKartModali` Acil öncelik kontrastı (`#FFFFFF`) düzeltildi ve kullanılmayan `YeniKartGirdisi` kaldırıldı; `KartDetayModali` ve `IzoleKartDetayModali` içine kısa yanıt notu girişi + Kaydet butonu geri bağlandı; izole kartlara Acil rozeti/öncelik sıralaması eklendi; `PanelUyeleriModali` `auth_user_id` üzerinden üye eşleştirmesi ve `GecmisSekmesi` Türkçe karşı onay etiketleri güncellendi.
- **Kurumsal Özet & UX Sadeleştirme:** `KurumsalOzetSekmesi` Gelir/Gider ve kanal kırılımı filtreleri, Bekleyen/Vadesi Geçen tahsilat kartları sheet'i, tıklanabilir Panel Kırılımı, açılır/kapanır Nakit Akışı Öngörüsü, `ToastBildirim` entegrasyonu ve canlı `finans_hareketleri` Realtime yenilemesi eklendi.
- **Mimari & Ölü Kod Temizliği:** `HesapModali.tsx` `App.tsx`'ten ayrıştırıldı; ölü `kartIslemYap` ve `cemberModalAcik` temizlendi; üst bar alt başlık tekrarları dinamik sayaçlarla değiştirildi; `KisiselOzetSekmesi` kısayolları gerçek süzgeçlere bağlandı; `PersonalConnectionsPanel` boş durum görünümü sadeleştirildi.

## Doğrulama
- `mobil/` içinde `npx tsc --noEmit`: **0 hata** ile geçti.
- `mobil/` içinde `npm run test:tam`: **29 geçti, 1 uyarı (büyük dosya notu), 0 kaldı** ile geçti.
- `git status --short` ile `.env` ve `mobil/.env` dosyalarının izlenmediği doğrulandı.

## Değişen Dosyalar
- `supabase/29_paket12_tam_butunluk_ve_onarim.sql` (yeni)
- `mobil/src/components/HesapModali.tsx` (yeni)
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/utils/akisKurallariMotoru.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/GecmisSekmesi.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
