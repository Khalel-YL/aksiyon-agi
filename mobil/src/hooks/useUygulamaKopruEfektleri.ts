import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import { AppState } from 'react-native';
import { davetUrlSiniflandir } from '../utils/helpers';
import {
  androidKanallariniHazirla,
  bildirimdenHedefAl,
  bildirimIsleyiciyiKur,
  BildirimTeshisDurumu,
  bildirimTeshisDurumuGetir,
  kullaniciPushTokeniniKaydet,
} from '../services/bildirimServisi';
import {
  bekleyenKuyrukSayisiGetir,
  kuyruguBosalt,
  kuyrukDinleyicisiEkle,
} from '../services/offlineKuyrukServisi';
import {
  GorunumModu,
  KartKaydi,
  KullaniciKaydi,
  PrivateCardWithMembers,
  SekmeAdi,
} from '../types';

interface UseUygulamaKopruEfektleriParams {
  kullanici: KullaniciKaydi | null;
  kartlar: KartKaydi[];
  izoleKartlar: PrivateCardWithMembers[];
  cevrimdisiMi: boolean;
  bekleyenKuyrukSayisi: number;
  bekleyenBildirimKartId: string | null;
  bekleyenBildirimIzoleKartId: string | null;
  aktifPushTokenRef: MutableRefObject<string | null>;
  verileriYukle: (k: KullaniciKaydi) => Promise<void>;
  setCevrimdisiMi: Dispatch<SetStateAction<boolean>>;
  setBekleyenKuyrukSayisi: Dispatch<SetStateAction<number>>;
  setDurumNotu: (mesaj: string) => void;
  setBildirimDurumu: Dispatch<SetStateAction<BildirimTeshisDurumu>>;
  setBekleyenBildirimKartId: Dispatch<SetStateAction<string | null>>;
  setBekleyenBildirimIzoleKartId: Dispatch<SetStateAction<string | null>>;
  setAktifSekme: Dispatch<SetStateAction<SekmeAdi>>;
  setGorunumModu: Dispatch<SetStateAction<GorunumModu>>;
  setDetayKartId: Dispatch<SetStateAction<string | null>>;
  setDetayIzoleKartId: Dispatch<SetStateAction<string | null>>;
  bekleyenDavetKodu: string | null;
  katilModalAcik: boolean;
  bekleyenKisiselDavetKodu: string | null;
  kisiselDavetModalAcik: boolean;
  kisiselQrTarayiciAcik: boolean;
  setBekleyenDavetKodu: Dispatch<SetStateAction<string | null>>;
  setKatilModalAcik: Dispatch<SetStateAction<boolean>>;
  setBekleyenKisiselDavetKodu: Dispatch<SetStateAction<string | null>>;
  setKisiselDavetSekme: Dispatch<SetStateAction<'olustur' | 'kullan'>>;
  setKisiselDavetModalAcik: Dispatch<SetStateAction<boolean>>;
}

export function useUygulamaKopruEfektleri({
  kullanici,
  kartlar,
  izoleKartlar,
  cevrimdisiMi,
  bekleyenKuyrukSayisi,
  bekleyenBildirimKartId,
  bekleyenBildirimIzoleKartId,
  aktifPushTokenRef,
  verileriYukle,
  setCevrimdisiMi,
  setBekleyenKuyrukSayisi,
  setDurumNotu,
  setBildirimDurumu,
  setBekleyenBildirimKartId,
  setBekleyenBildirimIzoleKartId,
  setAktifSekme,
  setGorunumModu,
  setDetayKartId,
  setDetayIzoleKartId,
  bekleyenDavetKodu,
  katilModalAcik,
  bekleyenKisiselDavetKodu,
  kisiselDavetModalAcik,
  kisiselQrTarayiciAcik,
  setBekleyenDavetKodu,
  setKatilModalAcik,
  setBekleyenKisiselDavetKodu,
  setKisiselDavetSekme,
  setKisiselDavetModalAcik,
}: UseUygulamaKopruEfektleriParams) {
  useEffect(() => {
    void bekleyenKuyrukSayisiGetir().then(setBekleyenKuyrukSayisi);
    const abonelikTemizle = kuyrukDinleyicisiEkle(setBekleyenKuyrukSayisi);

    const senkronizeEt = async () => {
      try {
        const sonuc = await kuyruguBosalt();
        setBekleyenKuyrukSayisi(sonuc.kalan);
        if (sonuc.kalan > 0) {
          setCevrimdisiMi(true);
        }
        if (sonuc.gonderilen > 0 && kullanici) {
          await verileriYukle(kullanici);
          setCevrimdisiMi(false);
          setDurumNotu('Senkronize edildi');
        } else if (sonuc.kalan === 0 && kullanici && cevrimdisiMi) {
          await verileriYukle(kullanici);
          setCevrimdisiMi(false);
          setDurumNotu('Senkronize edildi');
        }
      } catch (err) {
        console.warn('[App] Senkronizasyon denemesi hatası:', err);
        setCevrimdisiMi(true);
      }
    };

    void senkronizeEt();

    const appStateAbonelik = AppState.addEventListener('change', (durum) => {
      if (durum === 'active') {
        void senkronizeEt();
      }
    });

    const tekrarTimer =
      cevrimdisiMi || bekleyenKuyrukSayisi > 0
        ? setInterval(() => {
            void senkronizeEt();
          }, 8000)
        : null;

    return () => {
      abonelikTemizle();
      appStateAbonelik.remove();
      if (tekrarTimer) clearInterval(tekrarTimer);
    };
  }, [
    kullanici,
    verileriYukle,
    cevrimdisiMi,
    bekleyenKuyrukSayisi,
    setBekleyenKuyrukSayisi,
    setCevrimdisiMi,
    setDurumNotu,
  ]);

  useEffect(() => {
    bildirimIsleyiciyiKur();
    void androidKanallariniHazirla();

    Notifications.getLastNotificationResponseAsync()
      .then((yanit) => {
        const { kartId, izoleKartId } = bildirimdenHedefAl(yanit);
        if (kartId) {
          setBekleyenBildirimKartId(kartId);
        } else if (izoleKartId) {
          setBekleyenBildirimIzoleKartId(izoleKartId);
        }
      })
      .catch(() => {});

    const yanitAboneligi = Notifications.addNotificationResponseReceivedListener(
      (yanit) => {
        const { kartId, izoleKartId } = bildirimdenHedefAl(yanit);
        if (kartId) {
          setAktifSekme('gelenler');
          setBekleyenBildirimKartId(kartId);
        } else if (izoleKartId) {
          setGorunumModu('bireysel');
          setAktifSekme('gelenler');
          setBekleyenBildirimIzoleKartId(izoleKartId);
        }
      }
    );

    return () => {
      yanitAboneligi.remove();
    };
  }, [
    setAktifSekme,
    setGorunumModu,
    setBekleyenBildirimKartId,
    setBekleyenBildirimIzoleKartId,
  ]);

  useEffect(() => {
    if (!kullanici) return;
    let iptal = false;

    kullaniciPushTokeniniKaydet().then((token) => {
      if (!iptal) {
        if (token) {
          aktifPushTokenRef.current = token;
        }
        setBildirimDurumu(bildirimTeshisDurumuGetir());
      }
    });

    return () => {
      iptal = true;
    };
  }, [kullanici?.id, aktifPushTokenRef, setBildirimDurumu]);

  useEffect(() => {
    if (!kullanici || !bekleyenBildirimKartId) return;
    if (kartlar.some((k) => k.id === bekleyenBildirimKartId)) {
      setAktifSekme('gelenler');
      setDetayKartId(bekleyenBildirimKartId);
      setBekleyenBildirimKartId(null);
    }
  }, [
    kullanici,
    kartlar,
    bekleyenBildirimKartId,
    setAktifSekme,
    setDetayKartId,
    setBekleyenBildirimKartId,
  ]);

  useEffect(() => {
    if (!kullanici || !bekleyenBildirimIzoleKartId) return;
    if (izoleKartlar.some((k) => k.id === bekleyenBildirimIzoleKartId)) {
      setGorunumModu('bireysel');
      setAktifSekme('gelenler');
      setDetayIzoleKartId(bekleyenBildirimIzoleKartId);
      setBekleyenBildirimIzoleKartId(null);
    }
  }, [
    kullanici,
    izoleKartlar,
    bekleyenBildirimIzoleKartId,
    setGorunumModu,
    setAktifSekme,
    setDetayIzoleKartId,
    setBekleyenBildirimIzoleKartId,
  ]);

  useEffect(() => {
    const urlIsle = (url: string | null) => {
      const hedef = davetUrlSiniflandir(url);
      if (!hedef) return;
      if (hedef.tip === 'kisi') {
        setBekleyenKisiselDavetKodu(hedef.kod);
        if (kullanici) {
          setGorunumModu('bireysel');
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }
        return;
      }
      setBekleyenDavetKodu(hedef.kod);
      if (kullanici) setKatilModalAcik(true);
    };

    Linking.getInitialURL().then(urlIsle).catch(() => {});
    const abonelik = Linking.addEventListener('url', ({ url }) => {
      urlIsle(url);
    });
    return () => {
      abonelik.remove();
    };
  }, [
    kullanici,
    setBekleyenKisiselDavetKodu,
    setGorunumModu,
    setKisiselDavetSekme,
    setKisiselDavetModalAcik,
    setBekleyenDavetKodu,
    setKatilModalAcik,
  ]);

  useEffect(() => {
    if (kullanici && bekleyenDavetKodu && !katilModalAcik) {
      setKatilModalAcik(true);
    }
  }, [kullanici, bekleyenDavetKodu, katilModalAcik, setKatilModalAcik]);

  useEffect(() => {
    if (
      kullanici &&
      bekleyenKisiselDavetKodu &&
      !kisiselDavetModalAcik &&
      !kisiselQrTarayiciAcik
    ) {
      setGorunumModu('bireysel');
      setKisiselDavetSekme('kullan');
      setKisiselDavetModalAcik(true);
    }
  }, [
    kullanici,
    bekleyenKisiselDavetKodu,
    kisiselDavetModalAcik,
    kisiselQrTarayiciAcik,
    setGorunumModu,
    setKisiselDavetSekme,
    setKisiselDavetModalAcik,
  ]);
}
