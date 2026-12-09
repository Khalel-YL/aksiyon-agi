import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { KartKaydi, PanelGorunumu } from '../../types';
import { ibanBicimle, ibanTemizle } from '../../utils/helpers';

interface KartDetayOdemeKutusuProps {
  kart: KartKaydi;
  seciliPanel: PanelGorunumu | undefined;
  bireyselKartMi: boolean;
  kopyalananAlan: 'iban' | 'alici' | 'aciklama' | null;
  onPanoyaKopyala: (alan: 'iban' | 'alici' | 'aciklama', deger: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function KartDetayOdemeKutusu({
  kart,
  seciliPanel,
  bireyselKartMi,
  kopyalananAlan,
  onPanoyaKopyala,
  tema,
  styles,
}: KartDetayOdemeKutusuProps) {
  const panelVarsayilanIban = ibanTemizle(seciliPanel?.varsayilan_iban);
  const kartIban = ibanTemizle(kart.iban);

  return (
    <View
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: tema.sinir,
        borderRadius: 18,
        padding: 14,
        marginBottom: 14,
        gap: 10,
      }}
    >
      {kart.iban?.trim() ? (
        panelVarsayilanIban && kartIban && kartIban !== panelVarsayilanIban ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 8,
              padding: 10,
              borderRadius: 12,
              backgroundColor: 'rgba(239, 68, 68, 0.14)',
              borderWidth: 1,
              borderColor: 'rgba(239, 68, 68, 0.45)',
            }}
          >
            <Ionicons
              name="shield-half-outline"
              size={18}
              color="#EF4444"
              style={{ marginTop: 1 }}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 12,
                fontWeight: '700',
                color: '#EF4444',
                lineHeight: 17,
              }}
            >
              IBAN Değişikliği Uyarısı: Bu karttaki IBAN, panelin kayıtlı
              varsayılan hesabından farklı. Ödeme yapmadan önce alıcıyı
              doğrulayın.
            </Text>
          </View>
        ) : !bireyselKartMi && !panelVarsayilanIban ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: tema.kart,
              borderWidth: 1,
              borderColor: tema.sinir,
            }}
          >
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={tema.solukMetin}
            />
            <Text style={{ flex: 1, fontSize: 11.5, color: tema.solukMetin }}>
              Bu panelde kayıtlı varsayılan IBAN yok — ödeme öncesi alıcı adını
              teyit edin.
            </Text>
          </View>
        ) : null
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="wallet-outline" size={16} color={tema.metin} />
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin }}>
            Ödeme Bilgileri
          </Text>
        </View>
        {kart.banka_adi ? (
          <Text style={{ fontSize: 12, fontWeight: '600', color: tema.solukMetin }}>
            {kart.banka_adi}
          </Text>
        ) : null}
      </View>

      {kart.iban ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: tema.sinir,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.detayEtiket}>IBAN</Text>
            <Text
              style={{
                fontSize: 13.5,
                fontWeight: '700',
                color: tema.metin,
                marginTop: 2,
              }}
            >
              {ibanBicimle(kart.iban)}
            </Text>
          </View>
          <TouchableOpacity
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor:
                kopyalananAlan === 'iban' ? tema.basariYumusak : tema.kart,
              borderWidth: 1,
              borderColor:
                kopyalananAlan === 'iban' ? tema.basari : tema.sinir,
            }}
            onPress={() => onPanoyaKopyala('iban', ibanTemizle(kart.iban))}
          >
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: '700',
                color: kopyalananAlan === 'iban' ? tema.basari : tema.metin,
              }}
            >
              {kopyalananAlan === 'iban' ? 'Kopyalandı ✓' : 'Kopyala'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {kart.alici_adi ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: tema.sinir,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.detayEtiket}>Alıcı Adı</Text>
            <Text style={[styles.detayDeger, { marginTop: 2 }]}>
              {kart.alici_adi}
            </Text>
          </View>
          <TouchableOpacity
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor:
                kopyalananAlan === 'alici' ? tema.basariYumusak : tema.kart,
              borderWidth: 1,
              borderColor:
                kopyalananAlan === 'alici' ? tema.basari : tema.sinir,
            }}
            onPress={() => onPanoyaKopyala('alici', kart.alici_adi ?? '')}
          >
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: '700',
                color: kopyalananAlan === 'alici' ? tema.basari : tema.metin,
              }}
            >
              {kopyalananAlan === 'alici' ? 'Kopyalandı ✓' : 'Kopyala'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.detayEtiket}>Ödeme Açıklaması</Text>
          <Text style={[styles.detayDeger, { marginTop: 2 }]}>
            {kart.odeme_aciklamasi?.trim() || kart.baslik}
          </Text>
        </View>
        <TouchableOpacity
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor:
              kopyalananAlan === 'aciklama' ? tema.basariYumusak : tema.kart,
            borderWidth: 1,
            borderColor:
              kopyalananAlan === 'aciklama' ? tema.basari : tema.sinir,
          }}
          onPress={() =>
            onPanoyaKopyala(
              'aciklama',
              kart.odeme_aciklamasi?.trim() || kart.baslik
            )
          }
        >
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '700',
              color:
                kopyalananAlan === 'aciklama' ? tema.basari : tema.metin,
            }}
          >
            {kopyalananAlan === 'aciklama' ? 'Kopyalandı ✓' : 'Kopyala'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
