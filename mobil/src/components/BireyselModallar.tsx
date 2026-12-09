import React, { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  EnrichedConnection,
  KullaniciKaydi,
  PrivateCardWithMembers,
} from '../types';
import { IzoleKartDetayModali } from './IzoleKartDetayModali';
import { PersonalInviteModal } from './PersonalInviteModal';
import { PrivacyControlModal } from './PrivacyControlModal';
import { QrTarayiciModali } from './QrTarayiciModali';

interface BireyselModallarProps {
  kullanici: KullaniciKaydi | null;
  seciliDetayIzoleKart: PrivateCardWithMembers | null;
  onIzoleKartKapat: () => void;
  bireyselDavetAcik: boolean;
  bireyselDavetSekme: 'olustur' | 'kullan';
  bekleyenBireyselDavetKodu: string | null;
  onBireyselDavetKapat: () => void;
  onBireyselQrAc: () => void;
  bireyselQrAcik: boolean;
  onBireyselQrKapat: () => void;
  onBireyselQrOkundu: (kod: string) => void;
  seciliGizlilikBaglanti: EnrichedConnection | null;
  onGizlilikKapat: () => void;
  onBireyselVeriYenile: () => Promise<void> | void;
  onCemberYenile: () => void;
  onBilgiNotu: (mesaj: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

export function BireyselModallar({
  kullanici,
  seciliDetayIzoleKart,
  onIzoleKartKapat,
  bireyselDavetAcik,
  bireyselDavetSekme,
  bekleyenBireyselDavetKodu,
  onBireyselDavetKapat,
  onBireyselQrAc,
  bireyselQrAcik,
  onBireyselQrKapat,
  onBireyselQrOkundu,
  seciliGizlilikBaglanti,
  onGizlilikKapat,
  onBireyselVeriYenile,
  onCemberYenile,
  onBilgiNotu,
  tema,
  styles,
  blurTargetRef,
}: BireyselModallarProps) {
  return (
    <>
      <IzoleKartDetayModali
        kart={seciliDetayIzoleKart}
        aktifAuthUserId={kullanici?.auth_user_id ?? undefined}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={onIzoleKartKapat}
        onGuncellendi={async (bilgiMesaji) => {
          if (bilgiMesaji) onBilgiNotu(bilgiMesaji);
          await onBireyselVeriYenile();
        }}
      />

      <PersonalInviteModal
        visible={bireyselDavetAcik}
        initialTab={bireyselDavetSekme}
        initialCode={bekleyenBireyselDavetKodu}
        davetEdenAd={kullanici?.ad_soyad}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onClose={onBireyselDavetKapat}
        onOpenQrScanner={onBireyselQrAc}
        onChanged={(bilgiMesaji) => {
          if (bilgiMesaji) onBilgiNotu(bilgiMesaji);
          onCemberYenile();
          void onBireyselVeriYenile();
        }}
      />

      <QrTarayiciModali
        acikMi={bireyselQrAcik}
        tema={tema}
        onKapat={onBireyselQrKapat}
        onKodOkundu={onBireyselQrOkundu}
      />

      <PrivacyControlModal
        visible={Boolean(seciliGizlilikBaglanti)}
        connection={seciliGizlilikBaglanti}
        onClose={onGizlilikKapat}
        onSaved={() => {
          onCemberYenile();
          void onBireyselVeriYenile();
        }}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      />
    </>
  );
}
