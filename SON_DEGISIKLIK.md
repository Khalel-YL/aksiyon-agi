# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 — Paket 4 Görsel Netlik, Sadeleştirme, iOS Safe Area, Onboarding ve Ölü Kod Temizliği
- **Orb Görsel Kontrastı:** `AltMenuDock.tsx` içinde mevcut nefes ve yay animasyonları korunarak Bireysel/Kurumsal yarımküre renkleri, `0.24–0.56` dış aura opaklığı, `1.5px` aktif iç cam halkası ve koyu ceket + beyaz V-yaka + safir kravat SVG kontrastı güçlendirildi.
- **Açık Mod & Bağlamsal Etiketler:** `styles.ts`, `YeniKartModali.tsx`, `YeniPanelModali.tsx` ve `PanelAyarlariModali.tsx` üzerinde açık mod 4 çatı/alt-tür kontrastı iyileştirildi; standart kartlarda `Görsel Ekle` / `Görseller`, mali kartlarda `Görsel / Dekont Ekle` / `Görsel & Dekontlar` ayrımı uygulandı.
- **Bireysel Özet, iOS Safe Area & Onboarding:** `KisiselOzetSekmesi.tsx` sadeleştirilip 4'lü özet (`Aktif Kartlar`, `Tamamlanan`, `Bana Özel`, `Bağlantılarım`) kuruldu; `App.tsx` + `styles.ts` iOS `SafeAreaView` ile güncellendi ve 3 adımlı `OnboardingModali.tsx` eklendi.
- **Ölü Kod Temizliği:** Kullanılmayan 5 çekirdek/eski izole kart dosyası (`CreateIsolatedCardModal.tsx`, `CoreModuleScreen.tsx`, `coreModuleService.ts`, `coreStateMachine.ts`, `coreTypes.ts`) ve `App.tsx` içindeki ilgili ölü state/render kayıtları silindi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` -> **0 hata**
- `git status` -> `.env` ve `mobil/.env` izlenmiyor.

## Değişen Dosyalar
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/styles.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/YeniPanelModali.tsx`
- `mobil/src/components/PanelAyarlariModali.tsx`
- `mobil/src/components/KartDetayModali.tsx`
- `mobil/src/components/IzoleKartDetayModali.tsx`
- `mobil/src/components/KvkkGorselModali.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/OnboardingModali.tsx` (yeni)
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
- Silinenler: `CreateIsolatedCardModal.tsx`, `CoreModuleScreen.tsx`, `coreModuleService.ts`, `coreStateMachine.ts`, `coreTypes.ts`
