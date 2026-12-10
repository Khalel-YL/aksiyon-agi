import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  YerelMisafirEslesme,
  numaraliWhatsappMesajiGonder,
  telefonGosterimBicimi,
  yerelEslesmeDegisimDinle,
  yerelMisafirEslesmesiBul,
  yerelMisafirWhatsappIsaretle,
} from '../../services/yerelRehberServisi';
import { Tema } from '../../theme';
import { KartKaydi, KullaniciKaydi, PanelGorunumu } from '../../types';
import {
  genelMisafirEtiketiMi,
  misafirKartMesajiUret,
  tarihSaatBicimle,
  whatsappIleDavetPaylas,
} from '../../utils/helpers';

interface KartDetayMisafirKutusuProps {
  kart: KartKaydi;
  paneller: PanelGorunumu[];
  kullanici: KullaniciKaydi | null;
  tema: Tema;
  duzeltmeYetkiliMi?: boolean;
  onDuzeltAc?: () => void;
}

export function KartDetayMisafirKutusu({
  kart,
  paneller,
  kullanici,
  tema,
  duzeltmeYetkiliMi = false,
  onDuzeltAc,
}: KartDetayMisafirKutusuProps) {
  const [yerelEslesme, setYerelEslesme] =
    useState<YerelMisafirEslesme | null>(null);

  useEffect(() => {
    if (!kart.misafir_erisim_kodu) {
      setYerelEslesme(null);
      return;
    }
    let iptal = false;
    const yukle = () => {
      yerelMisafirEslesmesiBul(kart.id)
        .then((eslesme) => {
          if (!iptal) setYerelEslesme(eslesme);
        })
        .catch(() => {});
    };
    yukle();
    const abonelikTemizle = yerelEslesmeDegisimDinle(yukle);
    return () => {
      iptal = true;
      abonelikTemizle();
    };
  }, [kart.id, kart.misafir_erisim_kodu]);

  if (!kart.misafir_erisim_kodu) return null;

  const misafirBireyselMi =
    paneller.find((p) => p.id === kart.panel_id)?.tip === 'kisisel';
  const onayliMetin = misafirBireyselMi
    ? 'Alıcı Onayladı ✓'
    : 'Müşteri Onayladı ✓';
  const itirazliMetin = misafirBireyselMi
    ? 'Alıcı Düzeltme İstedi'
    : 'Müşteri Düzeltme İstedi';
  const gorulduMetin = misafirBireyselMi
    ? 'Alıcı Görüntüledi'
    : 'Müşteri Görüntüledi';
  const itirazliMi = kart.misafir_durum === 'itiraz_edildi';
  const notEtiketi = misafirBireyselMi ? 'Alıcı Notu:' : 'Müşteri Notu:';
  const hamKartAliciAdi =
    kart.misafir_alici_adi && !genelMisafirEtiketiMi(kart.misafir_alici_adi)
      ? kart.misafir_alici_adi.trim()
      : '';
  const gorunenAliciAdi = yerelEslesme?.yerelAd || hamKartAliciAdi;
  const hamAnonimEtiket =
    yerelEslesme &&
    kart.misafir_alici_adi &&
    kart.misafir_alici_adi !== yerelEslesme.yerelAd
      ? kart.misafir_alici_adi
      : yerelEslesme?.yerelEtiket;
  const anlamliEtiket =
    hamAnonimEtiket && !genelMisafirEtiketiMi(hamAnonimEtiket)
      ? hamAnonimEtiket.trim()
      : '';
  const kapandiVeyaOnaylandi =
    kart.misafir_durum === 'onaylandi' ||
    kart.durum === 'tamamlandi' ||
    kart.durum === 'arsivlendi' ||
    kart.durum === 'gecersiz_kilindi';

  return (
    <View
      testID="misafir-onay-kutusu"
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor:
          kart.misafir_durum === 'onaylandi'
            ? 'rgba(16, 185, 129, 0.35)'
            : itirazliMi
            ? 'rgba(245, 158, 11, 0.45)'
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
                : itirazliMi
                ? 'alert-circle'
                : kart.misafir_durum === 'goruldu'
                ? 'eye-outline'
                : 'globe-outline'
            }
            size={16}
            color={
              kart.misafir_durum === 'onaylandi'
                ? '#059669'
                : itirazliMi
                ? '#D97706'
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
                  : itirazliMi
                  ? '#D97706'
                  : kart.misafir_durum === 'goruldu'
                  ? '#2563EB'
                  : tema.metin,
            }}
          >
            {kart.misafir_durum === 'onaylandi'
              ? onayliMetin
              : itirazliMi
              ? itirazliMetin
              : kart.misafir_durum === 'goruldu'
              ? gorulduMetin
              : 'Web Kartı Gönderildi'}
          </Text>
        </View>
        {gorunenAliciAdi ? (
          <Text
            style={{ fontSize: 12, fontWeight: '700', color: tema.metin }}
            numberOfLines={1}
          >
            {gorunenAliciAdi}
          </Text>
        ) : null}
      </View>

      {yerelEslesme ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 9,
            paddingVertical: 6,
            borderRadius: 9,
            backgroundColor: tema.kart,
            borderWidth: 1,
            borderColor: tema.sinir,
          }}
        >
          <Ionicons name="lock-closed" size={12} color={tema.basari} />
          <Text
            style={{ flex: 1, fontSize: 11.5, color: tema.ikincilMetin }}
            numberOfLines={1}
          >
            {telefonGosterimBicimi(yerelEslesme.yerelTelefon, true)}
            {anlamliEtiket ? ` · ${anlamliEtiket}` : ''}
          </Text>
        </View>
      ) : null}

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

      {itirazliMi ? (
        <View
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderWidth: 1,
            borderColor: 'rgba(245, 158, 11, 0.3)',
            borderRadius: 10,
            padding: 10,
            gap: 6,
          }}
        >
          {kart.misafir_itiraz_notu ? (
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }}>
              “{kart.misafir_itiraz_notu}”
            </Text>
          ) : null}
          {kart.misafir_itiraz_tarihi ? (
            <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }}>
              Tarih: {tarihSaatBicimle(kart.misafir_itiraz_tarihi)}
            </Text>
          ) : null}
          {duzeltmeYetkiliMi && onDuzeltAc ? (
            <TouchableOpacity
              testID="kart-duzelt-ac-btn"
              onPress={onDuzeltAc}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: '#D97706',
                marginTop: 2,
              }}
            >
              <Ionicons name="create-outline" size={15} color="#FFFFFF" />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' }}>
                Kartı Düzelt
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          const mesaj = misafirKartMesajiUret({
            baslik: kart.baslik,
            erisimKodu: kart.misafir_erisim_kodu!,
            aliciAdi: gorunenAliciAdi,
            gonderenAdi: kullanici?.ad_soyad,
          });
          if (yerelEslesme?.yerelTelefon) {
            void numaraliWhatsappMesajiGonder(
              yerelEslesme.yerelTelefon,
              mesaj
            ).then(() => yerelMisafirWhatsappIsaretle(kart.id, true));
          } else {
            void whatsappIleDavetPaylas(mesaj);
          }
        }}
        style={
          kapandiVeyaOnaylandi
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: tema.kart,
                borderWidth: 1,
                borderColor: tema.sinir,
              }
            : {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: '#15803D',
              }
        }
      >
        <Ionicons
          name={kapandiVeyaOnaylandi ? 'share-outline' : 'logo-whatsapp'}
          size={15}
          color={kapandiVeyaOnaylandi ? tema.metin : '#FFFFFF'}
        />
        <Text
          style={{
            fontSize: kapandiVeyaOnaylandi ? 12.5 : 13,
            fontWeight: '700',
            color: kapandiVeyaOnaylandi ? tema.metin : '#FFFFFF',
          }}
        >
          {kapandiVeyaOnaylandi
            ? 'Onaylı Fişi Paylaş'
            : yerelEslesme?.yerelTelefon
            ? "Doğrudan WhatsApp'ta Gönder"
            : "Web Kartını WhatsApp'ta Paylaş"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
