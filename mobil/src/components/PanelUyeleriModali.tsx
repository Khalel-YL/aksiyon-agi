import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  panelUyeleriniGetirRpc,
  uyeUnvanGuncelle,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  BAG_TIPI_ETIKETLERI,
  PanelGorunumu,
  PanelUyesi,
  UNVAN_RENK_PALETI,
  UnvanRengi,
} from '../types';
import {
  birimEtiketiTemizle,
  kullaniciDostuHataMesaji,
  panelKisiEtiketiBul,
  panelYoneticiMi,
  rolEtiketiBul,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelUyeleriModaliProps {
  panel: PanelGorunumu | null;
  panelEtiketleri: Record<string, string>;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
}

const RENK_ANAHTARLARI: UnvanRengi[] = [
  'slate',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
];

function gecerliUnvanRengiBul(renk?: string | null): UnvanRengi {
  if (renk && renk in UNVAN_RENK_PALETI) {
    return renk as UnvanRengi;
  }
  return 'slate';
}

export function PanelUyeleriModali({
  panel,
  panelEtiketleri,
  tema,
  styles,
  blurTargetRef,
  onKapat,
}: PanelUyeleriModaliProps) {
  const [uyeler, setUyeler] = useState<PanelUyesi[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');

  const [duzenlenenUyeId, setDuzenlenenUyeId] = useState<string | null>(null);
  const [unvanGirdisi, setUnvanGirdisi] = useState('');
  const [seciliRenk, setSeciliRenk] = useState<UnvanRengi>('blue');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [kayitHatasi, setKayitHatasi] = useState('');

  useEffect(() => {
    if (!panel) {
      setUyeler([]);
      setHata('');
      setDuzenlenenUyeId(null);
      setKayitHatasi('');
      return;
    }

    let iptalEdildi = false;
    setYukleniyor(true);
    setHata('');
    setDuzenlenenUyeId(null);
    setKayitHatasi('');

    panelUyeleriniGetirRpc(panel.id)
      .then((liste) => {
        if (!iptalEdildi) {
          setUyeler(Array.isArray(liste) ? liste : []);
        }
      })
      .catch((e: unknown) => {
        if (!iptalEdildi) {
          setUyeler([]);
          setHata(kullaniciDostuHataMesaji(e, 'Üyeler alınamadı.'));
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

  const yoneticiYetkiliMi = Boolean(panel && panelYoneticiMi(panel.rol));
  const yildizKatilimciKorumasi =
    panel?.bag_tipi === 'yildiz_panel' &&
    (panel.rol === 'katilimci' || panel.rol === 'uye');

  const unvanDuzenlemeyiAc = (uye: PanelUyesi) => {
    if (duzenlenenUyeId === uye.kullanici_id) {
      setDuzenlenenUyeId(null);
      setKayitHatasi('');
      return;
    }
    setDuzenlenenUyeId(uye.kullanici_id);
    setUnvanGirdisi(uye.ozel_unvan?.trim() ?? '');
    setSeciliRenk(gecerliUnvanRengiBul(uye.unvan_rengi));
    setKayitHatasi('');
  };

  const unvaniKaydet = async (uye: PanelUyesi, temizle = false) => {
    if (!panel || kaydediliyor) return;
    setKaydediliyor(true);
    setKayitHatasi('');
    const yeniUnvan = temizle ? null : unvanGirdisi.trim() || null;

    try {
      await uyeUnvanGuncelle(
        panel.id,
        uye.kullanici_id,
        yeniUnvan,
        seciliRenk
      );
      setUyeler((onceki) =>
        onceki.map((item) =>
          item.kullanici_id === uye.kullanici_id
            ? {
                ...item,
                ozel_unvan: yeniUnvan,
                unvan_rengi: seciliRenk,
              }
            : item
        )
      );
      setDuzenlenenUyeId(null);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: unknown) {
      setKayitHatasi(
        kullaniciDostuHataMesaji(e, 'Özel unvan güncellenemedi.')
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(panel)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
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
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {yildizKatilimciKorumasi ? (
        <View style={styles.yildizBilgiSeridi}>
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={tema.uyari}
          />
          <Text style={styles.yildizBilgiYazi}>
            Yıldız Panel koruması aktif: diğer üyeler gizlidir, yalnızca
            yönetimle iletişim kurabilirsin.
          </Text>
        </View>
      ) : null}

      {yukleniyor ? (
        <View style={styles.uyeYuklemeSatir}>
          <ActivityIndicator size="small" color={tema.vurgu} />
          <Text style={styles.panelEtiket}>Üye listesi yükleniyor...</Text>
        </View>
      ) : hata ? (
        <Text style={styles.hataYazi}>{hata}</Text>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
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
                uye.rol === 'yedek_sahip' ||
                uye.rol === 'yonetici' ||
                uye.rol === 'ortak';
              const unvanMetni = uye.ozel_unvan?.trim() ?? '';
              const unvanRenkAnahtari = gecerliUnvanRengiBul(uye.unvan_rengi);
              const unvanRenk = UNVAN_RENK_PALETI[unvanRenkAnahtari];
              const duzenleniyorMu = duzenlenenUyeId === uye.kullanici_id;

              return (
                <View key={uye.kullanici_id}>
                  <View style={styles.uyeSatir}>
                    <View style={styles.uyeSol}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <Text style={styles.uyeAdYazi}>
                          {uye.ad_soyad || 'Üye'}
                          {uye.ben_mi ? ' (Ben)' : ''}
                        </Text>
                        {unvanMetni ? (
                          <View
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 2.5,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: unvanRenk.kenarlik,
                              backgroundColor: unvanRenk.arkaPlan,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '700',
                                color: unvanRenk.yazi,
                              }}
                            >
                              {unvanMetni}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {etiket ? (
                        <Text style={[styles.uyeEtiketYazi, { marginTop: 2 }]}>
                          {etiket}
                        </Text>
                      ) : null}
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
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

                      {yoneticiYetkiliMi ? (
                        <TouchableOpacity
                          onPress={() => unvanDuzenlemeyiAc(uye)}
                          activeOpacity={0.8}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 1,
                            borderColor: duzenleniyorMu
                              ? tema.vurgu
                              : tema.sinir,
                            backgroundColor: tema.ikincilYuzey,
                          }}
                        >
                          <Ionicons
                            name="pricetag-outline"
                            size={14}
                            color={
                              duzenleniyorMu ? tema.vurgu : tema.ikincilMetin
                            }
                          />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  {duzenleniyorMu ? (
                    <View
                      style={{
                        padding: 12,
                        marginBottom: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: tema.sinir,
                        backgroundColor: tema.ikincilYuzey,
                        gap: 8,
                      }}
                    >
                      <Text style={styles.alanEtiketi}>
                        Özel Unvan (Örn: Vardiya Amiri, Personel Müdürü)
                      </Text>
                      <TextInput
                        style={[styles.girdi, { marginBottom: 2 }]}
                        value={unvanGirdisi}
                        onChangeText={(m) => {
                          setUnvanGirdisi(m);
                          if (kayitHatasi) setKayitHatasi('');
                        }}
                        placeholder="Özel unvan yazın..."
                        placeholderTextColor={tema.placeholder}
                        maxLength={32}
                      />

                      <Text style={[styles.alanEtiketi, { marginTop: 2 }]}>
                        Rozet Rengi
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        {RENK_ANAHTARLARI.map((renkKey) => {
                          const palet = UNVAN_RENK_PALETI[renkKey];
                          const secili = seciliRenk === renkKey;
                          return (
                            <TouchableOpacity
                              key={renkKey}
                              onPress={() => setSeciliRenk(renkKey)}
                              activeOpacity={0.85}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 999,
                                borderWidth: secili ? 1.5 : 1,
                                borderColor: secili
                                  ? palet.yazi
                                  : palet.kenarlik,
                                backgroundColor: palet.arkaPlan,
                              }}
                            >
                              <View
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 4,
                                  backgroundColor: palet.yazi,
                                }}
                              />
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '700',
                                  color: palet.yazi,
                                }}
                              >
                                {palet.etiket}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {kayitHatasi ? (
                        <Text style={styles.hataYazi}>{kayitHatasi}</Text>
                      ) : null}

                      <View
                        style={{
                          flexDirection: 'row',
                          gap: 8,
                          marginTop: 4,
                        }}
                      >
                        {uye.ozel_unvan ? (
                          <TouchableOpacity
                            style={[
                              styles.ikincilButon,
                              { paddingHorizontal: 12, paddingVertical: 8 },
                            ]}
                            disabled={kaydediliyor}
                            onPress={() => void unvaniKaydet(uye, true)}
                          >
                            <Text style={styles.ikincilButonYazi}>
                              Kaldır
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          style={[
                            styles.ikincilButon,
                            { flex: 1, paddingVertical: 8 },
                          ]}
                          disabled={kaydediliyor}
                          onPress={() => setDuzenlenenUyeId(null)}
                        >
                          <Text style={styles.ikincilButonYazi}>İptal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.monokromHapButon,
                            { flex: 1, paddingVertical: 8 },
                            kaydediliyor && { opacity: 0.6 },
                          ]}
                          disabled={kaydediliyor}
                          onPress={() => void unvaniKaydet(uye, false)}
                        >
                          <Text style={styles.monokromHapButonYazi}>
                            {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </BottomSheetKapsayici>
  );
}
