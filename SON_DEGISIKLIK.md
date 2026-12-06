# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 — Paket 10: Premium Obsidyen Tema, 4 Katmanlı Çemberim, Akıllı Akış Motoru ve Canlı Test Onarımları.
- **Obsidyen & Mikro-Renk Tasarım Dili (`theme.ts`, `styles.ts`, `AltMenuDock.tsx`):** Koyu tema Derin Obsidyen (`#090A0F`), Grafit (`#13151E`/`#1A1D29`), cam kenarlıklar, Bireysel Mercan/Gül Altını (`#F46A84`), Kurumsal Safir İndigo (`#5B7CFA`) ve `Tema.arketipRenkleri` mikro-renkleri uygulandı; ortadaki mod küresi ve rozet konumları yenilendi.
- **Model A Akıllı Tür Seçici & Akıllı Akış Motoru (`AkilliTurSecici.tsx`, `akisKurallariMotoru.ts`, `YeniKartModali.tsx`):** Açılışta nötr ana kartlar ve mikro-renkli ikonlar, alt tür seçilince tamamen katlanan yol çubuğu eklendi; `uygunAkisKurallariniGetir` saf TS motoru ve zaman odaklı türler için ana formda `PremiumTarihSaatSecici` bağlandı.
- **4 Katmanlı Çemberim (`PersonalConnectionsPanel.tsx`, `PersonalInviteModal.tsx`, `helpers.ts`, `supabase/26_paket10_cember_katmanlari.sql`):** Çekirdek Aile, Geniş Aile, Arkadaşlar ve Özel Gruplarım katmanları kuruldu; `YeniKartModali` kişi seçimi katmanlandı.
- **Üst Başlık Sadeleştirme & Canlı Test Onarımları (`App.tsx`, `KisiselOzetSekmesi.tsx`, `KurumsalOzetSekmesi.tsx`, `ToastBildirim.tsx`):** Üst sağ bar sadeleştirildi, Özet sekmelerine "İşlem Geçmişi" kartı eklendi, `ToastBildirim` dock üstüne (`pointerEvents="none"`) alındı, Hesabım modalı FCM/Sessiz Saatler düzenlendi ve metinler (`Bireysel Özet`, `Özel Paylaşım`) düzeltildi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit`: **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/theme.ts`, `mobil/src/styles.ts`, `mobil/src/types.ts`
- `mobil/src/utils/akisKurallariMotoru.ts` (yeni), `mobil/src/utils/helpers.ts`
- `mobil/src/components/AkilliTurSecici.tsx`, `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`, `mobil/src/components/PersonalInviteModal.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`, `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/ToastBildirim.tsx`, `mobil/src/components/AltMenuDock.tsx`, `mobil/App.tsx`
- `supabase/26_paket10_cember_katmanlari.sql` (yeni), `ortak/PROJE_DURUMU.md`, `SON_DEGISIKLIK.md`
