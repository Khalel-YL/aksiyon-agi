# Son Değişiklik Kaydı

## Tarih ve Özet
- **Tarih:** 2026-12-03
- Küçük/orta/büyük işletmeler ve site yönetimleri için `contexts`, `kvkk_consents`, `core_records` ve `audit_logs` tablolarını, değişmezlik/append-only trigger'larını ve `SECURITY DEFINER` RPC'lerini içeren çekirdek SQL şeması oluşturuldu.
- Kilitli kayıtların (`lock_status = 'locked'`) değiştirilemez/silinemez olmasını, yalnızca `parent_record_id` ile `revision` açılmasını, tahsilat durumunun (`pending`/`partial`/`paid`) iş kilidinden ayrı güncellenmesini ve `micro` ölçekte hiyerarşinin gizlenmesini sağlayan durum geçiş motoru yazıldı.
- Tek adımlı KVKK onayı, sesli taslak (`draft`/`pending_approval`) tek ekran onay akışı, 4 rakamlı özet (kilitli tutar, bekleyen tahsilat, tahsil edilen, tahmini kâr farkı) ve salt-okunur veri tüneli konsolidasyonu servis + sade arayüz iskeleti ile eklendi.
- `AltMenuDock` içindeki orta ana aksiyon/mod butonu sabit tutularak alt menü öğeleri `bireysel` ve `kurumsal` bağlamlara göre sadeleştirildi.

## Doğrulama
- `cd mobil; npx tsc --noEmit` komutu **0 hata** ile geçti.

## Değişen Dosyalar
- `supabase/12_cekirdek_modul_ve_hiyerarsi.sql` (yeni)
- `mobil/src/types/coreTypes.ts` (yeni)
- `mobil/src/utils/coreStateMachine.ts` (yeni)
- `mobil/src/services/coreModuleService.ts` (yeni)
- `mobil/src/components/CoreModuleScreen.tsx` (yeni)
- `mobil/src/types.ts` (güncellendi)
- `mobil/src/components/AltMenuDock.tsx` (güncellendi)
- `mobil/App.tsx` (güncellendi)
- `ortak/PROJE_DURUMU.md` (güncellendi)
- `SON_DEGISIKLIK.md` (güncellendi)
