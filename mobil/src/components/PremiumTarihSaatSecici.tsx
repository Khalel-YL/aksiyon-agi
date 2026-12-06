import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutAnimation,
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

export type SaatModu = 'yok' | 'tek_saat' | 'saat_araligi';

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

const GUNLER_PAZAR_BAZLI_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const GUNLER_PAZARTESI_BAZLI_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const TEK_SAATLER = Array.from({ length: 16 }, (_, i) =>
  String(i + 8).padStart(2, '0')
); // 08..23
const TUM_SAATLER = Array.from({ length: 24 }, (_, i) =>
  String(i).padStart(2, '0')
); // 00..23
const DAKIKA_SECENEKLERI = ['00', '15', '30', '45'] as const;
const HIZLI_ARALIKLAR: Array<{ etiket: string; bas: string; bit: string }> = [
  { etiket: '08:00–16:00', bas: '08:00', bit: '16:00' },
  { etiket: '09:00–18:00', bas: '09:00', bit: '18:00' },
  { etiket: '16:00–00:00', bas: '16:00', bit: '00:00' },
];

interface PremiumTarihSaatSeciciProps {
  etiket: string;
  tarihIso: string;
  saatModu?: SaatModu;
  saatStr?: string;
  saatBaslangic?: string;
  saatBitis?: string;
  sureDk?: string;
  sureGerekliMi?: boolean;
  tema: Tema;
  onTarihDegisti: (yeniIso: string) => void;
  onSaatDegisti?: (yeniSaat: string) => void;
  onSaatAraligiDegisti?: (baslangic: string, bitis: string) => void;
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
  return `${p.gun} ${AYLAR_KISA_TR[p.ay]}`;
}

function saatParcala(saat?: string, varsayilanSaat = '09', varsayilanDk = '00'): {
  saat: string;
  dakika: string;
} {
  const m = (saat ?? '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return { saat: varsayilanSaat, dakika: varsayilanDk };
  return {
    saat: m[1].padStart(2, '0'),
    dakika: m[2],
  };
}

function gecerliSaatMi(deger: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(deger.trim());
}

export const PremiumTarihSaatSecici: React.FC<PremiumTarihSaatSeciciProps> = ({
  etiket,
  tarihIso,
  saatModu = 'yok',
  saatStr = '',
  saatBaslangic = '',
  saatBitis = '',
  sureDk = '',
  sureGerekliMi = false,
  tema,
  onTarihDegisti,
  onSaatDegisti,
  onSaatAraligiDegisti,
  onSureDegisti,
}) => {
  const bugun = useMemo(() => new Date(), []);
  const bugunIso = useMemo(
    () => isoUret(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()),
    [bugun]
  );

  const [tumAyAcik, setTumAyAcik] = useState(false);
  const [gorunenYil, setGorunenYil] = useState(() => {
    const p = isoParcala(tarihIso);
    return p ? p.yil : bugun.getFullYear();
  });
  const [gorunenAy, setGorunenAy] = useState(() => {
    const p = isoParcala(tarihIso);
    return p ? p.ay : bugun.getMonth();
  });
  const [ozelSaatGirdisi, setOzelSaatGirdisi] = useState(saatStr);
  const [ozelSureAcik, setOzelSureAcik] = useState(false);
  const [aktifAralikUcu, setAktifAralikUcu] = useState<'baslangic' | 'bitis'>(
    'baslangic'
  );

  useEffect(() => {
    setTumAyAcik(false);
    setOzelSureAcik(false);
    setAktifAralikUcu('baslangic');
  }, [saatModu]);

  useEffect(() => {
    setOzelSaatGirdisi(saatStr);
  }, [saatStr]);

  useEffect(() => {
    const p = isoParcala(tarihIso);
    if (p) {
      setGorunenYil(p.yil);
      setGorunenAy(p.ay);
    }
  }, [tarihIso]);

  const onDortGun = useMemo(() => {
    const liste: Array<{
      iso: string;
      gunAdi: string;
      gunSayi: number;
      bugunMu: boolean;
      uzakSecimMi?: boolean;
    }> = [];
    for (let i = 0; i < 14; i += 1) {
      const t = new Date(
        bugun.getFullYear(),
        bugun.getMonth(),
        bugun.getDate() + i
      );
      const iso = isoUret(t.getFullYear(), t.getMonth(), t.getDate());
      liste.push({
        iso,
        gunAdi: GUNLER_PAZAR_BAZLI_TR[t.getDay()],
        gunSayi: t.getDate(),
        bugunMu: i === 0,
      });
    }
    const temizSecili = tarihIso.trim();
    if (
      temizSecili &&
      isoParcala(temizSecili) &&
      !liste.some((g) => g.iso === temizSecili)
    ) {
      const p = isoParcala(temizSecili)!;
      const uzak = new Date(p.yil, p.ay, p.gun);
      liste.unshift({
        iso: temizSecili,
        gunAdi: AYLAR_KISA_TR[p.ay],
        gunSayi: p.gun,
        bugunMu: uzak.toDateString() === bugun.toDateString(),
        uzakSecimMi: true,
      });
    }
    return liste;
  }, [bugun, tarihIso]);

  const takvimHucreleri = useMemo(() => {
    const ilkGun = new Date(gorunenYil, gorunenAy, 1);
    const ilkHaftaGunu = (ilkGun.getDay() + 6) % 7;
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

  const tekSaat = saatParcala(saatStr, '09', '00');
  const basSaatParca = saatParcala(saatBaslangic || '08:00', '08', '00');
  const bitSaatParca = saatParcala(saatBitis || '16:00', '16', '00');
  const aktifAralikSaat =
    aktifAralikUcu === 'baslangic' ? basSaatParca : bitSaatParca;

  const gunSec = (iso: string, kapatTakvim = false) => {
    void Haptics.selectionAsync();
    onTarihDegisti(iso);
    if (kapatTakvim) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTumAyAcik(false);
    }
  };

  const aralikGuncelle = (yeniBas: string, yeniBit: string) => {
    void Haptics.selectionAsync();
    onSaatAraligiDegisti?.(yeniBas, yeniBit);
  };

  const tarihOzet = tarihOzetMetni(tarihIso);

  return (
    <View style={{ marginBottom: 10, gap: 8 }}>
      {/* Üst Başlık + Küçük Tüm Ay Linki */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: tema.ikincilMetin,
            }}
          >
            {etiket}
          </Text>
          {tarihOzet ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                void Haptics.selectionAsync();
                onTarihDegisti('');
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 8,
                paddingVertical: 2.5,
                borderRadius: 999,
                backgroundColor: tema.vurguYumusak,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: tema.vurgu,
                }}
              >
                {tarihOzet}
              </Text>
              <Ionicons name="close" size={12} color={tema.vurgu} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            void Haptics.selectionAsync();
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setTumAyAcik((v) => !v);
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: tumAyAcik ? tema.vurguYumusak : tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tumAyAcik ? tema.vurgu : tema.sinir,
          }}
        >
          <Ionicons
            name="calendar-outline"
            size={12}
            color={tumAyAcik ? tema.vurgu : tema.ikincilMetin}
          />
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '700',
              color: tumAyAcik ? tema.vurgu : tema.ikincilMetin,
            }}
          >
            {tumAyAcik ? 'Şeride Dön' : 'Tüm Ay'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 14 Günlük Yatay Kayan Kapsül Şeridi (Sıfır Onayla) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        contentContainerStyle={{ gap: 7, paddingVertical: 1 }}
      >
        {onDortGun.map((gun) => {
          const seciliMi = tarihIso === gun.iso;
          return (
            <TouchableOpacity
              key={gun.iso}
              activeOpacity={0.82}
              onPress={() => gunSec(gun.iso, false)}
              style={{
                width: 48,
                height: 54,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                backgroundColor: seciliMi
                  ? tema.vurgu
                  : gun.bugunMu
                  ? tema.vurguYumusak
                  : tema.girdiZemin,
                borderWidth: seciliMi || gun.bugunMu ? 1.2 : 1,
                borderColor: seciliMi
                  ? tema.vurgu
                  : gun.bugunMu
                  ? tema.aktifOdakSinir
                  : tema.sinir,
              }}
            >
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '600',
                  color: seciliMi
                    ? 'rgba(255,255,255,0.86)'
                    : gun.uzakSecimMi
                    ? tema.vurgu
                    : tema.solukMetin,
                }}
              >
                {gun.gunAdi}
              </Text>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '800',
                  color: seciliMi ? '#FFFFFF' : tema.metin,
                }}
              >
                {gun.gunSayi}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* İsteğe Bağlı Kompakt Aylık Takvim (Gün Seçildiği An Otomatik Kapanır) */}
      {tumAyAcik ? (
        <View
          style={{
            backgroundColor: tema.kart,
            borderWidth: 1,
            borderColor: tema.sinir,
            borderRadius: 14,
            padding: 10,
            gap: 8,
          }}
        >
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
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor: tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-back" size={15} color={tema.metin} />
            </TouchableOpacity>
            <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
              {AYLAR_TR[gorunenAy]} {gorunenYil}
            </Text>
            <TouchableOpacity
              onPress={() => ayDegistir(1)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor: tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="chevron-forward" size={15} color={tema.metin} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row' }}>
            {GUNLER_PAZARTESI_BAZLI_TR.map((gunAdi) => (
              <Text
                key={gunAdi}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  fontSize: 10.5,
                  fontWeight: '600',
                  color: tema.solukMetin,
                }}
              >
                {gunAdi}
              </Text>
            ))}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {takvimHucreleri.map((hucre, idx) => {
              if (!hucre.gun || !hucre.iso) {
                return (
                  <View
                    key={`bos-${idx}`}
                    style={{ width: '14.2857%', height: 32 }}
                  />
                );
              }
              const seciliMi = tarihIso === hucre.iso;
              const bugunMu = bugunIso === hucre.iso;
              return (
                <TouchableOpacity
                  key={hucre.iso}
                  activeOpacity={0.75}
                  onPress={() => gunSec(hucre.iso!, true)}
                  style={{
                    width: '14.2857%',
                    height: 32,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: seciliMi ? tema.vurgu : 'transparent',
                      borderWidth: bugunMu && !seciliMi ? 1 : 0,
                      borderColor: tema.vurgu,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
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
        </View>
      ) : null}

      {/* Tek Saat Modu */}
      {saatModu === 'tek_saat' ? (
        <View style={{ gap: 7, paddingTop: 2 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 6 }}
          >
            {TEK_SAATLER.map((s) => {
              const aktifMi = Boolean(saatStr.trim()) && tekSaat.saat === s;
              return (
                <TouchableOpacity
                  key={s}
                  activeOpacity={0.8}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSaatDegisti?.(`${s}:${tekSaat.dakika}`);
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: aktifMi ? tema.vurgu : tema.sinir,
                    backgroundColor: aktifMi ? tema.vurgu : tema.girdiZemin,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: aktifMi ? '#FFFFFF' : tema.metin,
                    }}
                  >
                    {s}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {DAKIKA_SECENEKLERI.map((dk) => {
              const aktifMi = Boolean(saatStr.trim()) && tekSaat.dakika === dk;
              return (
                <TouchableOpacity
                  key={dk}
                  activeOpacity={0.8}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSaatDegisti?.(`${tekSaat.saat}:${dk}`);
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: aktifMi ? tema.vurgu : tema.sinir,
                    backgroundColor: aktifMi
                      ? tema.vurguYumusak
                      : tema.ikincilYuzey,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: aktifMi ? tema.vurgu : tema.ikincilMetin,
                    }}
                  >
                    :{dk}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TextInput
              value={ozelSaatGirdisi}
              onChangeText={(ham) => {
                const temiz = ham.replace(/[^0-9:]/g, '').slice(0, 5);
                setOzelSaatGirdisi(temiz);
                if (gecerliSaatMi(temiz)) {
                  onSaatDegisti?.(temiz);
                } else if (temiz === '') {
                  onSaatDegisti?.('');
                }
              }}
              placeholder="SS:DD"
              placeholderTextColor={tema.placeholder}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              style={{
                flex: 1,
                minWidth: 68,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: gecerliSaatMi(ozelSaatGirdisi)
                  ? tema.aktifOdakSinir
                  : tema.sinir,
                backgroundColor: tema.girdiZemin,
                fontSize: 12.5,
                fontWeight: '700',
                color: tema.metin,
                textAlign: 'center',
              }}
            />
          </View>

          {sureGerekliMi && onSureDegisti ? (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {(
                  [
                    ['30', '30 dk'],
                    ['45', '45 dk'],
                    ['60', '1 sa'],
                  ] as const
                ).map(([deger, baslik]) => {
                  const aktifMi = !ozelSureAcik && sureDk.trim() === deger;
                  return (
                    <TouchableOpacity
                      key={deger}
                      activeOpacity={0.8}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setOzelSureAcik(false);
                        onSureDegisti(aktifMi ? '' : deger);
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: aktifMi ? tema.vurgu : tema.sinir,
                        backgroundColor: aktifMi
                          ? tema.vurguYumusak
                          : tema.ikincilYuzey,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: aktifMi ? tema.vurgu : tema.ikincilMetin,
                        }}
                      >
                        {baslik}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setOzelSureAcik((v) => !v);
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor:
                      ozelSureAcik ||
                      (Boolean(sureDk.trim()) &&
                        !['30', '45', '60'].includes(sureDk.trim()))
                        ? tema.vurgu
                        : tema.sinir,
                    backgroundColor:
                      ozelSureAcik ||
                      (Boolean(sureDk.trim()) &&
                        !['30', '45', '60'].includes(sureDk.trim()))
                        ? tema.vurguYumusak
                        : tema.ikincilYuzey,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color:
                        ozelSureAcik ||
                        (Boolean(sureDk.trim()) &&
                          !['30', '45', '60'].includes(sureDk.trim()))
                          ? tema.vurgu
                          : tema.ikincilMetin,
                    }}
                  >
                    Özel
                  </Text>
                </TouchableOpacity>
                {ozelSureAcik ? (
                  <TextInput
                    value={sureDk}
                    onChangeText={(m) =>
                      onSureDegisti(m.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="dk"
                    placeholderTextColor={tema.placeholder}
                    keyboardType="numeric"
                    style={{
                      width: 62,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 9,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                      backgroundColor: tema.girdiZemin,
                      fontSize: 12,
                      fontWeight: '700',
                      color: tema.metin,
                      textAlign: 'center',
                    }}
                  />
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Saat Aralığı Modu (Vardiya / Rezervasyon) */}
      {saatModu === 'saat_araligi' ? (
        <View style={{ gap: 7, paddingTop: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                void Haptics.selectionAsync();
                setAktifAralikUcu('baslangic');
              }}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor:
                  aktifAralikUcu === 'baslangic' ? tema.vurgu : tema.sinir,
                backgroundColor:
                  aktifAralikUcu === 'baslangic'
                    ? tema.vurguYumusak
                    : tema.girdiZemin,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: tema.solukMetin }}>
                Başlangıç
              </Text>
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
                {saatBaslangic || '08:00'}
              </Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 13, fontWeight: '700', color: tema.solukMetin }}>
              —
            </Text>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                void Haptics.selectionAsync();
                setAktifAralikUcu('bitis');
              }}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor:
                  aktifAralikUcu === 'bitis' ? tema.vurgu : tema.sinir,
                backgroundColor:
                  aktifAralikUcu === 'bitis'
                    ? tema.vurguYumusak
                    : tema.girdiZemin,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: tema.solukMetin }}>
                Bitiş
              </Text>
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
                {saatBitis || '16:00'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 6 }}
          >
            {TUM_SAATLER.map((s) => {
              const aktifMi = aktifAralikSaat.saat === s;
              return (
                <TouchableOpacity
                  key={s}
                  activeOpacity={0.8}
                  onPress={() => {
                    const yeniSaat = `${s}:${aktifAralikSaat.dakika}`;
                    if (aktifAralikUcu === 'baslangic') {
                      aralikGuncelle(yeniSaat, saatBitis || '16:00');
                    } else {
                      aralikGuncelle(saatBaslangic || '08:00', yeniSaat);
                    }
                  }}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 9,
                    borderWidth: 1,
                    borderColor: aktifMi ? tema.vurgu : tema.sinir,
                    backgroundColor: aktifMi ? tema.vurgu : tema.girdiZemin,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: aktifMi ? '#FFFFFF' : tema.metin,
                    }}
                  >
                    {s}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            {DAKIKA_SECENEKLERI.map((dk) => {
              const aktifMi = aktifAralikSaat.dakika === dk;
              return (
                <TouchableOpacity
                  key={dk}
                  activeOpacity={0.8}
                  onPress={() => {
                    const yeniSaat = `${aktifAralikSaat.saat}:${dk}`;
                    if (aktifAralikUcu === 'baslangic') {
                      aralikGuncelle(yeniSaat, saatBitis || '16:00');
                    } else {
                      aralikGuncelle(saatBaslangic || '08:00', yeniSaat);
                    }
                  }}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 9,
                    borderWidth: 1,
                    borderColor: aktifMi ? tema.vurgu : tema.sinir,
                    backgroundColor: aktifMi
                      ? tema.vurguYumusak
                      : tema.ikincilYuzey,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: aktifMi ? tema.vurgu : tema.ikincilMetin,
                    }}
                  >
                    :{dk}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {HIZLI_ARALIKLAR.map((aralik) => {
              const seciliMi =
                saatBaslangic === aralik.bas && saatBitis === aralik.bit;
              return (
                <TouchableOpacity
                  key={aralik.etiket}
                  activeOpacity={0.8}
                  onPress={() => aralikGuncelle(aralik.bas, aralik.bit)}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: seciliMi ? tema.vurgu : tema.sinir,
                    backgroundColor: seciliMi
                      ? tema.vurguYumusak
                      : tema.ikincilYuzey,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: seciliMi ? tema.vurgu : tema.solukMetin,
                    }}
                  >
                    {aralik.etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
};
