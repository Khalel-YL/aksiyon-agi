import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, RefObject } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { PanelGorunumu, PanelYasamDongusuSonuc } from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelYasamModaliProps {
  panel: PanelGorunumu | null;
  kontrolSonucu: PanelYasamDongusuSonuc | null;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onOnayla: () => void;
}

export function PanelYasamModali({
  panel,
  kontrolSonucu,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onOnayla,
}: PanelYasamModaliProps) {
  return (
    <BottomSheetKapsayici
      acikMi={Boolean(panel)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik} numberOfLines={1}>
          {panel?.ad ?? 'Panel İşlemi'}
        </Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {yukleniyor && !kontrolSonucu ? (
        <View style={{ padding: 24, alignItems: 'center' }}>
          <ActivityIndicator color={tema.vurgu} />
        </View>
      ) : kontrolSonucu ? (
        <View style={{ gap: 14 }}>
          <Text style={[styles.kartOzet, { lineHeight: 20 }]}>
            {kontrolSonucu.kalici_silinebilir_mi
              ? 'Bu panelde hiç kayıt ve başka üye bulunmuyor. Kalıcı olarak silinecek.'
              : `Bu panelde ${kontrolSonucu.toplam_kayit} kayıt (${kontrolSonucu.acik_kayit} açık) bulunduğu için hukuki/mali iz bütünlüğü adına silinmez, Arşiv'e kaldırılır. Dilediğiniz zaman Ayarlar > Arşivlenen Paneller'den geri açabilirsiniz.`}
          </Text>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[
                styles.ikincilButon,
                { flex: 1, alignItems: 'center', paddingVertical: 12 },
              ]}
              onPress={onKapat}
            >
              <Text style={styles.ikincilButonYazi}>İptal</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.monokromHapButon,
                {
                  flex: 1,
                  paddingVertical: 12,
                  backgroundColor: kontrolSonucu.kalici_silinebilir_mi
                    ? tema.hata
                    : tema.uyari,
                },
                yukleniyor && { opacity: 0.6 },
              ]}
              disabled={yukleniyor}
              onPress={onOnayla}
            >
              <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                {yukleniyor
                  ? 'İşleniyor...'
                  : kontrolSonucu.kalici_silinebilir_mi
                  ? 'Kalıcı Sil'
                  : 'Arşive Kaldır'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </BottomSheetKapsayici>
  );
}
