import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { styles } from '../styles';
import {
  BAG_TIPI_ETIKETLERI,
  KartKaydi,
  PanelGorunumu,
  SAPKA_ETIKETLERI,
  SAPKA_SECENEKLERI,
  SapkaFiltresi,
} from '../types';
import { rolEtiketiBul, sapkaVeyaBirimEtiketiGoster } from '../utils/helpers';

interface PanellerSekmesiProps {
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  sapkaFiltresi: SapkaFiltresi;
  setSapkaFiltresi: (filtre: SapkaFiltresi) => void;
  onYeniPanelAc: () => void;
  onKodIleKatilAc: () => void;
  onPanelSec: (panelId: string) => void;
  onPanelUyeleriAc: (panel: PanelGorunumu) => void;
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
  onPanelUyeleriAc,
  onPanelKoduPaylas,
}: PanellerSekmesiProps) {
  const filtrelenmisPaneller = useMemo(() => {
    if (sapkaFiltresi === 'hepsi') return paneller;
    const seciliOnEk = SAPKA_SECENEKLERI.find(
      (s) => s.deger === sapkaFiltresi
    )?.onEk;
    return paneller.filter((p) => {
      if (p.sapka_etiketi === sapkaFiltresi) return true;
      if (
        seciliOnEk &&
        !SAPKA_ETIKETLERI[p.sapka_etiketi] &&
        p.panel_kodu.toUpperCase().startsWith(`${seciliOnEk}-`)
      ) {
        return true;
      }
      return false;
    });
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

      {filtrelenmisPaneller.map((panel) => {
        const yildizMi = panel.bag_tipi === 'yildiz_panel';
        const sapkaVeyaBirim = sapkaVeyaBirimEtiketiGoster(panel.sapka_etiketi);

        return (
          <TouchableOpacity
            key={panel.id}
            style={styles.kart}
            activeOpacity={0.85}
            onPress={() => onPanelSec(panel.id)}
          >
            <View style={styles.kartUst}>
              <View
                style={[
                  styles.bagTipiRozet,
                  yildizMi ? styles.yildizRozet : styles.ortakHavuzRozet,
                ]}
              >
                <Text
                  style={[
                    styles.bagTipiRozetYazi,
                    yildizMi
                      ? styles.yildizRozetYazi
                      : styles.ortakHavuzRozetYazi,
                  ]}
                >
                  {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi}
                </Text>
              </View>
              <Text style={styles.panelEtiket}>
                Açık kart: {panelAcikKartSayisi(panel.id)}
              </Text>
            </View>

            <Text style={styles.kartBaslik}>{panel.ad}</Text>

            <Text style={styles.kartOzet}>
              Kod: <Text style={styles.kodVurgu}>{panel.panel_kodu}</Text> • Rol:{' '}
              <Text style={styles.kodVurgu}>{rolEtiketiBul(panel.rol)}</Text>
              {sapkaVeyaBirim ? ` • ${sapkaVeyaBirim}` : ''}
            </Text>

            <View style={styles.panelAltSatir}>
              <Text style={styles.panelEtiket}>
                Kartları görmek için panele dokun
              </Text>
              <View style={styles.panelButonGrubu}>
                <TouchableOpacity
                  style={styles.uyelerButon}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    onPanelUyeleriAc(panel);
                  }}
                >
                  <Text style={styles.uyelerButonYazi}>Üyeler</Text>
                </TouchableOpacity>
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
            </View>
          </TouchableOpacity>
        );
      })}
    </>
  );
}
