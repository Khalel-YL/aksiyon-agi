# Son Değişiklik Kaydı (Paket 3)

## Tarih ve Özet
- **Tarih:** 2026-12-06
- **Bireysel Çember & Özel Gruplar (`20_paket3...sql`, `AltMenuDock.tsx`, `PersonalConnectionsPanel.tsx`, `App.tsx`):** Bireysel modda 4. sekme doğrudan `Çemberim` ekranına dönüştürüldü (üst bardaki kalkan kısayolu kaldırıldı); bağlantılar 3 kademede (`Çekirdek Aile`, `Geniş Aile`, `Arkadaş & Çevre`) gruplandı ve `Özel Gruplarım` oluşturma/silme akışı eklendi.
- **Akıllı Kart Oluşturma & İzole Kart Genişlemesi (`YeniKartModali.tsx`, `IzoleKartDetayModali.tsx`, `personalPrivacyService.ts`):** Bireysel `Kime?` alanı 3 seçeneğe (`Kendime`, `Kişi`, `Grup`) indirildi, `Alt Tür` 2×2 ızgarası `Detay Ekle` dışına çıkarıldı, `cogunluk_onayi` çoklu katılımcı desteği ve izole kartlara `ikili_mutabakat` / itiraz + KVKK görsel ekleri (`private_card_attachments`) eklendi.
- **Satır İçi Not Gönderimi & Tıklanabilir Geçmiş (`KartDetayModali.tsx`, `IzoleKartDetayModali.tsx`, `GecmisSekmesi.tsx`, `App.tsx`):** Ayrı `Notu Kaydet` butonları `TextInput` satırı içindeki `send` ikonuyla değiştirildi; geçmiş kayıtları tıklanabilir hale getirilip kapanış tarihine göre sıralandı.
- **Kurumsal Panel, Üye & Köprü Yönetimi (`YeniPanelModali.tsx`, `PanelAyarlariModali.tsx`, `PanelUyeleriModali.tsx`, `PanellerSekmesi.tsx`, `KartDetayModali.tsx`):** Kurumsal panel oluşturmada tüm arketipler ve finans katmanı varsayılan açıldı, `Özel Bilgi` seçeneği eklendi; `PanelAyarlariModali`, üye rol güncelleme / çıkarma ve onaylı bağlı panele kart aktarma (`kopru_karti_aktar`) işlevleri bağlandı.

## Doğrulama
- `cd mobil; npx tsc --noEmit`: **0 hata** ile geçti.
- Öz-denetim: Ölü buton/prop yok, `cikisYap()` içinde yeni state'ler (`ayarlarModaliPaneli`, `personalGroups`, `seciliKartKopruPanelleri`) sıfırlandı, açık/koyu tema tokenları ve SQL ↔ TS şema/RPC/`yedek_sahip` eşleşmeleri doğrulandı.

## Değişen Dosyalar
- `supabase/20_paket3_cember_gruplar_kopru_ve_panel_yonetimi.sql` (yeni)
- `mobil/src/components/PanelAyarlariModali.tsx` (yeni)
- `mobil/App.tsx`
- `mobil/src/types.ts`
- `mobil/src/services/personalPrivacyService.ts`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/GecmisSekmesi.tsx`
- `mobil/src/components/PanelUyeleriModali.tsx`
- `mobil/src/components/PanellerSekmesi.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
