# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-06 (Paket 11A — Faz A)
- **SQL & Kendime Kaydet Onarımı:** `supabase/27_paket11_kart_enum_ve_yetki_onarim.sql` ile `evrensel_kart_olustur` içindeki `arketip` ve `kapanis` sütunları `jsonb_populate_record` ile ENUM-güvenli hale getirildi; `YeniKartModali.tsx` içinde bireysel modda sahip olunan kişisel panel otomatik garanti edildi, hata mesajları `kullaniciDostuHataMesaji` filtresinden geçirildi ve `"İzole Gönder"` etiketi `"Özel Gönder"` olarak güncellendi.
- **Yaşayan Renk Sistemi & Tema Seçici:** `theme.ts` içine 4 mod/tema paleti (`Porselen & Şampanya`, `Obsidyen & Gül Altını`, `Buz Porselen & Safir`, `Derin Safir Obsidyen`), `ortamIsik1/2/3` tonları ve `TemaTercihi` (`sistem` | `acik` | `koyu`) eklendi; `App.tsx` Tek Kimlik Hesabım modalına AsyncStorage (`aksiyon_tema_tercihi`) kalıcılıklı 3'lü tema segmenti yerleştirildi.
- **Yaşayan Atmosfer & TepkiliKart:** Saf `Animated` (`useNativeDriver: true`) tabanlı `YasayanAtmosferArkaPlan.tsx` tüm ana ekranların arkasına eklendi; yaylı dokunsal `TepkiliKart.tsx` bileşeni `KartlarSekmesi`, `KisiselOzetSekmesi`, `KurumsalOzetSekmesi` ve `PersonalConnectionsPanel` kartlarına bağlandı.
- **Premium Orta Küre & Üst Toast:** `AltMenuDock.tsx` orta küresi keskin cam halkalı, mod renkli, yüksek kontrastlı ikonlu ve köşe rozetli mücevher küre olarak yenilendi; `ToastBildirim.tsx` alt dock çakışmasını bitirecek şekilde üst durum çubuğu altına yaylı animasyonlu cam kapsül olarak taşındı.

## Doğrulama
- `mobil/` klasöründe `npx tsc --noEmit`: **0 hata** (başarıyla geçti).
- Öz-denetim: Ölü kod/buton taraması, state sızıntısı kontrolü, 4 mod/tema kontrast kontrolü ve SQL ↔ TypeScript şema/rol eşleşme kontrolü tamamlandı.

## Değişen Dosyalar
- `supabase/27_paket11_kart_enum_ve_yetki_onarim.sql` (yeni)
- `mobil/src/components/YasayanAtmosferArkaPlan.tsx` (yeni)
- `mobil/src/components/TepkiliKart.tsx` (yeni)
- `mobil/src/theme.ts`
- `mobil/src/styles.ts`
- `mobil/src/utils/helpers.ts`
- `mobil/src/components/YeniKartModali.tsx`
- `mobil/src/components/AltMenuDock.tsx`
- `mobil/src/components/ToastBildirim.tsx`
- `mobil/src/components/KartlarSekmesi.tsx`
- `mobil/src/components/KisiselOzetSekmesi.tsx`
- `mobil/src/components/KurumsalOzetSekmesi.tsx`
- `mobil/src/components/PersonalConnectionsPanel.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
