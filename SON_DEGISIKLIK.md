# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- **Bireysel Mahremiyet ve İzole Kart** modülünün 2. Adımı kapsamında mevcut kurumsal/panel akışlarına ve navigasyona dokunulmadan `PrivacyControlModal.tsx` ve `PersonalConnectionsPanel.tsx` bileşenleri eklendi.
- `mobil/src/types.ts` içine `EnrichedConnection` ve `VisibilityMode` uyumluluk tip takma adları eklendi.
- `PrivacyControlModal.tsx` ile sayısal puan içermeyen 4 görünürlük modu (`Tam Güven`, `Saat Pencereli`, `Kısıtlı Mod`, `Görünmez`), `HH:mm` saat doğrulamalı hızlı şablonlar, bildirim sessize alma anahtarı ve güvence notu sağlandı.
- `PersonalConnectionsPanel.tsx` ile gelen davetler (Onayla/Reddet), bağlı kişilerim (gizlilik rozeti, `PrivacyControlModal`, onaylı bağlantıyı kaldırma) ve gönderilen davetler (iptal etme) bölümleri eklendi.
- `ortak/PROJE_DURUMU.md` yeni bileşenlerle güncellendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/src/types.ts`
- `mobil/src/components/PrivacyControlModal.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
