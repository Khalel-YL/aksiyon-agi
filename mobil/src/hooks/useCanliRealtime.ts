import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import { panelYetkisiVarMi } from '../config/panelYetkiMatrisi';
import { supabase } from '../supabase';
import { KullaniciKaydi, PanelGorunumu } from '../types';

interface UseCanliRealtimeParams {
  kullanici: KullaniciKaydi | null;
  panellerRef: MutableRefObject<PanelGorunumu[]>;
  verileriYukle: (k: KullaniciKaydi) => Promise<void>;
  onKartlariYenile: () => Promise<void>;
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
  onKartlariYenile,
  bireyselVerileriYukle,
  onCemberYenile,
  onFinansYenile,
  setCevrimdisiMi,
  setDurumNotu,
}: UseCanliRealtimeParams) {
  useEffect(() => {
    if (!kullanici) return;

    let kartDebounceTimer: ReturnType<typeof setTimeout> | null = null;
    let panelDebounceTimer: ReturnType<typeof setTimeout> | null = null;
    let bireyselFinansDebounceTimer: ReturnType<typeof setTimeout> | null = null;

    let yeniKopruTalebiGeldi = false;
    let bekleyenBireyselYenile = false;
    let bekleyenCemberYenile = false;
    let bekleyenFinansYenile = false;

    const tetikleKartYenile = () => {
      if (kartDebounceTimer) clearTimeout(kartDebounceTimer);
      kartDebounceTimer = setTimeout(() => {
        void onKartlariYenile().catch((err) => {
          console.warn('[Realtime] Kart yenileme hatası:', err);
        });
      }, 600);
    };

    const tetiklePanelYenile = () => {
      if (panelDebounceTimer) clearTimeout(panelDebounceTimer);
      panelDebounceTimer = setTimeout(() => {
        const toastGoster = yeniKopruTalebiGeldi;
        yeniKopruTalebiGeldi = false;
        void verileriYukle(kullanici)
          .then(() => {
            if (toastGoster) {
              setDurumNotu('Yeni panel köprü talebi geldi');
            }
          })
          .catch((err) => {
            console.warn('[Realtime] Panel ve ağ yenileme hatası:', err);
          });
      }, 600);
    };

    const tetikleBireyselFinansYenile = (secenek: {
      bireysel?: boolean;
      cember?: boolean;
      finans?: boolean;
    }) => {
      if (secenek.bireysel) bekleyenBireyselYenile = true;
      if (secenek.cember) bekleyenCemberYenile = true;
      if (secenek.finans) bekleyenFinansYenile = true;

      if (bireyselFinansDebounceTimer) clearTimeout(bireyselFinansDebounceTimer);
      bireyselFinansDebounceTimer = setTimeout(() => {
        const bireysel = bekleyenBireyselYenile;
        const cember = bekleyenCemberYenile;
        const finans = bekleyenFinansYenile;
        bekleyenBireyselYenile = false;
        bekleyenCemberYenile = false;
        bekleyenFinansYenile = false;

        if (bireysel) {
          void bireyselVerileriYukle().catch((err) => {
            console.warn('[Realtime] Bireysel veri yenileme hatası:', err);
          });
        }
        if (cember) onCemberYenile();
        if (finans) onFinansYenile();
      }, 600);
    };

    const kanal = supabase
      .channel('aksiyon-agi-canli')
      // 1) Kart kanalı: yalnızca kartlar ve katılımcılar yenilenir
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kartlar' },
        () => {
          tetikleKartYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_katilimcilari' },
        () => {
          tetikleKartYenile();
        }
      )
      // 2) Panel & Ağ kanalı: tam panel/üye/köprü yenilemesi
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
          tetiklePanelYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_uyelikleri' },
        () => {
          tetiklePanelYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_davet_talepleri' },
        () => {
          tetiklePanelYenile();
        }
      )
      // 3) Finans ve Bireysel kanalları: hedefli yenileme
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_connections' },
        () => {
          tetikleBireyselFinansYenile({ bireysel: true, cember: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_cards' },
        () => {
          tetikleBireyselFinansYenile({ bireysel: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_notes' },
        () => {
          tetikleBireyselFinansYenile({ bireysel: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_groups' },
        () => {
          tetikleBireyselFinansYenile({ bireysel: true, cember: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_attachments' },
        () => {
          tetikleBireyselFinansYenile({ bireysel: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'finans_hareketleri' },
        () => {
          tetikleBireyselFinansYenile({ finans: true });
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
      if (kartDebounceTimer) clearTimeout(kartDebounceTimer);
      if (panelDebounceTimer) clearTimeout(panelDebounceTimer);
      if (bireyselFinansDebounceTimer) clearTimeout(bireyselFinansDebounceTimer);
      void supabase.removeChannel(kanal);
    };
  }, [
    kullanici,
    panellerRef,
    verileriYukle,
    onKartlariYenile,
    bireyselVerileriYukle,
    onCemberYenile,
    onFinansYenile,
    setCevrimdisiMi,
    setDurumNotu,
  ]);
}
