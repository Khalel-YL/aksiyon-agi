# Son Değişiklik Kaydı

## Tarih ve Özet
**Tarih:** 2026-12-04 (Paket 5B)
- **Canlı Akış & Köprü Realtime Dinleyicisi:** `mobil/App.tsx` içine aktif oturum açıkken `supabase.channel('aksiyon-agi-canli')` üzerinden `panel_kopruleri`, `panel_uyelikleri` ve `kartlar` tablolarını dinleyen **600ms debounce**'lı Realtime dinleyicisi eklendi; yönetici panellerine gelen yeni köprü taleplerinde `ToastBildirim` ile bilgilendirme ve çıkış/unmount sırasında `supabase.removeChannel` temizliği sağlandı.
- **Bekleyen Köprü Talebi Rozeti:** `mobil/src/services/veriServisi.ts` içine tek sorguda çalışan `bekleyenKopruSayilariniGetir` eklendi; `PanellerSekmesi.tsx` içindeki **Bağlı Paneller** butonuna yalnızca talep sayısı `> 0` olduğunda görünen sade sayı rozeti eklendi.
- **Sıfır-Karmaşa Çevrimdışı / Senkronizasyon Pill'i:** `App.tsx` içindeki statik kuyruk bandı kaldırıldı; yalnızca bağlantı koptuğunda veya kuyrukta bekleyen işlem olduğunda üstte ince pill durum bandı gösterilip bağlantı dönünce otomatik kuyruk boşaltma ve `"Senkronize edildi"` toast bildirimi eklendi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` → **0 hata** ile geçti.
- `git status --short` ile `.env` dosyalarının eklenmediği doğrulandı.

## Değişen Dosyalar
- `mobil/src/services/veriServisi.ts`
- `mobil/src/components/PanellerSekmesi.tsx`
- `mobil/App.tsx`
- `ortak/PROJE_DURUMU.md`
- `SON_DEGISIKLIK.md`
