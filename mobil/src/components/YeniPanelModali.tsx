import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '../styles';
import { BagTipi, SAPKA_SECENEKLERI, SapkaKodu } from '../types';

export interface YeniPanelGirdisi {
  ad: string;
  sapka: SapkaKodu;
  bagTipi: BagTipi;
}

interface YeniPanelModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  yukleniyor: boolean;
  onKapat: () => void;
  onOlustur: (girdi: YeniPanelGirdisi) => Promise<void>;
}

export function YeniPanelModali({
  acikMi,
  kullaniciId,
  yukleniyor,
  onKapat,
  onOlustur,
}: YeniPanelModaliProps) {
  const [yeniPanelAdi, setYeniPanelAdi] = useState('');
  const [yeniPanelSapka, setYeniPanelSapka] = useState<SapkaKodu>('ev_aile');
  const [yeniPanelBagTipi, setYeniPanelBagTipi] = useState<BagTipi>('ortak_havuz');
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  useEffect(() => {
    setYeniPanelAdi('');
    setYeniPanelSapka('ev_aile');
    setYeniPanelBagTipi('ortak_havuz');
    setPanelFormHatasi('');
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setPanelFormHatasi('');
    }
  }, [acikMi]);

  const formuGonder = async () => {
    if (!kullaniciId) return;
    if (!yeniPanelAdi.trim()) {
      setPanelFormHatasi('Panel adı boş bırakılamaz.');
      return;
    }

    try {
      await onOlustur({
        ad: yeniPanelAdi.trim(),
        sapka: yeniPanelSapka,
        bagTipi: yeniPanelBagTipi,
      });
      setYeniPanelAdi('');
      setPanelFormHatasi('');
    } catch (e: any) {
      setPanelFormHatasi('Panel hatası: ' + (e?.message ?? String(e)));
    }
  };

  return (
    <Modal
      visible={acikMi}
      animationType="slide"
      transparent
      onRequestClose={onKapat}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalArkaPlan}
      >
        <View style={styles.modalKutu}>
          <View style={styles.modalUst}>
            <Text style={styles.modalBaslik}>Yeni Panel Oluştur</Text>
            <TouchableOpacity onPress={onKapat}>
              <Text style={styles.modalKapat}>Kapat</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.alanEtiketi}>1. Panel Adı</Text>
            <TextInput
              style={styles.girdi}
              value={yeniPanelAdi}
              onChangeText={(m) => {
                setYeniPanelAdi(m);
                if (panelFormHatasi) setPanelFormHatasi('');
              }}
              placeholder="Örn: Apartman Yönetimi veya Aile Planı"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.alanEtiketi}>2. Hangi Şapkada Görünsün?</Text>
            <View style={styles.filtreSatir}>
              {SAPKA_SECENEKLERI.map((s) => (
                <TouchableOpacity
                  key={s.deger}
                  style={[
                    styles.filtreHap,
                    yeniPanelSapka === s.deger && styles.aktifFiltreHap,
                  ]}
                  onPress={() => setYeniPanelSapka(s.deger)}
                >
                  <Text style={styles.filtreYazi}>{s.etiket}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>3. Panel Bağ Tipi</Text>
            <View style={styles.filtreSatir}>
              {(
                [
                  ['ortak_havuz', 'Ortak Havuz (Ekip / Aile)'],
                  ['yildiz_panel', 'Yıldız Panel (Yönetici – Üye)'],
                ] as const
              ).map(([deger, etiket]) => (
                <TouchableOpacity
                  key={deger}
                  style={[
                    styles.filtreHap,
                    yeniPanelBagTipi === deger && styles.aktifFiltreHap,
                  ]}
                  onPress={() => setYeniPanelBagTipi(deger)}
                >
                  <Text style={styles.filtreYazi}>{etiket}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {panelFormHatasi ? (
              <Text style={styles.hataYazi}>{panelFormHatasi}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
              onPress={formuGonder}
              disabled={yukleniyor}
            >
              <Text style={styles.anaButonYazi}>
                {yukleniyor ? 'Panel Açılıyor...' : 'Paneli Oluştur ve Kod Üret'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
