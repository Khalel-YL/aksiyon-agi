import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutAnimation,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Tema } from '../theme';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const AYLAR_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const AYLAR_KISA_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];

const GUNLER_KISA_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const TEKER_SATIR_YUKSEKLIGI = 38;
const SAATLER = Array.from({ length: 24 }, (_, i) =>
  String(i).padStart(2, '0')
);
const DAKIKALAR = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, '0')
);

interface PremiumTarihSaatSeciciProps {
  etiket: string;
  tarihIso: string;
  saatStr?: string;
  sureDk?: string;
  saatGoster?: boolean;
  sureGerekliMi?: boolean;
  placeholder?: string;
  tema: Tema;
  onTarihDegisti: (yeniIso: string) => void;
  onSaatDegisti?: (yeniSaat: string) => void;
  onSureDegisti?: (yeniSure: string) => void;
}

function isoParcala(iso: string): { yil: number; ay: number; gun: number } | null {
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const yil = Number(m[1]);
  const ay = Number(m[2]) - 1;
  const gun = Number(m[3]);
  if (ay < 0 || ay > 11 || gun < 1 || gun > 31) return null;
  return { yil, ay, gun };
}

function isoUret(yil: number, ay: number, gun: number): string {
  return `${yil}-${String(ay + 1).padStart(2, '0')}-${String(gun).padStart(2, '0')}`;
}

function tarihOzetMetni(iso: string): string {
  const p = isoParcala(iso);
  if (!p) return '';
  return `${p.gun} ${AYLAR_KISA_TR[p.ay]} ${p.yil}`;
}

function saatParcala(saat?: string): { saatIdx: number; dkIdx: number } {
  const m = (saat ?? '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { saatIdx: 9, dkIdx: 0 };
  const s = Math.min(23, Math.max(0, Number(m[1])));
  const d = Math.min(59, Math.max(0, Number(m[2])));
  return { saatIdx: s, dkIdx: d };
}

export const PremiumTarihSaatSecici: React.FC<PremiumTarihSaatSeciciProps> = ({
  etiket,
  tarihIso,
  saatStr = '',
  sureDk = '',
  saatGoster = false,
  sureGerekliMi = false,
  placeholder = 'Tarih seçin',
  tema,
  onTarihDegisti,
  onSaatDegisti,
  onSureDegisti,
}) => {
  const bugun = useMemo(() => new Date(), []);
  const bugunIso = useMemo(
    () => isoUret(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()),
    [bugun]
  );

  const [acikMi, setAcikMi] = useState(false);
  const [gorunenYil, setGorunenYil] = useState(() => {
    const p = isoParcala(tarihIso);
    return p ? p.yil : bugun.getFullYear();
  });
  const [gorunenAy, setGorunenAy] = useState(() => {
    const p = isoParcala(tarihIso);
    return p ? p.ay : bugun.getMonth();
  });

  const [taslakTarih, setTaslakTarih] = useState(tarihIso);
  const initialSaat = saatParcala(saatStr);
  const [taslakSaatIdx, setTaslakSaatIdx] = useState(initialSaat.saatIdx);
  const [taslakDkIdx, setTaslakDkIdx] = useState(initialSaat.dkIdx);

  const saatScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const dkScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (acikMi) {
      const p = isoParcala(tarihIso);
      setGorunenYil(p ? p.yil : bugun.getFullYear());
      setGorunenAy(p ? p.ay : bugun.getMonth());
      setTaslakTarih(tarihIso || bugunIso);
      const sp = saatParcala(saatStr);
      setTaslakSaatIdx(sp.saatIdx);
      setTaslakDkIdx(sp.dkIdx);
      if (saatGoster) {
        setTimeout(() => {
          saatScrollRef.current?.scrollTo({
            y: sp.saatIdx * TEKER_SATIR_YUKSEKLIGI,
            animated: false,
          });
          dkScrollRef.current?.scrollTo({
            y: sp.dkIdx * TEKER_SATIR_YUKSEKLIGI,
            animated: false,
          });
        }, 40);
      }
    }
  }, [acikMi, tarihIso, saatStr, saatGoster, bugun, bugunIso]);

  const takvimHucreleri = useMemo(() => {
    const ilkGun = new Date(gorunenYil, gorunenAy, 1);
    const ilkHaftaGunu = (ilkGun.getDay() + 6) % 7; // Pzt=0 .. Paz=6
    const aydakiGunSayisi = new Date(gorunenYil, gorunenAy + 1, 0).getDate();
    const hucreler: Array<{ gun: number | null; iso: string | null }> = [];
    for (let i = 0; i < ilkHaftaGunu; i += 1) {
      hucreler.push({ gun: null, iso: null });
    }
    for (let g = 1; g <= aydakiGunSayisi; g += 1) {
      hucreler.push({
        gun: g,
        iso: isoUret(gorunenYil, gorunenAy, g),
      });
    }
    while (hucreler.length % 7 !== 0) {
      hucreler.push({ gun: null, iso: null });
    }
    return hucreler;
  }, [gorunenYil, gorunenAy]);

  const ayDegistir = (delta: number) => {
    void Haptics.selectionAsync();
    let yeniAy = gorunenAy + delta;
    let yeniYil = gorunenYil;
    if (yeniAy < 0) {
      yeniAy = 11;
      yeniYil -= 1;
    } else if (yeniAy > 11) {
      yeniAy = 0;
      yeniYil += 1;
    }
    setGorunenAy(yeniAy);
    setGorunenYil(yeniYil);
  };

  const tekerKaydiBitti = (
    e: NativeSyntheticEvent<NativeScrollEvent>,
    maks: number,
    guncelle: (idx: number) => void
  ) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.min(maks, Math.max(0, Math.round(y / TEKER_SATIR_YUKSEKLIGI)));
    guncelle(idx);
  };

  const kapat = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAcikMi(false);
  };

  const temizle = () => {
    void Haptics.selectionAsync();
    onTarihDegisti('');
    if (saatGoster && onSaatDegisti) {
      onSaatDegisti('');
    }
    kapat();
  };

  const onayla = () => {
    void Haptics.selectionAsync();
    onTarihDegisti(taslakTarih || bugunIso);
    if (saatGoster && onSaatDegisti) {
      const s = SAATLER[taslakSaatIdx] ?? '09';
      const d = DAKIKALAR[taslakDkIdx] ?? '00';
      onSaatDegisti(`${s}:${d}`);
    }
    kapat();
  };

  const ozetParcalari: string[] = [];
  const tarihGosterim = tarihOzetMetni(tarihIso);
  if (tarihGosterim) ozetParcalari.push(tarihGosterim);
  if (saatGoster && saatStr.trim()) ozetParcalari.push(saatStr.trim());
  if (sureGerekliMi && sureDk.trim()) ozetParcalari.push(`${sureDk.trim()} dk`);

  return (
    <View style={{ marginBottom: 10 }}>
      <Text
        style={{
          fontSize: 12,
          fontWeight: '600',
          color: tema.ikincilMetin,
          marginBottom: 6,
          marginTop: 4,
        }}
      >
        {etiket}
      </Text>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          void Haptics.selectionAsync();
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setAcikMi((v) => !v);
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tema.girdiZemin,
          borderWidth: 1,
          borderColor: acikMi ? tema.vurgu : tema.sinir,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <Ionicons
            name="calendar-outline"
            size={17}
            color={tarihGosterim ? tema.vurgu : tema.solukMetin}
          />
          <Text
            numberOfLines={1}
            style={{
              fontSize: 14,
              fontWeight: tarihGosterim ? '600' : '400',
              color: tarihGosterim ? tema.metin : tema.placeholder,
            }}
          >
            {ozetParcalari.length > 0 ? ozetParcalari.join(' · ') : placeholder}
          </Text>
        </View>
        <Ionicons
          name={acikMi ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={tema.solukMetin}
        />
      </TouchableOpacity>

      {acikMi ? (
        <View
          style={{
            marginTop: 8,
            backgroundColor: tema.kart,
            borderWidth: 1,
            borderColor: tema.sinir,
            borderRadius: 16,
            padding: 12,
            gap: 12,
          }}
        >
          {/* Ay Üst Barı */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <TouchableOpacity
              onPress={() => ayDegistir(-1)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-back" size={16} color={tema.metin} />
            </TouchableOpacity>
            <Text
              style={{
                fontSize: 14,
                fontWeight: '700',
                color: tema.metin,
              }}
            >
              {AYLAR_TR[gorunenAy]} {gorunenYil}
            </Text>
            <TouchableOpacity
              onPress={() => ayDegistir(1)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-forward" size={16} color={tema.metin} />
            </TouchableOpacity>
          </View>

          {/* Haftanın Günleri */}
          <View style={{ flexDirection: 'row' }}>
            {GUNLER_KISA_TR.map((gunAdi) => (
              <Text
                key={gunAdi}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  fontSize: 11,
                  fontWeight: '600',
                  color: tema.solukMetin,
                }}
              >
                {gunAdi}
              </Text>
            ))}
          </View>

          {/* Takvim Izgarası */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {takvimHucreleri.map((hucre, idx) => {
              if (!hucre.gun || !hucre.iso) {
                return (
                  <View
                    key={`bos-${idx}`}
                    style={{ width: '14.2857%', height: 36 }}
                  />
                );
              }
              const seciliMi = taslakTarih === hucre.iso;
              const bugunMu = bugunIso === hucre.iso;
              return (
                <TouchableOpacity
                  key={hucre.iso}
                  activeOpacity={0.75}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setTaslakTarih(hucre.iso!);
                  }}
                  style={{
                    width: '14.2857%',
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: seciliMi ? tema.vurgu : 'transparent',
                      borderWidth: bugunMu && !seciliMi ? 1 : 0,
                      borderColor: tema.vurgu,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: seciliMi || bugunMu ? '700' : '500',
                        color: seciliMi ? '#FFFFFF' : tema.metin,
                      }}
                    >
                      {hucre.gun}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Saat : Dakika Tekerleği */}
          {saatGoster ? (
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                paddingTop: 10,
                gap: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: tema.ikincilMetin,
                  textAlign: 'center',
                }}
              >
                Saat Seçimi
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 12,
                  height: TEKER_SATIR_YUKSEKLIGI * 3,
                }}
              >
                <View
                  style={{
                    width: 68,
                    height: TEKER_SATIR_YUKSEKLIGI * 3,
                    borderRadius: 12,
                    backgroundColor: tema.ikincilYuzey,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: 4,
                      right: 4,
                      top: TEKER_SATIR_YUKSEKLIGI,
                      height: TEKER_SATIR_YUKSEKLIGI,
                      borderRadius: 8,
                      backgroundColor: tema.vurguYumusak,
                      borderWidth: 1,
                      borderColor: tema.vurgu,
                    }}
                  />
                  <ScrollView
                    ref={saatScrollRef}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                    snapToInterval={TEKER_SATIR_YUKSEKLIGI}
                    decelerationRate="fast"
                    contentContainerStyle={{
                      paddingVertical: TEKER_SATIR_YUKSEKLIGI,
                    }}
                    onMomentumScrollEnd={(e) =>
                      tekerKaydiBitti(e, SAATLER.length - 1, setTaslakSaatIdx)
                    }
                    onScrollEndDrag={(e) =>
                      tekerKaydiBitti(e, SAATLER.length - 1, setTaslakSaatIdx)
                    }
                  >
                    {SAATLER.map((s, idx) => {
                      const aktif = idx === taslakSaatIdx;
                      return (
                        <TouchableOpacity
                          key={s}
                          activeOpacity={0.7}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setTaslakSaatIdx(idx);
                            saatScrollRef.current?.scrollTo({
                              y: idx * TEKER_SATIR_YUKSEKLIGI,
                              animated: true,
                            });
                          }}
                          style={{
                            height: TEKER_SATIR_YUKSEKLIGI,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: aktif ? 17 : 14,
                              fontWeight: aktif ? '700' : '500',
                              color: aktif ? tema.vurgu : tema.solukMetin,
                            }}
                          >
                            {s}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  :
                </Text>

                <View
                  style={{
                    width: 68,
                    height: TEKER_SATIR_YUKSEKLIGI * 3,
                    borderRadius: 12,
                    backgroundColor: tema.ikincilYuzey,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: 4,
                      right: 4,
                      top: TEKER_SATIR_YUKSEKLIGI,
                      height: TEKER_SATIR_YUKSEKLIGI,
                      borderRadius: 8,
                      backgroundColor: tema.vurguYumusak,
                      borderWidth: 1,
                      borderColor: tema.vurgu,
                    }}
                  />
                  <ScrollView
                    ref={dkScrollRef}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                    snapToInterval={TEKER_SATIR_YUKSEKLIGI}
                    decelerationRate="fast"
                    contentContainerStyle={{
                      paddingVertical: TEKER_SATIR_YUKSEKLIGI,
                    }}
                    onMomentumScrollEnd={(e) =>
                      tekerKaydiBitti(e, DAKIKALAR.length - 1, setTaslakDkIdx)
                    }
                    onScrollEndDrag={(e) =>
                      tekerKaydiBitti(e, DAKIKALAR.length - 1, setTaslakDkIdx)
                    }
                  >
                    {DAKIKALAR.map((d, idx) => {
                      const aktif = idx === taslakDkIdx;
                      return (
                        <TouchableOpacity
                          key={d}
                          activeOpacity={0.7}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setTaslakDkIdx(idx);
                            dkScrollRef.current?.scrollTo({
                              y: idx * TEKER_SATIR_YUKSEKLIGI,
                              animated: true,
                            });
                          }}
                          style={{
                            height: TEKER_SATIR_YUKSEKLIGI,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: aktif ? 17 : 14,
                              fontWeight: aktif ? '700' : '500',
                              color: aktif ? tema.vurgu : tema.solukMetin,
                            }}
                          >
                            {d}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>

              {sureGerekliMi && onSureDegisti ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: tema.ikincilYuzey,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: tema.ikincilMetin,
                    }}
                  >
                    Süre (dk)
                  </Text>
                  <TextInput
                    value={sureDk}
                    onChangeText={(m) => onSureDegisti(m.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Örn: 45"
                    placeholderTextColor={tema.placeholder}
                    keyboardType="numeric"
                    style={{
                      minWidth: 76,
                      textAlign: 'right',
                      fontSize: 14,
                      fontWeight: '700',
                      color: tema.metin,
                      paddingVertical: 2,
                    }}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Alt Aksiyonlar */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
            <TouchableOpacity
              onPress={temizle}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: tema.ikincilMetin,
                }}
              >
                Temizle
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onayla}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: tema.monokromButonZemin,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: tema.monokromButonYazi,
                }}
              >
                Onayla
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
};
