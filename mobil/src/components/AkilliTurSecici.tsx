import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Tema } from '../theme';
import {
  ArketipTipi,
  CATI_ARKETIP_SECENEKLERI,
  GorunumModu,
} from '../types';
import { MOD_ALT_TUR_MATRISI } from '../utils/helpers';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type SeciciAdimi = 'ana_tur' | 'alt_tur' | 'ozet';

interface AkilliTurSeciciProps {
  gorunumModu: GorunumModu;
  seciliArketip: ArketipTipi;
  seciliAltTur: string;
  gorunenArketipler: ArketipTipi[];
  finansAktifMi: boolean;
  anaTurEtiketleri: Record<ArketipTipi, string>;
  tema: Tema;
  /** Modal her açıldığında seçim akışını 2x2 ana tür ızgarasından başlatmak için artan sayaç */
  acilisSayaci?: number;
  onArketipSec: (arketip: ArketipTipi) => void;
  onAltTurSec: (altTurKodu: string) => void;
}

const TUM_ARKETIP_KODLARI: ArketipTipi[] = [
  'surec_gorev',
  'zaman_kaynak',
  'varlik_dongu',
  'transfer_deger',
];

function yumusakGecisTetikle() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

export const AkilliTurSecici: React.FC<AkilliTurSeciciProps> = ({
  gorunumModu,
  seciliArketip,
  seciliAltTur,
  gorunenArketipler,
  finansAktifMi,
  anaTurEtiketleri,
  tema,
  acilisSayaci = 0,
  onArketipSec,
  onAltTurSec,
}) => {
  const [adim, setAdim] = useState<SeciciAdimi>('ana_tur');
  const bireyselMi = gorunumModu === 'bireysel';

  useEffect(() => {
    setAdim('ana_tur');
  }, [acilisSayaci]);

  const gosterilecekAnaTurler = finansAktifMi
    ? TUM_ARKETIP_KODLARI
    : TUM_ARKETIP_KODLARI.filter((a) => a !== 'transfer_deger');

  const altTurListesi = MOD_ALT_TUR_MATRISI[gorunumModu][seciliArketip] ?? [];
  const seciliAltObj =
    altTurListesi.find((x) => x.kod === seciliAltTur) ?? altTurListesi[0];

  const anaTurIkonuBul = (arkKod: ArketipTipi) => {
    if (bireyselMi && arkKod === 'varlik_dongu') {
      return 'notifications-outline' as const;
    }
    return (
      CATI_ARKETIP_SECENEKLERI.find((x) => x.deger === arkKod)?.ikon ??
      'layers-outline'
    );
  };

  const anaTurSecildi = (arkKod: ArketipTipi) => {
    void Haptics.selectionAsync();
    yumusakGecisTetikle();
    onArketipSec(arkKod);
    setAdim('alt_tur');
  };

  const altTurSecildi = (altKod: string) => {
    void Haptics.selectionAsync();
    yumusakGecisTetikle();
    onAltTurSec(altKod);
    setAdim('ozet');
  };

  const anaTureDon = () => {
    void Haptics.selectionAsync();
    yumusakGecisTetikle();
    setAdim('ana_tur');
  };

  const altTureDon = () => {
    void Haptics.selectionAsync();
    yumusakGecisTetikle();
    setAdim('alt_tur');
  };

  if (adim === 'ozet') {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tema.ikincilYuzey,
          borderWidth: 1,
          borderColor: tema.sinir,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 11,
          marginBottom: 14,
          gap: 10,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={anaTureDon}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <Ionicons
            name={anaTurIkonuBul(seciliArketip)}
            size={15}
            color={tema.vurgu}
          />
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '700',
              color: tema.metin,
            }}
            numberOfLines={1}
          >
            {anaTurEtiketleri[seciliArketip]}
          </Text>
          <Text style={{ fontSize: 14, color: tema.solukMetin }}>›</Text>
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '600',
              color: tema.ikincilMetin,
            }}
            numberOfLines={1}
          >
            {seciliAltObj?.etiket ?? 'Alt Tür'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={altTureDon}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: tema.vurguYumusak,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: tema.vurgu,
            }}
          >
            Değiştir
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (adim === 'alt_tur') {
    return (
      <View style={{ marginBottom: 14 }}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={anaTureDon}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 12,
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tema.sinir,
            marginBottom: 10,
          }}
        >
          <Ionicons name="arrow-back" size={16} color={tema.metin} />
          <Ionicons
            name={anaTurIkonuBul(seciliArketip)}
            size={15}
            color={tema.vurgu}
          />
          <Text
            style={{
              flex: 1,
              fontSize: 13.5,
              fontWeight: '700',
              color: tema.metin,
            }}
            numberOfLines={1}
          >
            {anaTurEtiketleri[seciliArketip]}
          </Text>
          <Text style={{ fontSize: 11.5, color: tema.solukMetin }}>
            Değiştir
          </Text>
        </TouchableOpacity>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            rowGap: 10,
          }}
        >
          {altTurListesi.map((alt) => {
            const aktifMi = seciliAltTur === alt.kod;
            return (
              <TouchableOpacity
                key={alt.kod}
                activeOpacity={0.82}
                onPress={() => altTurSecildi(alt.kod)}
                style={{
                  width: '48.5%',
                  minHeight: 54,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: aktifMi ? tema.vurgu : tema.sinir,
                  backgroundColor: aktifMi ? tema.vurguYumusak : tema.kart,
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={2}
                  style={{
                    fontSize: 13,
                    fontWeight: aktifMi ? '700' : '600',
                    color: aktifMi ? tema.vurgu : tema.metin,
                    textAlign: 'center',
                  }}
                >
                  {alt.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 10,
        marginBottom: 14,
      }}
    >
      {gosterilecekAnaTurler.map((arkKod) => {
        const aktifMi = seciliArketip === arkKod;
        const paneldeAcikMi = gorunenArketipler.includes(arkKod);
        return (
          <TouchableOpacity
            key={arkKod}
            activeOpacity={0.82}
            onPress={() => anaTurSecildi(arkKod)}
            style={{
              width: '48.5%',
              minHeight: 74,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: aktifMi ? tema.vurgu : tema.sinir,
              backgroundColor: aktifMi ? tema.vurguYumusak : tema.kart,
              paddingHorizontal: 12,
              paddingVertical: 14,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              opacity: paneldeAcikMi ? 1 : 0.6,
            }}
          >
            <Ionicons
              name={anaTurIkonuBul(arkKod)}
              size={20}
              color={aktifMi ? tema.vurgu : tema.metin}
            />
            <Text
              numberOfLines={1}
              style={{
                fontSize: 13.5,
                fontWeight: '700',
                color: aktifMi ? tema.vurgu : tema.metin,
                textAlign: 'center',
              }}
            >
              {anaTurEtiketleri[arkKod]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
