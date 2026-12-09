import React, { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';
import { panelYetkisiVarMi } from '../config/panelYetkiMatrisi';
import { bekleyenKopruSayilariniGetir } from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  EnrichedConnection,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelYasamDongusuSonuc,
} from '../types';
import { PanelAyarlariModali } from './PanelAyarlariModali';
import { PanelDavetModali } from './PanelDavetModali';
import { PanelIbanModali } from './PanelIbanModali';
import { PanelKopruleriModali } from './PanelKopruleriModali';
import { PanelSessizSaatModali } from './PanelSessizSaatModali';
import { PanelUyeleriModali } from './PanelUyeleriModali';
import { PanelYasamModali } from './PanelYasamModali';
import { TopluMisafirPaylasimModali } from './yerelRehber/TopluMisafirPaylasimModali';
import { YerelRehberModali } from './yerelRehber/YerelRehberModali';

interface PanelIslemleriModallariProps {
  kullanici: KullaniciKaydi | null;
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  panelEtiketleri: Record<string, string>;
  acceptedConnections: EnrichedConnection[];
  davetModaliPaneli: PanelGorunumu | null;
  setDavetModaliPaneli: (p: PanelGorunumu | null) => void;
  uyelerModaliPaneli: PanelGorunumu | null;
  setUyelerModaliPaneli: (p: PanelGorunumu | null) => void;
  ayarlarModaliPaneli: PanelGorunumu | null;
  setAyarlarModaliPaneli: (p: PanelGorunumu | null) => void;
  kopruModaliPaneli: PanelGorunumu | null;
  setKopruModaliPaneli: (p: PanelGorunumu | null) => void;
  ibanModaliPaneli: PanelGorunumu | null;
  setIbanModaliPaneli: (p: PanelGorunumu | null) => void;
  sessizModaliPaneli: PanelGorunumu | null;
  setSessizModaliPaneli: (p: PanelGorunumu | null) => void;
  panelYasamModalPaneli: PanelGorunumu | null;
  setPanelYasamModalPaneli: (p: PanelGorunumu | null) => void;
  yerelRehberModaliPaneli: PanelGorunumu | null;
  setYerelRehberModaliPaneli: (p: PanelGorunumu | null) => void;
  topluPaylasimBaglami: {
    panelId?: string | null;
    topluDagitimId?: string | null;
    portalAktif?: boolean;
  } | null;
  setTopluPaylasimBaglami: (
    b: {
      panelId?: string | null;
      topluDagitimId?: string | null;
      portalAktif?: boolean;
    } | null
  ) => void;
  panelYasamKontrolSonucu: PanelYasamDongusuSonuc | null;
  setPanelYasamKontrolSonucu: (s: PanelYasamDongusuSonuc | null) => void;
  panelYasamYukleniyor: boolean;
  onPanelYasamOnayla: () => void;
  onVerileriYukle: (k: KullaniciKaydi) => Promise<void>;
  onBilgiNotu: (mesaj: string) => void;
  onBekleyenKopruSayilariGuncelle: (sayilar: Record<string, number>) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
}

export function PanelIslemleriModallari({
  kullanici,
  paneller,
  kartlar,
  panelEtiketleri,
  acceptedConnections,
  davetModaliPaneli,
  setDavetModaliPaneli,
  uyelerModaliPaneli,
  setUyelerModaliPaneli,
  ayarlarModaliPaneli,
  setAyarlarModaliPaneli,
  kopruModaliPaneli,
  setKopruModaliPaneli,
  ibanModaliPaneli,
  setIbanModaliPaneli,
  sessizModaliPaneli,
  setSessizModaliPaneli,
  panelYasamModalPaneli,
  setPanelYasamModalPaneli,
  yerelRehberModaliPaneli,
  setYerelRehberModaliPaneli,
  topluPaylasimBaglami,
  setTopluPaylasimBaglami,
  panelYasamKontrolSonucu,
  setPanelYasamKontrolSonucu,
  panelYasamYukleniyor,
  onPanelYasamOnayla,
  onVerileriYukle,
  onBilgiNotu,
  onBekleyenKopruSayilariGuncelle,
  tema,
  styles,
  blurTargetRef,
}: PanelIslemleriModallariProps) {
  return (
    <>
      <PanelDavetModali
        panel={davetModaliPaneli}
        acceptedConnections={acceptedConnections}
        davetEdenAd={kullanici?.ad_soyad}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setDavetModaliPaneli(null)}
        onBilgiNotu={onBilgiNotu}
      />

      <PanelUyeleriModali
        panel={uyelerModaliPaneli}
        panelEtiketleri={panelEtiketleri}
        acceptedConnections={acceptedConnections}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setUyelerModaliPaneli(null)}
        onBilgiNotu={onBilgiNotu}
        onDegisti={async () => {
          if (kullanici) await onVerileriYukle(kullanici);
        }}
      />

      <PanelAyarlariModali
        panel={ayarlarModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setAyarlarModaliPaneli(null)}
        onSessizSaatAc={(panel) => {
          setAyarlarModaliPaneli(null);
          setSessizModaliPaneli(panel);
        }}
        onKaydedildi={async (bilgiMesaji) => {
          if (bilgiMesaji) onBilgiNotu(bilgiMesaji);
          if (kullanici) await onVerileriYukle(kullanici);
        }}
      />

      <PanelKopruleriModali
        panel={kopruModaliPaneli}
        tumPaneller={paneller}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setKopruModaliPaneli(null)}
        onBilgiNotu={(mesaj) => {
          onBilgiNotu(mesaj);
          const yoneticiIdleri = paneller
            .filter((p) => p.tip !== 'kisisel' && panelYetkisiVarMi(p, 'panel_ayar'))
            .map((p) => p.id);
          if (yoneticiIdleri.length > 0) {
            void bekleyenKopruSayilariniGetir(yoneticiIdleri).then(
              onBekleyenKopruSayilariGuncelle
            );
          }
        }}
      />

      <PanelIbanModali
        panel={ibanModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setIbanModaliPaneli(null)}
        onGuncellendi={async (mesaj) => {
          onBilgiNotu(mesaj);
          if (kullanici) await onVerileriYukle(kullanici);
        }}
      />

      <PanelSessizSaatModali
        panel={sessizModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setSessizModaliPaneli(null)}
        onGuncellendi={async (mesaj) => {
          onBilgiNotu(mesaj);
          if (kullanici) await onVerileriYukle(kullanici);
        }}
      />

      <PanelYasamModali
        panel={panelYasamModalPaneli}
        kontrolSonucu={panelYasamKontrolSonucu}
        yukleniyor={panelYasamYukleniyor}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => {
          setPanelYasamModalPaneli(null);
          setPanelYasamKontrolSonucu(null);
        }}
        onOnayla={onPanelYasamOnayla}
      />

      <YerelRehberModali
        panel={yerelRehberModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onBilgiNotu={onBilgiNotu}
        onKapat={() => setYerelRehberModaliPaneli(null)}
      />

      <TopluMisafirPaylasimModali
        acikMi={Boolean(topluPaylasimBaglami)}
        panelId={topluPaylasimBaglami?.panelId ?? null}
        topluDagitimId={topluPaylasimBaglami?.topluDagitimId ?? null}
        portalKodu={
          paneller.find((p) => p.id === topluPaylasimBaglami?.panelId)
            ?.portal_kodu ?? null
        }
        portalAktif={Boolean(topluPaylasimBaglami?.portalAktif)}
        kartlar={kartlar}
        kullanici={kullanici}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onBilgiNotu={onBilgiNotu}
        onKapat={() => setTopluPaylasimBaglami(null)}
      />
    </>
  );
}
