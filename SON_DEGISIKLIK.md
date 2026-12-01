# Son Değişiklik Kaydı

## Tarih ve Özet

**Tarih:** 2026-12-01 18:18 (+03:00)

- Tek dosyalık `mobil/App.tsx` yapısı hiçbir iş mantığı, Supabase sorgusu, koyu tema stili veya Türkçe metin değiştirilmeden modüler parçalara ayrıldı (`mobil/App.tsx` 348 satırlık yalın bir koordinatöre indirildi).
- Ortak tipler (`types.ts`), koyu tema stilleri (`styles.ts`), saf yardımcılar (`utils/helpers.ts`) ve Supabase veri/RPC işlemleri (`services/veriServisi.ts`) kendi modüllerine taşındı.
- Giriş ekranı, üç ana sekme (`KartlarSekmesi`, `PanellerSekmesi`, `GecmisSekmesi`) ve üç modal (`YeniKartModali`, `YeniPanelModali`, `KodaGoreKatilModali`) `mobil/src/components/` altında ayrıştırıldı.
- Tek sayfalık proje hafızası `ortak/PROJE_DURUMU.md` (51 satır) oluşturuldu; aktif tablolar, RPC'ler, modül haritası ve sıradaki 3 faz belgelendi.
- `AGENTS.md` ve `mobil/AGENTS.md` dosyaları Türkçe iletişim, Expo Router yasağı, token dostu bağlam yükleme ve hafif `SON_DEGISIKLIK.md` akışıyla güncellendi.

## Doğrulama

- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı: **0 TypeScript hatası** (çıkış kodu `0`).
- `.env` ve `mobil/.env` dosyalarının izlenmediği ve sahnelenmediği `git status` ile doğrulandı.

## Değişen Dosyalar

- `ortak/PROJE_DURUMU.md` (yeni)
- `AGENTS.md`
- `mobil/AGENTS.md`
- `mobil/App.tsx`
- `mobil/src/types.ts` (yeni)
- `mobil/src/styles.ts` (yeni)
- `mobil/src/utils/helpers.ts` (yeni)
- `mobil/src/services/veriServisi.ts` (yeni)
- `mobil/src/components/GirisEkrani.tsx` (yeni)
- `mobil/src/components/KartlarSekmesi.tsx` (yeni)
- `mobil/src/components/PanellerSekmesi.tsx` (yeni)
- `mobil/src/components/GecmisSekmesi.tsx` (yeni)
- `mobil/src/components/YeniKartModali.tsx` (yeni)
- `mobil/src/components/YeniPanelModali.tsx` (yeni)
- `mobil/src/components/KodaGoreKatilModali.tsx` (yeni)
- `SON_DEGISIKLIK.md`
