import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { FinansVeriGuveni, KurumsalFinansOzeti } from '../../types';
import { TepkiliKart } from '../TepkiliKart';

const GUVEN_ETIKETI: Record<FinansVeriGuveni, string> = {
  dusuk: 'Düşük Veri',
  orta: 'Orta Güven',
  yuksek: 'Yüksek Güven',
};

function tlBicimle(deger: number): string {
  const sayi = Number(deger) || 0;
  return `${sayi.toLocaleString('tr-TR', {
    minimumFractionDigits: Number.isInteger(sayi) ? 0 : 2,
    maximumFractionDigits: 2,
  })} ₺`;
}

interface KurumsalOngoruVeDagilimProps {
  ozet: KurumsalFinansOzeti;
  ongoruSekmesi: 30 | 60 | 90;
  onOngoruSekmesiSec: (gun: 30 | 60 | 90) => void;
  seciliOngoru: {
    planli_alacak: number;
    planli_odeme: number;
    tahmini_net: number;
  } | null;
  birlesikKasaMod: boolean;
  onBirimSec: (panelId: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function KurumsalOngoruVeDagilim({
  ozet,
  ongoruSekmesi,
  onOngoruSekmesiSec,
  seciliOngoru,
  birlesikKasaMod,
  onBirimSec,
  tema,
  styles,
}: KurumsalOngoruVeDagilimProps) {
  return (
    <>
      <View style={[styles.kart, { gap: 10 }]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text style={styles.kartBaslik}>Nakit Akışı Öngörüsü</Text>
          <View
            style={[
              styles.durumRozet,
              {
                backgroundColor:
                  ozet.ongoru.veri_guveni === 'yuksek'
                    ? tema.basariYumusak
                    : ozet.ongoru.veri_guveni === 'orta'
                    ? tema.uyariYumusak
                    : tema.ikincilYuzey,
              },
            ]}
          >
            <Text
              style={[
                styles.durumRozetYazi,
                {
                  color:
                    ozet.ongoru.veri_guveni === 'yuksek'
                      ? tema.basari
                      : ozet.ongoru.veri_guveni === 'orta'
                      ? tema.uyari
                      : tema.solukMetin,
                },
              ]}
            >
              {GUVEN_ETIKETI[ozet.ongoru.veri_guveni] ?? 'Düşük Veri'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([30, 60, 90] as const).map((g) => {
            const aktifMi = ongoruSekmesi === g;
            return (
              <TouchableOpacity
                key={g}
                style={[
                  styles.filtreHap,
                  { flex: 1, justifyContent: 'center' },
                  !aktifMi &&
                    tema.koyuMu && {
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      borderColor: 'rgba(255, 255, 255, 0.16)',
                    },
                  aktifMi && {
                    backgroundColor: tema.koyuMu
                      ? '#FFFFFF'
                      : tema.monokromButonZemin,
                    borderColor: tema.koyuMu
                      ? '#FFFFFF'
                      : tema.monokromButonZemin,
                  },
                ]}
                onPress={() => onOngoruSekmesiSec(g)}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    !aktifMi && tema.koyuMu && { color: '#E2E8F0' },
                    aktifMi && {
                      color: tema.koyuMu ? '#0F172A' : tema.monokromButonYazi,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {g} Gün
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {seciliOngoru ? (
          <View style={{ gap: 6, paddingTop: 4 }}>
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Planlı Alacak</Text>
              <Text style={[styles.detayDeger, { color: tema.basari }]}>
                {tlBicimle(seciliOngoru.planli_alacak)}
              </Text>
            </View>
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Planlı Ödeme</Text>
              <Text style={[styles.detayDeger, { color: tema.hata }]}>
                {tlBicimle(seciliOngoru.planli_odeme)}
              </Text>
            </View>
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Tahmini Net Nakit</Text>
              <Text
                style={[
                  styles.detayDeger,
                  {
                    fontWeight: '800',
                    color:
                      seciliOngoru.tahmini_net >= 0 ? tema.basari : tema.hata,
                  },
                ]}
              >
                {tlBicimle(seciliOngoru.tahmini_net)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {birlesikKasaMod && ozet.panel_kirilimi.length > 1 ? (
        <View style={[styles.kart, { gap: 8 }]}>
          <Text style={styles.kartBaslik}>Birim Bazlı Net Dağılım</Text>
          {ozet.panel_kirilimi.map((pk) => (
            <TepkiliKart
              key={pk.panel_id}
              onPress={() => onBirimSec(pk.panel_id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 8,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  {pk.panel_adi}
                </Text>
                <Text style={styles.panelEtiket}>
                  Bekleyen: {tlBicimle(pk.bekleyen_tahsilat)}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '800',
                    color: pk.net_nakit >= 0 ? tema.basari : tema.hata,
                  }}
                >
                  {tlBicimle(pk.net_nakit)}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={tema.solukMetin}
                />
              </View>
            </TepkiliKart>
          ))}
        </View>
      ) : null}
    </>
  );
}
