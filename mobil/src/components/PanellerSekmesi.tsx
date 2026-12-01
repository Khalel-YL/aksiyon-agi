import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { styles } from '../styles';
import {
  BAG_TIPI_ETIKETLERI,
  KartKaydi,
  PanelGorunumu,
  SAPKA_ETIKETLERI,
  SapkaFiltresi,
} from '../types';

interface PanellerSekmesiProps {
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  sapkaFiltresi: SapkaFiltresi;
  setSapkaFiltresi: (filtre: SapkaFiltresi) => void;
  onYeniPanelAc: () => void;
  onKodIleKatilAc: () => void;
  onPanelSec: (panelId: string) => void;
  onPanelKoduPaylas: (panel: PanelGorunumu) => void;
}

export function PanellerSekmesi({
  paneller,
  kartlar,
  sapkaFiltresi,
  setSapkaFiltresi,
  onYeniPanelAc,
  onKodIleKatilAc,
  onPanelSec,
  onPanelKoduPaylas,
}: PanellerSekmesiProps) {
  const filtrelenmisPaneller = useMemo(() => {
    if (sapkaFiltresi === 'hepsi') return paneller;
    return paneller.filter((p) => p.sapka_etiketi === sapkaFiltresi);
  }, [paneller, sapkaFiltresi]);

  const panelAcikKartSayisi = (panelId: string) =>
    kartlar.filter((k) => k.panel_id === panelId && k.durum !== 'tamamlandi')
      .length;

  return (
    <>
      <View style={styles.panelAksiyonSatir}>
        <TouchableOpacity
          style={[styles.panelAksiyonButon, { backgroundColor: '#2563EB' }]}
          onPress={onYeniPanelAc}
        >
          <Text style={styles.panelAksiyonYazi}>+ Yeni Panel</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.panelAksiyonButon, { backgroundColor: '#0F766E' }]}
          onPress={onKodIleKatilAc}
        >
          <Text style={styles.panelAksiyonYazi}>Kod ile Katıl</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.bolumBaslik}>Şapka Filtresi</Text>
      <View style={styles.filtreSatir}>
        {(
          [
            ['hepsi', 'Tümü'],
            ['ev_aile', 'Ev / Aile'],
            ['is_mesai', 'İş / Mesai'],
            ['gunluk_hayat', 'Günlük'],
          ] as const
        ).map(([deger, etiket]) => (
          <TouchableOpacity
            key={deger}
            style={[
              styles.filtreHap,
              sapkaFiltresi === deger && styles.aktifFiltreHap,
            ]}
            onPress={() => setSapkaFiltresi(deger)}
          >
            <Text style={styles.filtreYazi}>{etiket}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {filtrelenmisPaneller.map((panel) => (
        <TouchableOpacity
          key={panel.id}
          style={styles.kart}
          activeOpacity={0.85}
          onPress={() => onPanelSec(panel.id)}
        >
          <View style={styles.kartUst}>
            <Text style={styles.kalipRozet}>
              {SAPKA_ETIKETLERI[panel.sapka_etiketi] ?? panel.sapka_etiketi} •{' '}
              {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi}
            </Text>
            <Text style={styles.panelEtiket}>
              Açık kart: {panelAcikKartSayisi(panel.id)}
            </Text>
          </View>
          <Text style={styles.kartBaslik}>{panel.ad}</Text>
          <View style={styles.panelAltSatir}>
            <Text style={styles.kartOzet}>
              Kod: <Text style={styles.kodVurgu}>{panel.panel_kodu}</Text> • Rol:{' '}
              {panel.rol}
            </Text>
            <TouchableOpacity
              style={styles.paylasButon}
              onPress={(e) => {
                e.stopPropagation?.();
                onPanelKoduPaylas(panel);
              }}
            >
              <Text style={styles.paylasButonYazi}>Kodu Paylaş</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      ))}
    </>
  );
}
