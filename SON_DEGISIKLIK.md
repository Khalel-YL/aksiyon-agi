# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- `mobil/src/utils/helpers.ts` içinde `kisiselDavetLinkiUret`, `kisiselDavetKoduMu` (`KIS-`) yardımcıları eklendi; `davetKoduAyristir` hem `/davet/<KOD>` hem `/kisi-davet/<KOD>` yollarını ayıracak şekilde güncellendi.
- `mobil/src/components/PersonalInviteModal.tsx` oluşturuldu: tek kullanımlık kişisel davet (QR + link + kod) üretme, kopyalama, paylaşma, iptal etme, son davetleri listeleme ve kod önizleme / bağlantı talebi gönderme akışı eklendi.
- `mobil/src/components/PersonalConnectionsPanel.tsx` üstüne her zaman görünür **Davet Oluştur** ve **Kod ile Bağlan** aksiyon hapları eklendi.
- `mobil/App.tsx` içine kardeş modal düzeni (`PersonalInviteModal` + `QrTarayiciModali`), `kisi-davet` öncelikli deep link yakalama ve `cikisYap()` state sıfırlaması entegre edildi.

## Doğrulama
- `mobil/` dizininde `npx tsc --noEmit` çalıştırıldı ve **0 hata** ile geçti.

## Değişen Dosyalar
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/PersonalInviteModal.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
