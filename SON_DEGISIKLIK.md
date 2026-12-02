# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `mobil/src/types.ts` içinde `VISIBILITY_META` açıklamaları iki katmanlı mahremiyet modeline (kart hedefi + bağlantı gizlilik vanası) göre güncellendi; `PRIVATE_CARD_TEMPLATE_META` ile Çekirdek Hane / Sadece Eş ve Geniş Aile & Çevre ayrımı netleştirildi.
- `mobil/src/components/CreateIsolatedCardModal.tsx` içinde `family_plan` şablonunda otomatik alıcı seçimi olmadığı ve eşe özel (`spouse_only`) kartların bağımsız açılabildiği bilgisi eklendi; gönderim öncesi alıcı özeti ve alıcı yoksa gönderim engeli/uyarısı eklendi.
- `mobil/src/components/PersonalConnectionsPanel.tsx` bağlantı kartındaki buton metni `"Gizlilik Ayarları"` olarak güncellendi.
- Koyu temada modal blur beyazlamasını gidermek için `mobil/App.tsx` ana `ScrollView` zemin rengi (`tema.zemin`) ve `mobil/src/components/BottomSheetKapsayici.tsx` içinde `tema.overlay` karartma katmanı eklendi.
- `supabase/11_kisisel_davetler_ve_isim_rpc.sql` ve `ortak/PROJE_DURUMU.md` dosyaları senkronize edildi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı ve **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/types.ts`
- `mobil/src/components/CreateIsolatedCardModal.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/src/components/BottomSheetKapsayici.tsx`
- `mobil/App.tsx`
- `supabase/11_kisisel_davetler_ve_isim_rpc.sql`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
