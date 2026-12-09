import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  panelKopruleriniGetir,
  panelKoprusuTalepEt,
  panelKoprusuYanitla,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  KOPRU_TIPI_ETIKETLERI,
  KopruTipi,
  PanelGorunumu,
  PanelKoprusu,
} from '../types';
import { panelYetkisiVarMi } from '../config/panelYetkiMatrisi';
import { kullaniciDostuHataMesaji } from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelKopruleriModaliProps {
  panel: PanelGorunumu | null;
  tumPaneller: PanelGorunumu[];
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onBilgiNotu: (mesaj: string) => void;
}

const KOPRU_TIPI_SECENEKLERI: {
  deger: KopruTipi;
  etiket: string;
  aciklama: string;
}[] = [
  {
    deger: 'hiyerarsik',
    etiket: 'Hiyerarşik',
    aciklama: 'Üst panel, bağlı alt birimin özet ve kasasını birleşik izleyebilir.',
  },
  {
    deger: 'operasyonel',
    etiket: 'Operasyonel',
    aciklama: 'İki birim birbirine iş kartı ve teslimat akışı gönderebilir; kasalar ayrı kalır.',
  },
  {
    deger: 'paylasimli',
    etiket: 'Paylaşımlı',
    aciklama: 'Seçili ekipler ortak operasyon kartlarında birlikte çalışır; kasalar ayrı kalır.',
  },
];

export function PanelKopruleriModali({
  panel,
  tumPaneller,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onBilgiNotu,
}: PanelKopruleriModaliProps) {
  const [kopruler, setKopruler] = useState<PanelKoprusu[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [islemdekiId, setIslemdekiId] = useState<string | null>(null);
  const [hata, setHata] = useState('');

  const [seciliHedefId, setSeciliHedefId] = useState('');
  const [seciliTip, setSeciliTip] = useState<KopruTipi>('operasyonel');
  const [aciklama, setAciklama] = useState('');
  const [talepGonderiliyor, setTalepGonderiliyor] = useState(false);

  const yoneticiMi = Boolean(panel && panelYetkisiVarMi(panel, 'panel_ayar'));
  const guvenliPaneller = useMemo(() => tumPaneller ?? [], [tumPaneller]);

  const digerPaneller = useMemo(() => {
    if (!panel) return [];
    const mesgulPanelIdleri = new Set<string>();
    for (const k of kopruler) {
      if (k.durum === 'aktif' || k.durum === 'beklemede') {
        if (k.kaynakPanelId !== panel.id) mesgulPanelIdleri.add(k.kaynakPanelId);
        if (k.hedefPanelId !== panel.id) mesgulPanelIdleri.add(k.hedefPanelId);
      }
    }
    return guvenliPaneller.filter(
      (p) =>
        p.id !== panel.id &&
        p.tip !== 'kisisel' &&
        !mesgulPanelIdleri.has(p.id)
    );
  }, [panel, guvenliPaneller, kopruler]);

  const panelAdHaritasi = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of guvenliPaneller) {
      map[p.id] = p.ad || 'Panel';
    }
    return map;
  }, [guvenliPaneller]);

  const kopruleriYukle = useCallback(async (panelId: string) => {
    setYukleniyor(true);
    setHata('');
    try {
      const liste = await panelKopruleriniGetir(panelId);
      setKopruler(liste);
    } catch (e: unknown) {
      setKopruler([]);
      setHata(kullaniciDostuHataMesaji(e, 'Panel köprüleri yüklenemedi.'));
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!panel) {
      setKopruler([]);
      setHata('');
      setSeciliHedefId('');
      setSeciliTip('operasyonel');
      setAciklama('');
      setIslemdekiId(null);
      return;
    }
    setSeciliHedefId(digerPaneller[0]?.id ?? '');
    setSeciliTip('operasyonel');
    setAciklama('');
    void kopruleriYukle(panel.id);
  }, [panel, kopruleriYukle]);

  useEffect(() => {
    if (!panel) return;
    if (!seciliHedefId || !digerPaneller.some((p) => p.id === seciliHedefId)) {
      setSeciliHedefId(digerPaneller[0]?.id ?? '');
    }
  }, [panel, digerPaneller, seciliHedefId]);

  const karsiPanelAdiBul = (kopru: PanelKoprusu): string => {
    if (!panel) return 'Bağlı Panel';
    const karsiId =
      kopru.kaynakPanelId === panel.id
        ? kopru.hedefPanelId
        : kopru.kaynakPanelId;
    if (!karsiId) return 'Bağlı Panel';
    return panelAdHaritasi[karsiId] ?? `Panel (${karsiId.slice(0, 6)})`;
  };

  const aktifKopruler = useMemo(
    () => kopruler.filter((k) => k.durum === 'aktif'),
    [kopruler]
  );

  const gelenTalepler = useMemo(
    () =>
      panel
        ? kopruler.filter(
            (k) => k.durum === 'beklemede' && k.hedefPanelId === panel.id
          )
        : [],
    [kopruler, panel]
  );

  const gidenTalepler = useMemo(
    () =>
      panel
        ? kopruler.filter(
            (k) => k.durum === 'beklemede' && k.kaynakPanelId === panel.id
          )
        : [],
    [kopruler, panel]
  );

  const karariIsle = async (
    kopru: PanelKoprusu,
    karar: 'aktif' | 'reddedildi' | 'sonlandirildi'
  ) => {
    if (!panel || islemdekiId) return;
    setIslemdekiId(kopru.id);
    setHata('');
    try {
      await panelKoprusuYanitla(kopru.id, karar);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const karsiAd = karsiPanelAdiBul(kopru);
      if (karar === 'aktif') {
        onBilgiNotu(`"${karsiAd}" ile köprü onaylandı.`);
      } else if (karar === 'reddedildi') {
        onBilgiNotu(`"${karsiAd}" köprü talebi reddedildi.`);
      } else {
        onBilgiNotu(`"${karsiAd}" ile köprü sonlandırıldı.`);
      }
      await kopruleriYukle(panel.id);
    } catch (e: unknown) {
      setHata(kullaniciDostuHataMesaji(e, 'Köprü işlemi tamamlanamadı.'));
    } finally {
      setIslemdekiId(null);
    }
  };

  const kopruTalebiGonder = async () => {
    if (!panel || !seciliHedefId || talepGonderiliyor) return;
    setTalepGonderiliyor(true);
    setHata('');
    try {
      const sonuc: any = await panelKoprusuTalepEt(
        panel.id,
        seciliHedefId,
        seciliTip,
        aciklama
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const hedefPanel = digerPaneller.find((p) => p.id === seciliHedefId);
      const hedefAd = hedefPanel?.ad ?? 'Hedef Panel';
      onBilgiNotu(
        `"${hedefAd}" paneline köprü talebi gönderildi. Karşı panel onayı bekleniyor.`
      );
      setAciklama('');
      await kopruleriYukle(panel.id);
    } catch (e: unknown) {
      setHata(kullaniciDostuHataMesaji(e, 'Köprü talebi gönderilemedi.'));
    } finally {
      setTalepGonderiliyor(false);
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
            {panel?.ad ?? 'Panel'} — Bağlı Paneller
          </Text>
          <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
            Paneller arası hiyerarşik, operasyonel ve paylaşımlı köprüler
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {yukleniyor ? (
        <View style={styles.uyeYuklemeSatir}>
          <ActivityIndicator size="small" color={tema.vurgu} />
          <Text style={styles.panelEtiket}>Köprüler yükleniyor...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 20, gap: 14 }}
        >
          {hata ? <Text style={styles.hataYazi}>{hata}</Text> : null}

          {/* Gelen Talepler */}
          {gelenTalepler.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.alanEtiketi}>
                Gelen Talepler ({gelenTalepler.length})
              </Text>
              {gelenTalepler.map((kopru) => {
                const mesgul = islemdekiId === kopru.id;
                return (
                  <View
                    key={kopru.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: tema.uyari,
                      backgroundColor: tema.uyariYumusak,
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
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                        numberOfLines={1}
                      >
                        {karsiPanelAdiBul(kopru)}
                      </Text>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: tema.kart,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '700',
                            color: tema.uyari,
                          }}
                        >
                          {KOPRU_TIPI_ETIKETLERI[kopru.kopruTipi] ??
                            kopru.kopruTipi}
                        </Text>
                      </View>
                    </View>
                    {kopru.aciklama ? (
                      <Text
                        style={{
                          fontSize: 12,
                          color: tema.ikincilMetin,
                        }}
                      >
                        {kopru.aciklama}
                      </Text>
                    ) : null}
                    {yoneticiMi ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          style={[
                            styles.ikincilButon,
                            { flex: 1, paddingVertical: 8 },
                            mesgul && { opacity: 0.6 },
                          ]}
                          disabled={mesgul}
                          onPress={() => void karariIsle(kopru, 'reddedildi')}
                        >
                          <Text style={styles.ikincilButonYazi}>Reddet</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.monokromHapButon,
                            { flex: 1, paddingVertical: 8 },
                            mesgul && { opacity: 0.6 },
                          ]}
                          disabled={mesgul}
                          onPress={() => void karariIsle(kopru, 'aktif')}
                        >
                          <Text style={styles.monokromHapButonYazi}>
                            Onayla
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Aktif Köprüler */}
          <View style={{ gap: 8 }}>
            <Text style={styles.alanEtiketi}>
              Aktif Köprüler ({aktifKopruler.length})
            </Text>
            {aktifKopruler.length === 0 ? (
              <View style={styles.bilgiSeridi}>
                <Ionicons
                  name="git-network-outline"
                  size={16}
                  color={tema.ikincilMetin}
                />
                <Text style={styles.bilgiSeridiYazi}>
                  Bu panelde henüz aktif köprü bulunmuyor.
                </Text>
              </View>
            ) : (
              aktifKopruler.map((kopru) => {
                const mesgul = islemdekiId === kopru.id;
                return (
                  <View
                    key={kopru.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingHorizontal: 13,
                      paddingVertical: 11,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                      backgroundColor: tema.ikincilYuzey,
                    }}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: tema.metin,
                          }}
                          numberOfLines={1}
                        >
                          {karsiPanelAdiBul(kopru)}
                        </Text>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2.5,
                            borderRadius: 999,
                            backgroundColor: tema.vurguYumusak,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '700',
                              color: tema.vurgu,
                            }}
                          >
                            {KOPRU_TIPI_ETIKETLERI[kopru.kopruTipi] ??
                              kopru.kopruTipi}
                          </Text>
                        </View>
                      </View>
                      {kopru.aciklama ? (
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: tema.ikincilMetin,
                          }}
                          numberOfLines={2}
                        >
                          {kopru.aciklama}
                        </Text>
                      ) : null}
                    </View>

                    {yoneticiMi ? (
                      <TouchableOpacity
                        disabled={mesgul}
                        onPress={() => void karariIsle(kopru, 'sonlandirildi')}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: tema.hata,
                          backgroundColor: tema.hataYumusak,
                          opacity: mesgul ? 0.6 : 1,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: tema.hata,
                          }}
                        >
                          Bağı Kes
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })
            )}

            {gidenTalepler.length > 0 ? (
              <Text style={styles.panelEtiket}>
                Onay bekleyen {gidenTalepler.length} giden talep var.
              </Text>
            ) : null}
          </View>

          {/* Yeni Köprü Kur */}
          {yoneticiMi ? (
            <View
              style={{
                padding: 13,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                gap: 8,
              }}
            >
              <Text style={[styles.kartBaslik, { fontSize: 14 }]}>
                Yeni Köprü Kur
              </Text>

              {digerPaneller.length === 0 ? (
                <Text style={styles.panelEtiket}>
                  Yeni köprü kurabileceğin uygun başka bir kurumsal panel bulunmuyor.
                </Text>
              ) : (
                <>
                  <Text style={styles.alanEtiketi}>Hedef Panel</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    overScrollMode="never"
                    contentContainerStyle={{ gap: 7 }}
                  >
                    {digerPaneller.map((hedef) => {
                      const secili = seciliHedefId === hedef.id;
                      return (
                        <TouchableOpacity
                          key={hedef.id}
                          style={[
                            styles.filtreHap,
                            secili && styles.aktifFiltreHap,
                          ]}
                          onPress={() => setSeciliHedefId(hedef.id)}
                        >
                          <Text
                            style={[
                              styles.filtreYazi,
                              secili && styles.aktifFiltreYazi,
                            ]}
                          >
                            {hedef.ad}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.alanEtiketi}>Köprü Tipi</Text>
                  <View style={styles.filtreSatir}>
                    {KOPRU_TIPI_SECENEKLERI.map((tip) => {
                      const secili = seciliTip === tip.deger;
                      return (
                        <TouchableOpacity
                          key={tip.deger}
                          style={[
                            styles.filtreHap,
                            secili && styles.aktifFiltreHap,
                          ]}
                          onPress={() => setSeciliTip(tip.deger)}
                        >
                          <Text
                            style={[
                              styles.filtreYazi,
                              secili && styles.aktifFiltreYazi,
                            ]}
                          >
                            {tip.etiket}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      lineHeight: 17,
                      color: tema.ikincilMetin,
                    }}
                  >
                    {KOPRU_TIPI_SECENEKLERI.find((t) => t.deger === seciliTip)
                      ?.aciklama ?? ''}
                  </Text>

                  <TextInput
                    style={[styles.girdi, { marginBottom: 2 }]}
                    value={aciklama}
                    onChangeText={setAciklama}
                    placeholder="Kısa açıklama (isteğe bağlı)..."
                    placeholderTextColor={tema.placeholder}
                    maxLength={120}
                  />

                  <TouchableOpacity
                    style={[
                      styles.anaButon,
                      { marginTop: 2 },
                      (!seciliHedefId || talepGonderiliyor) && { opacity: 0.6 },
                    ]}
                    disabled={!seciliHedefId || talepGonderiliyor}
                    onPress={() => void kopruTalebiGonder()}
                  >
                    {talepGonderiliyor ? (
                      <ActivityIndicator
                        size="small"
                        color={tema.monokromButonYazi}
                      />
                    ) : (
                      <Ionicons
                        name="git-network-outline"
                        size={17}
                        color={tema.monokromButonYazi}
                      />
                    )}
                    <Text style={styles.anaButonYazi}>
                      {talepGonderiliyor
                        ? 'Gönderiliyor...'
                        : 'Köprü Talebi Gönder'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      )}
    </BottomSheetKapsayici>
  );
}
