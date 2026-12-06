import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { Tema } from '../theme';
import { HazirKartEki, KartEkTipi, SansurKutusu, SansurStili } from '../types';
import { HazirlananGorsel, kaliciSansurUygula } from '../utils/kvkkGorsel';

interface KvkkGorselModaliProps {
  acikMi: boolean;
  gorsel: HazirlananGorsel | null;
  ekTipi: KartEkTipi;
  varsayilanSaklamaGun?: number;
  tema: Tema;
  modalOlmadan?: boolean;
  onKapat: () => void;
  onHazirlandi: (hazirEk: HazirKartEki) => void;
}

const SAKLAMA_SECENEKLERI = [
  { etiket: '30 Gün', gun: 30 },
  { etiket: '90 Gün', gun: 90 },
  { etiket: '1 Yıl', gun: 365 },
];

export function KvkkGorselModali({
  acikMi,
  gorsel,
  ekTipi,
  varsayilanSaklamaGun = 90,
  tema,
  modalOlmadan = false,
  onKapat,
  onHazirlandi,
}: KvkkGorselModaliProps) {
  const [kutular, setKutular] = useState<SansurKutusu[]>([]);
  const [aktifKutu, setAktifKutu] = useState<SansurKutusu | null>(null);
  const [stil, setStil] = useState<SansurStili>('mozaik');
  const [saklamaGun, setSaklamaGun] = useState<number>(varsayilanSaklamaGun);
  const [kvkkOnayli, setKvkkOnayli] = useState(false);
  const [isleniyor, setIsleniyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');
  const [alanBoyutu, setAlanBoyutu] = useState({ width: 0, height: 0 });

  const baslangicRef = useRef<{ x: number; y: number } | null>(null);
  const aktifKutuRef = useRef<SansurKutusu | null>(null);
  const tuvalBoyutuRef = useRef({ width: 1, height: 1 });

  useEffect(() => {
    if (acikMi) {
      setKutular([]);
      setAktifKutu(null);
      setStil('mozaik');
      setSaklamaGun(varsayilanSaklamaGun || 90);
      setKvkkOnayli(false);
      setIsleniyor(false);
      setHataMesaji('');
    }
  }, [acikMi, gorsel?.uri, varsayilanSaklamaGun]);

  const tuvalBoyutu = useMemo(() => {
    if (!gorsel || alanBoyutu.width <= 0 || alanBoyutu.height <= 0) {
      return { width: 280, height: 280 };
    }
    const oran = gorsel.width / Math.max(1, gorsel.height);
    let genislik = alanBoyutu.width;
    let yukseklik = genislik / oran;
    if (yukseklik > alanBoyutu.height) {
      yukseklik = alanBoyutu.height;
      genislik = yukseklik * oran;
    }
    return {
      width: Math.max(80, Math.round(genislik)),
      height: Math.max(80, Math.round(yukseklik)),
    };
  }, [gorsel, alanBoyutu]);

  useEffect(() => {
    tuvalBoyutuRef.current = tuvalBoyutu;
  }, [tuvalBoyutu]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const { width, height } = tuvalBoyutuRef.current;
        const nx = Math.max(0, Math.min(1, locationX / Math.max(1, width)));
        const ny = Math.max(0, Math.min(1, locationY / Math.max(1, height)));
        baslangicRef.current = { x: nx, y: ny };
        const yeni: SansurKutusu = { x: nx, y: ny, width: 0, height: 0 };
        aktifKutuRef.current = yeni;
        setAktifKutu(yeni);
      },
      onPanResponderMove: (evt) => {
        if (!baslangicRef.current) return;
        const { locationX, locationY } = evt.nativeEvent;
        const { width, height } = tuvalBoyutuRef.current;
        const nx = Math.max(0, Math.min(1, locationX / Math.max(1, width)));
        const ny = Math.max(0, Math.min(1, locationY / Math.max(1, height)));
        const b = baslangicRef.current;
        const guncel: SansurKutusu = {
          x: Math.min(b.x, nx),
          y: Math.min(b.y, ny),
          width: Math.abs(nx - b.x),
          height: Math.abs(ny - b.y),
        };
        aktifKutuRef.current = guncel;
        setAktifKutu(guncel);
      },
      onPanResponderRelease: () => {
        const biten = aktifKutuRef.current;
        baslangicRef.current = null;
        aktifKutuRef.current = null;
        setAktifKutu(null);
        if (biten && biten.width > 0.015 && biten.height > 0.015) {
          setKutular((onceki) => [...onceki, biten]);
        }
      },
      onPanResponderTerminate: () => {
        baslangicRef.current = null;
        aktifKutuRef.current = null;
        setAktifKutu(null);
      },
    })
  ).current;

  const alanOlculdu = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setAlanBoyutu({ width, height });
    }
  };

  const tamamlaVeHazirla = async () => {
    if (!gorsel || !kvkkOnayli || isleniyor) return;
    setIsleniyor(true);
    setHataMesaji('');
    try {
      await new Promise((r) => setTimeout(r, 20));
      const sonuc = kaliciSansurUygula(gorsel.base64, kutular, stil);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onHazirlandi({
        ekTipi,
        bytes: sonuc.bytes,
        onizlemeBase64: sonuc.base64,
        mimeTipi: 'image/jpeg',
        dosyaBoyutu: sonuc.dosyaBoyutu,
        kvkkOnayli: true,
        sansurUygulandi: kutular.length > 0,
        saklamaGun,
      });
    } catch (hata: any) {
      setHataMesaji(hata?.message ?? 'Görsel sansürlenirken hata oluştu.');
    } finally {
      setIsleniyor(false);
    }
  };

  const cizilenKutular = aktifKutu ? [...kutular, aktifKutu] : kutular;

  const icerik = gorsel ? (
      <SafeAreaView
        style={[
          stiller.kapsayici,
          {
            backgroundColor: tema.zemin,
            paddingTop:
              Platform.OS === 'android'
                ? Math.max(16, (StatusBar.currentHeight ?? 24) + 8)
                : 0,
          },
        ]}
      >
        {/* Üst Başlık ve KVKK Bilgi Bandı */}
        <View style={[stiller.ustBar, { borderBottomColor: tema.sinir }]}>
          <TouchableOpacity onPress={onKapat} style={stiller.kapatBtn}>
            <Ionicons name="close" size={22} color={tema.metin} />
          </TouchableOpacity>
          <View style={stiller.ustBaslikAlani}>
            <Text style={[stiller.ustBaslik, { color: tema.metin }]}>
              KVKK Görsel Editörü
            </Text>
            <Text style={[stiller.ustAltBaslik, { color: tema.ikincilMetin }]}>
              {ekTipi === 'dekont' ? 'Dekont Eki' : 'Fotoğraf / Belge Eki'}
            </Text>
          </View>
          <View style={[stiller.exifRozet, { backgroundColor: tema.ikincilYuzey, borderColor: tema.sinir }]}>
            <Ionicons name="shield-checkmark-outline" size={13} color={tema.basari} />
            <Text style={[stiller.exifRozetMetin, { color: tema.basari }]}>EXIF Temiz</Text>
          </View>
        </View>

        <View style={[stiller.uyariBandi, { backgroundColor: tema.ikincilYuzey, borderColor: tema.sinir }]}>
          <Ionicons name="finger-print-outline" size={16} color={tema.metin} />
          <Text style={[stiller.uyariMetin, { color: tema.metin }]}>
            KVKK Koruması · Şahıs yüzü, plaka ve hassas bilgileri parmağınızla kapatın
          </Text>
        </View>

        {/* Çizim Tuvali */}
        <View style={stiller.tuvalDisAlan} onLayout={alanOlculdu}>
          <View
            style={[
              stiller.tuval,
              {
                width: tuvalBoyutu.width,
                height: tuvalBoyutu.height,
                borderColor: tema.sinir,
              },
            ]}
            {...panResponder.panHandlers}
          >
            <Image
              source={{ uri: gorsel.uri }}
              style={{ width: tuvalBoyutu.width, height: tuvalBoyutu.height }}
              resizeMode="contain"
            />
            {cizilenKutular.map((kutu, indeks) => (
              <View
                key={`sansur-${indeks}`}
                pointerEvents="none"
                style={[
                  stiller.sansurKutusu,
                  {
                    left: `${kutu.x * 100}%`,
                    top: `${kutu.y * 100}%`,
                    width: `${kutu.width * 100}%`,
                    height: `${kutu.height * 100}%`,
                    backgroundColor: stil === 'siyah' ? '#09090B' : '#18181B',
                    borderColor:
                      stil === 'siyah'
                        ? 'rgba(255,255,255,0.32)'
                        : 'rgba(255,255,255,0.55)',
                    overflow: 'hidden',
                  },
                ]}
              >
                {stil === 'mozaik' ? (
                  <Svg
                    width="100%"
                    height="100%"
                    style={StyleSheet.absoluteFill}
                  >
                    <Defs>
                      <Pattern
                        id={`mozaikDama-${indeks}`}
                        width="16"
                        height="16"
                        patternUnits="userSpaceOnUse"
                      >
                        <Rect x="0" y="0" width="8" height="8" fill="#27272A" />
                        <Rect x="8" y="0" width="8" height="8" fill="#3F3F46" />
                        <Rect x="0" y="8" width="8" height="8" fill="#3F3F46" />
                        <Rect x="8" y="8" width="8" height="8" fill="#18181B" />
                      </Pattern>
                    </Defs>
                    <Rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      fill={`url(#mozaikDama-${indeks})`}
                    />
                  </Svg>
                ) : null}
                {stil === 'mozaik' && kutu.width > 0.06 && kutu.height > 0.04 ? (
                  <Text style={stiller.mozaikEtiket}>MOZAİK</Text>
                ) : null}
              </View>
            ))}
          </View>
        </View>

        {/* Alt Araç Çubuğu ve KVKK Onayı */}
        <ScrollView
          style={[stiller.altPanel, { backgroundColor: tema.kart, borderTopColor: tema.sinir }]}
          contentContainerStyle={stiller.altPanelIcerik}
          showsVerticalScrollIndicator={false}
        >
          {/* Stil + Geri Al + Temizle */}
          <View style={stiller.aracSatiri}>
            <View style={stiller.stilGrubu}>
              {(['mozaik', 'siyah'] as SansurStili[]).map((secenek) => {
                const secili = stil === secenek;
                return (
                  <TouchableOpacity
                    key={secenek}
                    onPress={() => setStil(secenek)}
                    style={[
                      stiller.cipBtn,
                      {
                        backgroundColor: secili ? tema.monokromButonZemin : tema.ikincilYuzey,
                        borderColor: secili ? tema.monokromButonZemin : tema.sinir,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        stiller.cipMetin,
                        { color: secili ? tema.monokromButonYazi : tema.metin },
                      ]}
                    >
                      {secenek === 'mozaik' ? 'Mozaik' : 'Siyah Bant'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={stiller.stilGrubu}>
              <TouchableOpacity
                onPress={() => setKutular((o) => o.slice(0, -1))}
                disabled={kutular.length === 0}
                style={[
                  stiller.ikonBtn,
                  {
                    backgroundColor: tema.ikincilYuzey,
                    borderColor: tema.sinir,
                    opacity: kutular.length === 0 ? 0.4 : 1,
                  },
                ]}
              >
                <Ionicons name="arrow-undo-outline" size={16} color={tema.metin} />
                <Text style={[stiller.ikonBtnMetin, { color: tema.metin }]}>Geri Al</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setKutular([])}
                disabled={kutular.length === 0}
                style={[
                  stiller.ikonBtn,
                  {
                    backgroundColor: tema.ikincilYuzey,
                    borderColor: tema.sinir,
                    opacity: kutular.length === 0 ? 0.4 : 1,
                  },
                ]}
              >
                <Ionicons name="trash-outline" size={16} color={tema.hata} />
                <Text style={[stiller.ikonBtnMetin, { color: tema.hata }]}>Temizle</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Saklama Süresi */}
          <View style={stiller.saklamaSatiri}>
            <Text style={[stiller.saklamaEtiket, { color: tema.ikincilMetin }]}>
              Saklama Süresi:
            </Text>
            <View style={stiller.stilGrubu}>
              {SAKLAMA_SECENEKLERI.map((s) => {
                const secili = saklamaGun === s.gun;
                return (
                  <TouchableOpacity
                    key={s.gun}
                    onPress={() => setSaklamaGun(s.gun)}
                    style={[
                      stiller.kucukCip,
                      {
                        backgroundColor: secili ? tema.monokromButonZemin : tema.ikincilYuzey,
                        borderColor: secili ? tema.monokromButonZemin : tema.sinir,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        stiller.kucukCipMetin,
                        { color: secili ? tema.monokromButonYazi : tema.metin },
                      ]}
                    >
                      {s.etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={[stiller.exifNot, { color: tema.ikincilMetin }]}>
            GPS konum & EXIF bilgisi otomatik silinir · {kutular.length} sansür alanı
          </Text>

          {/* Zorunlu KVKK Onayı */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setKvkkOnayli((o) => !o)}
            style={[
              stiller.onayKutusu,
              {
                backgroundColor: tema.ikincilYuzey,
                borderColor: kvkkOnayli ? tema.basari : tema.sinir,
              },
            ]}
          >
            <Switch
              value={kvkkOnayli}
              onValueChange={setKvkkOnayli}
              trackColor={{ false: tema.sinir, true: tema.basari }}
              thumbColor="#FFFFFF"
            />
            <Text style={[stiller.onayMetin, { color: tema.metin }]}>
              Görselde açık şahıs/yüz veya izinsiz kişisel veri bulunmadığını onaylıyorum.
            </Text>
          </TouchableOpacity>

          {hataMesaji ? (
            <Text style={[stiller.hataMetin, { color: tema.hata }]}>
              {hataMesaji}
            </Text>
          ) : null}

          <TouchableOpacity
            onPress={tamamlaVeHazirla}
            disabled={!kvkkOnayli || isleniyor}
            style={[
              stiller.anaButon,
              {
                backgroundColor: kvkkOnayli ? tema.monokromButonZemin : tema.ikincilYuzey,
                opacity: kvkkOnayli && !isleniyor ? 1 : 0.5,
              },
            ]}
          >
            {isleniyor ? (
              <ActivityIndicator size="small" color={tema.monokromButonYazi} />
            ) : (
              <>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={kvkkOnayli ? tema.monokromButonYazi : tema.ikincilMetin}
                />
                <Text
                  style={[
                    stiller.anaButonMetin,
                    { color: kvkkOnayli ? tema.monokromButonYazi : tema.ikincilMetin },
                  ]}
                >
                  KVKK Güvenli Hazırla / Ekle
                </Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
  ) : null;

  if (modalOlmadan) {
    if (!acikMi || !gorsel) return null;
    return icerik;
  }

  return (
    <Modal
      visible={Boolean(acikMi && gorsel)}
      animationType="slide"
      onRequestClose={onKapat}
    >
      {icerik}
    </Modal>
  );
}

const stiller = StyleSheet.create({
  kapsayici: {
    flex: 1,
  },
  ustBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  kapatBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ustBaslikAlani: {
    flex: 1,
  },
  ustBaslik: {
    fontSize: 15,
    fontWeight: '700',
  },
  ustAltBaslik: {
    fontSize: 12,
    marginTop: 1,
  },
  exifRozet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  exifRozetMetin: {
    fontSize: 11,
    fontWeight: '600',
  },
  uyariBandi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  uyariMetin: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  tuvalDisAlan: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 14,
  },
  tuval: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#0A0C10',
  },
  sansurKutusu: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mozaikEtiket: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  altPanel: {
    maxHeight: 295,
    borderTopWidth: 1,
  },
  altPanelIcerik: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  aracSatiri: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  stilGrubu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  cipMetin: {
    fontSize: 12,
    fontWeight: '600',
  },
  ikonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  ikonBtnMetin: {
    fontSize: 12,
    fontWeight: '600',
  },
  saklamaSatiri: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  saklamaEtiket: {
    fontSize: 12,
    fontWeight: '600',
  },
  kucukCip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  kucukCipMetin: {
    fontSize: 11,
    fontWeight: '600',
  },
  exifNot: {
    fontSize: 11,
  },
  onayKutusu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  onayMetin: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  hataMetin: {
    fontSize: 12,
    fontWeight: '600',
  },
  anaButon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
    marginTop: 2,
  },
  anaButonMetin: {
    fontSize: 14,
    fontWeight: '700',
  },
});
