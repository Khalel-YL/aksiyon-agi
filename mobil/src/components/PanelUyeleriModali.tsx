import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { panelUyeleriniGetirRpc } from '../services/veriServisi';
import { styles } from '../styles';
import { BAG_TIPI_ETIKETLERI, PanelGorunumu, PanelUyesi } from '../types';
import {
  birimEtiketiTemizle,
  panelKisiEtiketiBul,
  rolEtiketiBul,
} from '../utils/helpers';

interface PanelUyeleriModaliProps {
  panel: PanelGorunumu | null;
  panelEtiketleri: Record<string, string>;
  onKapat: () => void;
}

export function PanelUyeleriModali({
  panel,
  panelEtiketleri,
  onKapat,
}: PanelUyeleriModaliProps) {
  const [uyeler, setUyeler] = useState<PanelUyesi[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');

  useEffect(() => {
    if (!panel) {
      setUyeler([]);
      setHata('');
      return;
    }

    let iptalEdildi = false;
    setYukleniyor(true);
    setHata('');

    panelUyeleriniGetirRpc(panel.id)
      .then((liste) => {
        if (!iptalEdildi) {
          setUyeler(liste);
        }
      })
      .catch((e: any) => {
        if (!iptalEdildi) {
          setUyeler([]);
          setHata('Üyeler alınamadı: ' + (e?.message ?? String(e)));
        }
      })
      .finally(() => {
        if (!iptalEdildi) {
          setYukleniyor(false);
        }
      });

    return () => {
      iptalEdildi = true;
    };
  }, [panel]);

  const yildizKatilimciKorumasi =
    panel?.bag_tipi === 'yildiz_panel' &&
    (panel.rol === 'katilimci' || panel.rol === 'uye');

  return (
    <Modal
      visible={Boolean(panel)}
      animationType="slide"
      transparent
      onRequestClose={onKapat}
    >
      <View style={styles.modalArkaPlan}>
        <View style={styles.modalKutu}>
          <View style={styles.modalUst}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.modalBaslik} numberOfLines={1}>
                {panel?.ad ?? 'Panel'} — Üyeler
              </Text>
              {panel ? (
                <Text style={styles.panelEtiket}>
                  {BAG_TIPI_ETIKETLERI[panel.bag_tipi] ?? panel.bag_tipi} • Kod:{' '}
                  {panel.panel_kodu}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onKapat}>
              <Text style={styles.modalKapat}>Kapat</Text>
            </TouchableOpacity>
          </View>

          {yildizKatilimciKorumasi ? (
            <View style={styles.yildizBilgiSeridi}>
              <Text style={styles.yildizBilgiYazi}>
                Yıldız Panel koruması aktif: diğer üyeler gizlidir, yalnızca
                yönetimle iletişim kurabilirsin.
              </Text>
            </View>
          ) : null}

          {yukleniyor ? (
            <View style={styles.uyeYuklemeSatir}>
              <ActivityIndicator size="small" color="#38BDF8" />
              <Text style={styles.panelEtiket}>Üye listesi yükleniyor...</Text>
            </View>
          ) : hata ? (
            <Text style={styles.hataYazi}>{hata}</Text>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {uyeler.length === 0 ? (
                <View style={styles.bilgiSeridi}>
                  <Text style={styles.bilgiSeridiYazi}>
                    Görüntülenecek üye kaydı bulunamadı.
                  </Text>
                </View>
              ) : (
                uyeler.map((uye) => {
                  const etiket =
                    birimEtiketiTemizle(uye.sapka_etiketi) ||
                    (panel
                      ? panelKisiEtiketiBul(
                          panel.id,
                          uye.kullanici_id,
                          panelEtiketleri
                        )
                      : '');
                  const yoneticiMi =
                    uye.rol === 'sahip' ||
                    uye.rol === 'yonetici' ||
                    uye.rol === 'ortak';

                  return (
                    <View key={uye.kullanici_id} style={styles.uyeSatir}>
                      <View style={styles.uyeSol}>
                        <Text style={styles.uyeAdYazi}>
                          {uye.ad_soyad || 'Üye'}
                          {uye.ben_mi ? ' (Ben)' : ''}
                          {etiket ? (
                            <Text style={styles.uyeEtiketYazi}>
                              {` • ${etiket}`}
                            </Text>
                          ) : null}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.rolRozet,
                          yoneticiMi && styles.yoneticiRolRozet,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rolRozetYazi,
                            yoneticiMi && styles.yoneticiRolRozetYazi,
                          ]}
                        >
                          {rolEtiketiBul(uye.rol)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
