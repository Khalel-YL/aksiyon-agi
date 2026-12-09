# Son Değişiklik (Paket 20B)

## Tarih ve Özet
- **Kurumsal Hiyerarşi ve Kasa İzolasyonu:** Bağımsız işletmeleri birleştiren "Tüm İşletmeler (Konsolide)" kaldırıldı; yalnızca seçili üst panelin yöneticisi için onaylı `hiyerarsik` alt birimler varsa `Sadece Bu Panel | Bağlı Birimler Dahil (X)` geçişi ve `Birleşik Kasa (X Birim)` görünümü eklendi (`supabase/34_paket20b_hiyerarsi_kopru.sql`).
- **Gerçek Köprü Onay Akışı:** `panel_koprusu_talep_et` aynı kullanıcı iki panelde de yönetici olsa dahi talebi her zaman `beklemede` açacak ve bireysel panelleri reddedecek şekilde güncellendi; `PanelKopruleriModali` hedef listesi mevcut aktif/bekleyen köprüleri ve bireysel panelleri filtreler, net tip açıklamaları sunar.
- **Tıklanabilir HTTPS WhatsApp Davet Linki:** `supabase/functions/davet-yonlendir/index.ts` Edge Function (`--no-verify-jwt`) canlıya alındı; `helpers.ts` davet paylaşımları `https://fjzymjltrkmzrrhplnci.supabase.co/functions/v1/davet-yonlendir` üzerinden HTTP 302 ile `aksiyonagi://` uygulamasına yönlendirir.
- **Yumuşak Işıklı 3D Merkez Orb & Kontrast/Dil Birliği:** `MerkezOrb` dağınık noktacıklar ve yaka kartı olmadan 3D hacimli silüet ve çift tonlu ambient hale ile yenilendi; `HesapModali` Çıkış Yap butonu yüksek kontrastlı yapıldı ve tüm UI'daki son `"Kişisel"` kalıntıları `"Bireysel"` ile birleştirildi.
- **Kalıcı QA Kapıları & 10. E2E Adımı:** `tam-denetim.mjs` içine dil birliği ve HTTPS davet kapıları, `aksiyon-testi.mjs` içine 10. adım (köprü onay akışı + Edge Function 302) eklendi.

## Doğrulama
- `npx tsc --noEmit`: **0 hata**
- `npm run test:tam`: **34 GEÇTİ | 0 UYARI | 0 KALDI**
- `npm run test:aksiyon`: **10 GEÇTİ | 0 KALDI**

## Değişen Dosyalar
- `supabase/34_paket20b_hiyerarsi_kopru.sql`
- `supabase/functions/davet-yonlendir/index.ts`
- `mobil/src/utils/helpers.ts`, `mobil/App.tsx`
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`, `mobil/src/components/kurumsalOzet/IsletmeSecici.tsx`
- `mobil/src/components/PanelKopruleriModali.tsx`, `mobil/src/components/MerkezOrb.tsx`, `mobil/src/components/HesapModali.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`, `mobil/src/components/PersonalConnectionsPanel.tsx`, `mobil/src/components/PersonalInviteModal.tsx`, `mobil/src/components/YeniPanelModali.tsx`
- `mobil/testler/tam-denetim.mjs`, `mobil/testler/aksiyon-testi.mjs`, `ortak/PROJE_DURUMU.md`
