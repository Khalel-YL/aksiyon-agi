import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import { panelYetkisiVarMi } from '../config/panelYetkiMatrisi';
import { supabase } from '../supabase';
import { KullaniciKaydi, PanelGorunumu } from '../types';

interface UseCanliRealtimeParams {
  kullanici: KullaniciKaydi | null;
  panellerRef: MutableRefObject<PanelGorunumu[]>;
  verileriYukle: (k: KullaniciKaydi) => Promise<void>;
  bireyselVerileriYukle: () => Promise<void>;
  onCemberYenile: () => void;
  onFinansYenile: () => void;
  setCevrimdisiMi: Dispatch<SetStateAction<boolean>>;
  setDurumNotu: (mesaj: string) => void;
}

export function useCanliRealtime({
  kullanici,
  panellerRef,
  verileriYukle,
  bireyselVerileriYukle,
  onCemberYenile,
  onFinansYenile,
  setCevrimdisiMi,
  setDurumNotu,
}: UseCanliRealtimeParams) {
  useEffect(() => {
    if (!kullanici) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let yeniKopruTalebiGeldi = false;

    const tetikleYenile = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const toastGoster = yeniKopruTalebiGeldi;
        yeniKopruTalebiGeldi = false;
        void verileriYukle(kullanici)
          .then(() => {
            if (toastGoster) {
              setDurumNotu('Yeni panel köprü talebi geldi');
            }
          })
          .catch((err) => {
            console.warn('[Realtime] Veri yenileme hatası:', err);
          });
      }, 600);
    };

    const kanal = supabase
      .channel('aksiyon-agi-canli')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_kopruleri' },
        (payload: any) => {
          if (
            payload?.eventType === 'INSERT' &&
            payload?.new?.durum === 'beklemede'
          ) {
            const hedefId = String(payload.new.hedef_panel_id ?? '');
            const yoneticiHedefMi = panellerRef.current.some(
              (p) => p.id === hedefId && panelYetkisiVarMi(p, 'panel_ayar')
            );
            if (yoneticiHedefMi) {
              yeniKopruTalebiGeldi = true;
            }
          }
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_uyelikleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kartlar' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_katilim_notlari' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_ekleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_katilimcilari' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_alt_maddeleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_connections' },
        () => {
          void bireyselVerileriYukle();
          onCemberYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_davet_talepleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_cards' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_notes' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_groups' },
        () => {
          void bireyselVerileriYukle();
          onCemberYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_attachments' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'finans_hareketleri' },
        () => {
          onFinansYenile();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setCevrimdisiMi((onceki) => {
            if (onceki) {
              setDurumNotu('Senkronize edildi');
            }
            return false;
          });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setCevrimdisiMi(true);
        }
      });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(kanal);
    };
  }, [
    kullanici,
    panellerRef,
    verileriYukle,
    bireyselVerileriYukle,
    onCemberYenile,
    onFinansYenile,
    setCevrimdisiMi,
    setDurumNotu,
  ]);
}
