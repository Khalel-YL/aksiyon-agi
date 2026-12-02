import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  BAG_TIPI_ACIKLAMALARI,
  BagTipi,
  ETIKET_BASLIGI_CIPLERI,
  GorunumModu,
  SAPKA_SECENEKLERI,
  SapkaKodu,
} from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export interface YeniPanelGirdisi {
  ad: string;
  sapka: SapkaKodu;
  bagTipi: BagTipi;
  etiketBasligi: string | null;
}

interface YeniPanelModaliProps {
  acikMi: boolean;
  kullaniciId: string | undefined;
  gorunumModu: GorunumModu;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onOlustur: (girdi: YeniPanelGirdisi) => Promise<void>;
}

export function YeniPanelModali({
  acikMi,
  kullaniciId,
  gorunumModu,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onOlustur,
}: YeniPanelModaliProps) {
  const varsayilanBagTipi: BagTipi =
    gorunumModu === 'bireysel' ? 'ortak_havuz' : 'yildiz_panel';

  const [yeniPanelAdi, setYeniPanelAdi] = useState('');
  const [yeniPanelBagTipi, setYeniPanelBagTipi] =
    useState<BagTipi>(varsayilanBagTipi);
  const [etiketBasligi, setEtiketBasligi] = useState('');
  const [yeniPanelSapka, setYeniPanelSapka] = useState<SapkaKodu>('ev_aile');
  const [panelFormHatasi, setPanelFormHatasi] = useState('');

  useEffect(() => {
    setYeniPanelAdi('');
    setYeniPanelBagTipi(varsayilanBagTipi);
    setEtiketBasligi('');
    setYeniPanelSapka('ev_aile');
    setPanelFormHatasi('');
  }, [kullaniciId]);

  useEffect(() => {
    if (acikMi) {
      setPanelFormHatasi('');
      setYeniPanelBagTipi(
        gorunumModu === 'bireysel' ? 'ortak_havuz' : 'yildiz_panel'
      );
      if (gorunumModu === 'kurumsal') {
        setYeniPanelSapka('is_mesai');
      } else if (gorunumModu === 'bireysel') {
        setYeniPanelSapka('ev_aile');
      }
    }
  }, [acikMi, gorunumModu]);

  const formuGonder = async () => {
    if (!kullaniciId) return;
    if (!yeniPanelAdi.trim()) {
      setPanelFormHatasi('Panel adı boş bırakılamaz.');
      return;
    }

    const temizBaslik =
      etiketBasligi.trim() &&
      etiketBasligi.trim().toLowerCase() !== 'isteğe bağlı'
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
      setPanelFormHatasi('');
    } catch (e: any) {
      setPanelFormHatasi('Panel hatası: ' + (e?.message ?? String(e)));
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>Yeni Panel Oluştur</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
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
          placeholder="Örn: Çamlık Apartmanı veya Aile Havuzu"
          placeholderTextColor={tema.placeholder}
        />

        <Text style={styles.alanEtiketi}>2. Panel Bağ Tipi</Text>
        <View style={styles.filtreSatir}>
          {(['yildiz_panel', 'ortak_havuz'] as const).map((deger) => {
            const aktifMi = yeniPanelBagTipi === deger;
            return (
              <TouchableOpacity
                key={deger}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => setYeniPanelBagTipi(deger)}
              >
                <Ionicons
                  name={
                    deger === 'yildiz_panel'
                      ? 'shield-checkmark-outline'
                      : 'people-outline'
                  }
                  size={14}
                  color={aktifMi ? tema.monokromButonYazi : tema.solukMetin}
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {BAG_TIPI_ACIKLAMALARI[deger]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          3. Üyeden İstenecek Bilgi Başlığı
        </Text>
        <TextInput
          style={[styles.girdi, { marginBottom: 8 }]}
          value={etiketBasligi}
          onChangeText={setEtiketBasligi}
          placeholder="Örn: Daire No, Firma Adı, Öğrenci Adı"
          placeholderTextColor={tema.placeholder}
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
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => setEtiketBasligi(istegeBagliMi ? '' : cip)}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {cip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          4. Hangi Şapkada Görünsün?
        </Text>
        <View style={styles.filtreSatir}>
          {SAPKA_SECENEKLERI.map((s) => {
            const aktifMi = yeniPanelSapka === s.deger;
            return (
              <TouchableOpacity
                key={s.deger}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => setYeniPanelSapka(s.deger)}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {s.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {panelFormHatasi ? (
          <Text style={styles.hataYazi}>{panelFormHatasi}</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, yukleniyor && { opacity: 0.7 }]}
          onPress={formuGonder}
          disabled={yukleniyor}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={19}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {yukleniyor ? 'Panel Açılıyor...' : 'Paneli Oluştur ve Kod Üret'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
