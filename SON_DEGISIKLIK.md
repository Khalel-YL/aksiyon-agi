# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- **Bireysel Mahremiyet ve İzole Kart** modülünün 3. ve son adımı tamamlandı; mevcut kurumsal/panel akışlarına dokunulmadı.
- `mobil/src/components/CreateIsolatedCardModal.tsx` oluşturuldu: `Sadece Eş` (onaylı eşe kilitli, üye seçimi kapalı), `Aile Planı` ve `Özel Çember` (kısıtlı/görünmez mod uyarı etiketli ve canlı izolasyon özetli çoklu seçim) şablonlarıyla `createIsolatedCard` RPC'sine bağlandı.
- `mobil/src/components/KartlarSekmesi.tsx` ve `mobil/App.tsx` içine yalnızca `gorunumModu === 'bireysel'` iken görünen `+ İzole Kart` ve `Çember & Gizlilik` (bekleyen davet rozetli) aksiyon hapları ile `İzole Kartlarım` listesi entegre edildi.
- `App.tsx` içinde `cikisYap` ve hesap değişimi akışında tüm bireysel mahremiyet state'leri (bağlantılar, izole kartlar, modallar) sıfırlandı.
- `ortak/PROJE_DURUMU.md` yeni bileşen ve özellik özetiyle güncellendi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` komutu çalıştırıldı ve **0 hata** ile geçti.
- `git status` ile `.env` ve `mobil/.env` dosyalarının sahnelenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/src/types.ts`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/src/components/CreateIsolatedCardModal.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
