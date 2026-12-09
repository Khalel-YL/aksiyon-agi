import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Tema } from '../../theme';
import { KartKaydi, KullaniciKaydi, PanelGorunumu } from '../../types';
import {
  misafirKartMesajiUret,
  tarihSaatBicimle,
  whatsappIleDavetPaylas,
} from '../../utils/helpers';

interface KartDetayMisafirKutusuProps {
  kart: KartKaydi;
  paneller: PanelGorunumu[];
  kullanici: KullaniciKaydi | null;
  tema: Tema;
}

export function KartDetayMisafirKutusu({
  kart,
  paneller,
  kullanici,
  tema,
}: KartDetayMisafirKutusuProps) {
  if (!kart.misafir_erisim_kodu) return null;

  const misafirBireyselMi =
    paneller.find((p) => p.id === kart.panel_id)?.tip === 'kisisel';
  const onayliMetin = misafirBireyselMi
    ? 'Alıcı Onayladı ✓'
    : 'Müşteri Onayladı ✓';
  const gorulduMetin = misafirBireyselMi
    ? 'Alıcı Görüntüledi'
    : 'Müşteri Görüntüledi';
  const notEtiketi = misafirBireyselMi ? 'Alıcı Notu:' : 'Müşteri Notu:';

  return (
    <View
      testID="misafir-onay-kutusu"
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor:
          kart.misafir_durum === 'onaylandi'
            ? 'rgba(16, 185, 129, 0.35)'
            : tema.sinir,
        borderRadius: 14,
        padding: 12,
        marginBottom: 12,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons
            name={
              kart.misafir_durum === 'onaylandi'
                ? 'checkmark-circle'
                : kart.misafir_durum === 'goruldu'
                ? 'eye-outline'
                : 'globe-outline'
            }
            size={16}
            color={
              kart.misafir_durum === 'onaylandi'
                ? '#059669'
                : kart.misafir_durum === 'goruldu'
                ? '#2563EB'
                : tema.vurgu
            }
          />
          <Text
            style={{
              fontSize: 13,
              fontWeight: '700',
              color:
                kart.misafir_durum === 'onaylandi'
                  ? '#059669'
                  : kart.misafir_durum === 'goruldu'
                  ? '#2563EB'
                  : tema.metin,
            }}
          >
            {kart.misafir_durum === 'onaylandi'
              ? onayliMetin
              : kart.misafir_durum === 'goruldu'
              ? gorulduMetin
              : 'Web Kartı Gönderildi'}
          </Text>
        </View>
        {kart.misafir_alici_adi ? (
          <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
            {kart.misafir_alici_adi}
          </Text>
        ) : null}
      </View>

      {kart.misafir_onay_tarihi ? (
        <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
          Onay: {tarihSaatBicimle(kart.misafir_onay_tarihi)}
        </Text>
      ) : null}

      {kart.misafir_onay_notu ? (
        <Text style={{ fontSize: 12.5, color: tema.metin }}>
          {notEtiketi} “{kart.misafir_onay_notu}”
        </Text>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          void whatsappIleDavetPaylas(
            misafirKartMesajiUret({
              baslik: kart.baslik,
              erisimKodu: kart.misafir_erisim_kodu!,
              aliciAdi: kart.misafir_alici_adi,
              gonderenAdi: kullanici?.ad_soyad,
            })
          )
        }
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: '#25D366',
        }}
      >
        <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
        <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
          Web Kartını WhatsApp'ta Paylaş
        </Text>
      </TouchableOpacity>
    </View>
  );
}
