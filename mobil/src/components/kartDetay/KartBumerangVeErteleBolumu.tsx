import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  kartHatirlatmaErtele,
  kartSonrakiTakipGuncelle,
} from '../../services/veriServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { KartKaydi } from '../../types';
import { kullaniciDostuHataMesaji, tarihSaatBicimle } from '../../utils/helpers';
import { BumerangTakipSecici, gunSonrasiTarihIso } from '../yeniKart/BumerangTakipSecici';

interface KartBumerangVeErteleBolumuProps {
  kart: KartKaydi;
  kapaliMi: boolean;
  denetciMi: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  onVarlikKarnesiAc?: (etiket: string) => void;
  onBumerangYeniKartAc?: (kart: KartKaydi) => void;
  onGuncellendi?: () => void;
}

export function KartBumerangVeErteleBolumu({
  kart,
  kapaliMi,
  denetciMi,
  tema,
  styles,
  onVarlikKarnesiAc,
  onBumerangYeniKartAc,
  onGuncellendi,
}: KartBumerangVeErteleBolumuProps) {
  const [ertelemeYukleniyor, setErtelemeYukleniyor] = useState(false);
  const [bumerangAcik, setBumerangAcik] = useState(
    Boolean(kart.sonraki_takip_tarihi && kart.sonraki_takip_durumu !== 'yeni_kart_acildi')
  );
  const [takipGun, setTakipGun] = useState<number | null>(null);
  const [ozelTarih, setOzelTarih] = useState('');
  const [takipNotu, setTakipNotu] = useState(kart.sonraki_takip_notu ?? '');
  const [takipYukleniyor, setTakipYukleniyor] = useState(false);
  const [mesaj, setMesaj] = useState('');

  useEffect(() => {
    setTakipGun(null);
    setOzelTarih(
      kart.sonraki_takip_tarihi ? kart.sonraki_takip_tarihi.slice(0, 10) : ''
    );
    setTakipNotu(kart.sonraki_takip_notu ?? '');
    setBumerangAcik(
      Boolean(kart.sonraki_takip_tarihi && kart.sonraki_takip_durumu !== 'yeni_kart_acildi')
    );
    setMesaj('');
  }, [kart.id, kart.sonraki_takip_tarihi, kart.sonraki_takip_notu, kart.sonraki_takip_durumu]);

  const ertele = async (saatSonra: number | 'yarin_sabah' | null) => {
    if (denetciMi || ertelemeYukleniyor) return;
    setErtelemeYukleniyor(true);
    setMesaj('');
    try {
      let hedefIso: string | null = null;
      if (saatSonra === 'yarin_sabah') {
        const yarin = new Date(Date.now() + 24 * 3600000);
        yarin.setHours(9, 0, 0, 0);
        hedefIso = yarin.toISOString();
      } else if (typeof saatSonra === 'number') {
        hedefIso = new Date(Date.now() + saatSonra * 3600000).toISOString();
      }
      await kartHatirlatmaErtele(kart.id, hedefIso);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMesaj(hedefIso ? 'Hatırlatma zamanı kuruldu.' : 'Hatırlatma temizlendi.');
      onGuncellendi?.();
    } catch (e: unknown) {
      setMesaj(kullaniciDostuHataMesaji(e, 'Hatırlatma güncellenemedi.'));
    } finally {
      setErtelemeYukleniyor(false);
    }
  };

  const bumerangKaydet = async () => {
    if (denetciMi || takipYukleniyor) return;
    const hedefIso = takipGun
      ? gunSonrasiTarihIso(takipGun)
      : /^\d{4}-\d{2}-\d{2}$/.test(ozelTarih.trim())
      ? `${ozelTarih.trim()}T09:00:00+03:00`
      : null;

    setTakipYukleniyor(true);
    setMesaj('');
    try {
      await kartSonrakiTakipGuncelle(
        kart.id,
        hedefIso,
        takipNotu.trim() || null,
        hedefIso ? 'planlandi' : 'yok'
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMesaj(hedefIso ? 'Sonraki takip planlandı.' : 'Sonraki takip kaldırıldı.');
      onGuncellendi?.();
    } catch (e: unknown) {
      setMesaj(kullaniciDostuHataMesaji(e, 'Takip kaydedilemedi.'));
    } finally {
      setTakipYukleniyor(false);
    }
  };

  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      {/* Varlık / Plaka Karnesi Rozeti */}
      {kart.varlik_etiketi ? (
        <TouchableOpacity
          activeOpacity={0.84}
          onPress={() => onVarlikKarnesiAc?.(kart.varlik_etiketi!)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tema.vurgu,
            backgroundColor: tema.vurguYumusak,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="pricetag-outline" size={16} color={tema.vurgu} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: tema.vurgu }}>
                {kart.varlik_etiketi}
              </Text>
              <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                Varlık Karnesi: geçmiş ve açık tüm kartları gör
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={16} color={tema.vurgu} />
        </TouchableOpacity>
      ) : null}

      {/* Açık Kartta Hızlı Hatırlat / Ertele */}
      {!kapaliMi && !denetciMi ? (
        <View
          style={{
            padding: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="alarm-outline" size={15} color={tema.metin} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
                Bana Hatırlat / Ertele
              </Text>
            </View>
            {kart.erteleme_hatirlatma_tarihi ? (
              <Text style={{ fontSize: 11, color: tema.vurgu, fontWeight: '600' }}>
                {tarihSaatBicimle(kart.erteleme_hatirlatma_tarihi)}
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <TouchableOpacity
              disabled={ertelemeYukleniyor}
              onPress={() => void ertele(1)}
              style={[styles.filtreHap, { paddingVertical: 6, paddingHorizontal: 10 }]}
            >
              <Text style={[styles.filtreYazi, { fontSize: 11.5 }]}>1 Saat</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={ertelemeYukleniyor}
              onPress={() => void ertele('yarin_sabah')}
              style={[styles.filtreHap, { paddingVertical: 6, paddingHorizontal: 10 }]}
            >
              <Text style={[styles.filtreYazi, { fontSize: 11.5 }]}>Yarın 09:00</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={ertelemeYukleniyor}
              onPress={() => void ertele(72)}
              style={[styles.filtreHap, { paddingVertical: 6, paddingHorizontal: 10 }]}
            >
              <Text style={[styles.filtreYazi, { fontSize: 11.5 }]}>3 Gün Sonra</Text>
            </TouchableOpacity>
            {kart.erteleme_hatirlatma_tarihi ? (
              <TouchableOpacity
                disabled={ertelemeYukleniyor}
                onPress={() => void ertele(null)}
                style={[styles.filtreHap, { paddingVertical: 6, paddingHorizontal: 10 }]}
              >
                <Text style={[styles.filtreYazi, { fontSize: 11.5 }]}>Temizle</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Bumerang Sonraki Takip */}
      {!denetciMi && !kapaliMi ? (
        <View style={{ gap: 8 }}>
          {!bumerangAcik ? (
            <TouchableOpacity
              onPress={() => setBumerangAcik(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
              }}
            >
              <Ionicons name="repeat-outline" size={15} color={tema.vurgu} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
                Sonraki Kontrol Tarihi Kur
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ gap: 8 }}>
              <BumerangTakipSecici
                takipGun={takipGun}
                ozelTarih={ozelTarih}
                takipNotu={takipNotu}
                onSec={(g, o) => {
                  setTakipGun(g);
                  if (o !== undefined) setOzelTarih(o);
                }}
                onNotDegis={setTakipNotu}
                tema={tema}
                styles={styles}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  disabled={takipYukleniyor}
                  onPress={() => void bumerangKaydet()}
                  style={[styles.monokromHapButon, { flex: 1, paddingVertical: 9 }]}
                >
                  <Text style={styles.monokromHapButonYazi}>
                    {takipYukleniyor ? 'Kaydediliyor...' : 'Takip Tarihini Kaydet'}
                  </Text>
                </TouchableOpacity>
                {(kart.sonraki_takip_durumu === 'planlandi' ||
                  kart.sonraki_takip_durumu === 'hatirlatildi') &&
                onBumerangYeniKartAc ? (
                  <TouchableOpacity
                    onPress={() => onBumerangYeniKartAc(kart)}
                    style={[
                      styles.filtreHap,
                      styles.aktifFiltreHap,
                      { paddingVertical: 9, paddingHorizontal: 12 },
                    ]}
                  >
                    <Text style={[styles.filtreYazi, styles.aktifFiltreYazi]}>
                      Yeni Takip Kartı Aç
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        </View>
      ) : null}

      {mesaj ? (
        <Text style={{ fontSize: 12, fontWeight: '600', color: tema.vurgu }}>
          {mesaj}
        </Text>
      ) : null}
    </View>
  );
}
