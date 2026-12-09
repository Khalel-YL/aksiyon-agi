import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export const KARSILAMA_TAMAM_ANAHTARI = 'aksiyon_agi_karsilama_tamam_v2';

interface KarsilamaAkisiProps {
  acikMi: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
}

const EKRANLAR = [
  {
    baslik: 'Sohbetten İş Çıkar,\nAksiyon Ağı’nda Biter',
    altMetin:
      'Mesaj gruplarında kaybolan işlere son. Her talep, görev ve ödeme tek bir net kartta ilerler.',
    ikon: 'layers-outline' as const,
    vurgular: ['Kişini Ekle', 'Kart Aç', 'Yap', 'Onayla ve Kapat'],
  },
  {
    baslik: 'İki Dünya,\nSıfır Karışma',
    altMetin:
      'Aile çemberin ve şirket operasyonun birbirini asla görmez. Ortadaki Merkez Orb’a tek dokunuşla iki dünya arasında geçersin.',
    ikon: 'contrast-outline' as const,
    vurgular: ['Bireysel · Kehribar', 'Kurumsal · Safir'],
  },
  {
    baslik: 'Tek Ağda\nNet Ritim',
    altMetin:
      'Evde eşin, binada yönetici, okulda öğretmen, işte ekibin ve kasan — hepsi kendi sınırında, tek bir alışkanlıkla elinin altında.',
    ikon: 'pulse-outline' as const,
    vurgular: ['Ev & Çemberim', 'İş & Ekip', 'Kasa & Vadeler'],
  },
] as const;

export function KarsilamaAkisi({
  acikMi,
  tema,
  styles,
  blurTargetRef,
  onKapat,
}: KarsilamaAkisiProps) {
  const [adim, setAdim] = useState(0);

  useEffect(() => {
    if (acikMi) {
      setAdim(0);
    }
  }, [acikMi]);

  const tamamlaVeKapat = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void AsyncStorage.setItem(KARSILAMA_TAMAM_ANAHTARI, '1').catch((err) => {
      console.warn('[KarsilamaAkisi] Tercih kaydedilemedi:', err);
    });
    onKapat();
  };

  const ekran = EKRANLAR[adim];
  const sonEkranMi = adim === EKRANLAR.length - 1;

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={tamamlaVeKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: '#F59E0B',
            }}
          />
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: '#38BDF8',
            }}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: tema.solukMetin,
              marginLeft: 2,
            }}
          >
            Aksiyon Ağı
          </Text>
        </View>
        <TouchableOpacity
          onPress={tamamlaVeKapat}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '700',
              color: tema.solukMetin,
            }}
          >
            Geç
          </Text>
        </TouchableOpacity>
      </View>

      {/* Merkez İllüstrasyon Kartı */}
      <LinearGradient
        colors={
          adim === 0
            ? tema.koyuMu
              ? ['rgba(245, 158, 11, 0.16)', 'rgba(21, 30, 48, 0.9)']
              : ['rgba(245, 158, 11, 0.12)', '#FFFFFF']
            : adim === 1
            ? tema.koyuMu
              ? ['rgba(245, 158, 11, 0.14)', 'rgba(29, 78, 216, 0.18)']
              : ['rgba(245, 158, 11, 0.10)', 'rgba(56, 189, 248, 0.12)']
            : tema.koyuMu
            ? ['rgba(29, 78, 216, 0.18)', 'rgba(21, 30, 48, 0.92)']
            : ['rgba(29, 78, 216, 0.10)', '#FFFFFF']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 20,
          borderWidth: 1,
          borderColor: tema.sinir,
          padding: 20,
          gap: 14,
          marginBottom: 16,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor:
              adim === 1 ? 'rgba(56, 189, 248, 0.16)' : tema.vurguYumusak,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name={ekran.ikon}
            size={26}
            color={adim === 2 ? '#38BDF8' : tema.vurgu}
          />
        </View>

        <Text
          style={{
            fontSize: 21,
            fontWeight: '800',
            lineHeight: 27,
            letterSpacing: -0.4,
            color: tema.metin,
          }}
        >
          {ekran.baslik}
        </Text>

        <Text
          style={{
            fontSize: 13.5,
            lineHeight: 20,
            color: tema.ikincilMetin,
          }}
        >
          {ekran.altMetin}
        </Text>

        {/* Adım / Vurgu Kapsülleri */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 6,
            paddingTop: 4,
          }}
        >
          {ekran.vurgular.map((etiket, idx) => (
            <View
              key={etiket}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: tema.kart,
                borderWidth: 1,
                borderColor: tema.sinir,
              }}
            >
              {adim === 0 ? (
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: tema.vurgu,
                  }}
                >
                  {idx + 1}.
                </Text>
              ) : (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      idx === 0 ? '#F59E0B' : idx === 1 ? '#38BDF8' : '#10B981',
                  }}
                />
              )}
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: tema.metin,
                }}
              >
                {etiket}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {/* Nokta Göstergesi */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 7,
          marginBottom: 14,
        }}
      >
        {EKRANLAR.map((_, indeks) => {
          const aktif = indeks === adim;
          return (
            <View
              key={indeks}
              style={{
                width: aktif ? 22 : 7,
                height: 7,
                borderRadius: 999,
                backgroundColor: aktif ? tema.vurgu : tema.sinir,
              }}
            />
          );
        })}
      </View>

      <TouchableOpacity
        activeOpacity={0.88}
        style={[
          styles.monokromHapButon,
          { width: '100%', paddingVertical: 14, marginBottom: 6 },
        ]}
        onPress={() => {
          void Haptics.selectionAsync();
          if (sonEkranMi) {
            tamamlaVeKapat();
          } else {
            setAdim((o) => o + 1);
          }
        }}
      >
        <Text style={styles.monokromHapButonYazi}>
          {sonEkranMi ? 'Başla' : 'Devam'}
        </Text>
        <Ionicons
          name={sonEkranMi ? 'checkmark-circle-outline' : 'arrow-forward'}
          size={17}
          color={tema.monokromButonYazi}
        />
      </TouchableOpacity>
    </BottomSheetKapsayici>
  );
}
