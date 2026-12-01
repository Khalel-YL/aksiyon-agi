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
import {
  BAG_TIPI_ACIKLAMALARI,
  BagTipi,
  ETIKET_BASLIGI_CIPLERI,
  SAPKA_SECENEKLERI,
  SapkaKodu,
} from '../types';

export interface YeniPanelGirdisi {
  ad: string;
  sapka: SapkaKodu;
  bagTipi: BagTipi;
  etiketBasligi: string | null;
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
  const [yeniPanelBagTipi, setYeniPanelBagTipi] = useState<BagTipi>('yildiz_panel');
  const [etiketBasligi, setEtiketBasligi] = useState('');
  const [yeniPanelSapka, setYeniPanelSapka] = useState<SapkaKodu>('ev_aile');
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  useEffect(() => {
    setYeniPanelAdi('');
    setYeniPanelBagTipi('yildiz_panel');
    setEtiketBasligi('');
    setYeniPanelSapka('ev_aile');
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

    const temizBaslik =
      etiketBasligi.trim() && etiketBasligi.trim().toLowerCase() !== 'isteğe bağlı'
        ? etiketBasligi.trim()
        : null;

    try {
      await onOlustur({
        ad: yeniPanelAdi.trim(),
        sapka: yeniPanelSapka,
        bagTipi: yeniPanelBagTipi,
        etiketBasligi: temizBaslik,
      });
      setYeniPanelAdi('');
      setEtiketBasligi('');
      setYeniPanelBagTipi('yildiz_panel');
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
              placeholder="Örn: Çamlık Apartmanı veya Saha Operasyon"
              placeholderTextColor="#64748B"
            />

            <Text style={styles.alanEtiketi}>2. Panel Bağ Tipi</Text>
            <View style={styles.filtreSatir}>
              {(['yildiz_panel', 'ortak_havuz'] as const).map((deger) => (
                <TouchableOpacity
                  key={deger}
                  style={[
                    styles.filtreHap,
                    yeniPanelBagTipi === deger && styles.aktifFiltreHap,
                  ]}
                  onPress={() => setYeniPanelBagTipi(deger)}
                >
                  <Text style={styles.filtreYazi}>
                    {BAG_TIPI_ACIKLAMALARI[deger]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              3. Üyeden İstenecek Bilgi Başlığı
            </Text>
            <TextInput
              style={[styles.girdi, { marginBottom: 8 }]}
              value={etiketBasligi}
              onChangeText={setEtiketBasligi}
              placeholder="Örn: Daire No, Firma Adı, Öğrenci Adı"
              placeholderTextColor="#64748B"
            />
            <View style={styles.filtreSatir}>
              {ETIKET_BASLIGI_CIPLERI.map((cip) => {
                const istegeBagliMi = cip === 'İsteğe Bağlı';
                const aktifMi = istegeBagliMi
                  ? etiketBasligi.trim() === ''
                  : etiketBasligi.trim() === cip;
                return (
                  <TouchableOpacity
                    key={cip}
                    style={[
                      styles.filtreHap,
                      aktifMi && styles.aktifFiltreHap,
                    ]}
                    onPress={() => setEtiketBasligi(istegeBagliMi ? '' : cip)}
                  >
                    <Text style={styles.filtreYazi}>{cip}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              4. Hangi Şapkada Görünsün?
            </Text>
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
