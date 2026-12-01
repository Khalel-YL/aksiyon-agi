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
import { SAPKA_SECENEKLERI, SapkaKodu } from '../types';

export interface PaneleKatilGirdisi {
  kod: string;
  sapka: SapkaKodu;
}

interface KodaGoreKatilModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  yukleniyor: boolean;
  onKapat: () => void;
  onKatil: (girdi: PaneleKatilGirdisi) => Promise<void>;
}

export function KodaGoreKatilModali({
  acikMi,
  kullaniciId,
  yukleniyor,
  onKapat,
  onKatil,
}: KodaGoreKatilModaliProps) {
  const [katilKodu, setKatilKodu] = useState('');
  const [katilSapka, setKatilSapka] = useState<SapkaKodu>('gunluk_hayat');
  const [katilHatasi, setKatilHatasi] = useState('');

  useEffect(() => {
    setKatilKodu('');
    setKatilSapka('gunluk_hayat');
    setKatilHatasi('');
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setKatilHatasi('');
    }
  }, [acikMi]);

  const formuGonder = async () => {
    if (!kullaniciId) return;
    const temizKod = katilKodu.trim().toUpperCase();
    if (!temizKod) {
      setKatilHatasi('Lütfen panel kodunu gir (örnek: EV-4821).');
      return;
    }

    try {
      await onKatil({ kod: temizKod, sapka: katilSapka });
      setKatilKodu('');
      setKatilHatasi('');
    } catch (e: any) {
      setKatilHatasi(e?.message ?? 'Panele katılınamadı.');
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
            <Text style={styles.modalBaslik}>Kod ile Panele Katıl</Text>
            <TouchableOpacity onPress={onKapat}>
              <Text style={styles.modalKapat}>Kapat</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.alanEtiketi}>1. Panel Davet Kodu</Text>
            <TextInput
              style={styles.girdi}
              value={katilKodu}
              onChangeText={(m) => {
                setKatilKodu(m.toUpperCase());
                if (katilHatasi) setKatilHatasi('');
              }}
              placeholder="Örn: EV-4821"
              placeholderTextColor="#64748B"
              autoCapitalize="characters"
            />

            <Text style={styles.alanEtiketi}>2. Kendi Şapkanı Seç</Text>
            <View style={styles.filtreSatir}>
              {SAPKA_SECENEKLERI.map((s) => (
                <TouchableOpacity
                  key={s.deger}
                  style={[
                    styles.filtreHap,
                    katilSapka === s.deger && styles.aktifFiltreHap,
                  ]}
                  onPress={() => setKatilSapka(s.deger)}
                >
                  <Text style={styles.filtreYazi}>{s.etiket}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {katilHatasi ? (
              <Text style={styles.hataYazi}>{katilHatasi}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.anaButon,
                { backgroundColor: '#0F766E' },
                yukleniyor && { opacity: 0.7 },
              ]}
              onPress={formuGonder}
              disabled={yukleniyor}
            >
              <Text style={styles.anaButonYazi}>
                {yukleniyor ? 'Katılınıyor...' : 'Panele Katıl'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
