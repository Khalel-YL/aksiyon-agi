import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { TarihSecimModu } from '../../config/kartAltTipSemalari';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';

interface ModernTarihSaatSeciciProps {
  etiket?: string;
  tarihModu: TarihSecimModu;
  tarih: string;
  onTarihDegis: (v: string) => void;
  bitisTarihi?: string;
  onBitisTarihiDegis?: (v: string) => void;
  saatBaslangic: string;
  onSaatBaslangicDegis: (v: string) => void;
  saatBitis: string;
  onSaatBitisDegis: (v: string) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

const AYLAR = [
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

const HAFTA_GUNLERI = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

const HIZLI_SAATLER = [
  '09:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
];

const HAZIR_VARDIYALAR = [
  { etiket: 'Sabah', bas: '08:00', bit: '16:00' },
  { etiket: 'Akşam', bas: '16:00', bit: '00:00' },
  { etiket: 'Gece', bas: '00:00', bit: '08:00' },
  { etiket: 'Tam Gün', bas: '09:00', bit: '18:00' },
] as const;

function bugunIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function gunEkleIso(gun: number): string {
  const d = new Date();
  d.setDate(d.getDate() + gun);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function isoAyristir(iso: string): Date {
  const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!p) return new Date();
  return new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
}

function kisaTarihGoster(iso: string): string {
  if (!iso) return 'Seçilmedi';
  const d = isoAyristir(iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}`;
}

function dakikaKaydir(hhmm: string, deltaDk: number): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '09:00');
  const toplam =
    (m ? Number(m[1]) * 60 + Number(m[2]) : 9 * 60) + deltaDk + 24 * 60;
  const mod = toplam % (24 * 60);
  const s = Math.floor(mod / 60);
  const d = mod % 60;
  return `${String(s).padStart(2, '0')}:${String(d).padStart(2, '0')}`;
}

export function ModernTarihSaatSecici({
  etiket = 'Tarih',
  tarihModu,
  tarih,
  onTarihDegis,
  bitisTarihi = '',
  onBitisTarihiDegis,
  saatBaslangic,
  onSaatBaslangicDegis,
  saatBitis,
  onSaatBitisDegis,
  tema,
  styles,
}: ModernTarihSaatSeciciProps) {
  const bugun = useMemo(() => bugunIso(), []);
  const yarin = useMemo(() => gunEkleIso(1), []);
  const ucGun = useMemo(() => gunEkleIso(3), []);

  const baslangicDate = useMemo(
    () => isoAyristir(tarih || bugun),
    [tarih, bugun]
  );
  const [takvimAcik, setTakvimAcik] = useState(false);
  const [gorunenYil, setGorunenYil] = useState(baslangicDate.getFullYear());
  const [gorunenAy, setGorunenAy] = useState(baslangicDate.getMonth());
  const [aralikAdim, setAralikAdim] = useState<'baslangic' | 'bitis'>(
    'baslangic'
  );
  const [ozelVardiyaAcik, setOzelVardiyaAcik] = useState(false);

  if (tarihModu === 'yok') return null;

  const ayHucreleri = useMemo(() => {
    const ilk = new Date(gorunenYil, gorunenAy, 1);
    const ilkHaftaGunu = (ilk.getDay() + 6) % 7; // Pazartesi = 0
    const gunSayisi = new Date(gorunenYil, gorunenAy + 1, 0).getDate();
    const hucreler: Array<{ gun: number | null; iso: string | null }> = [];
    for (let i = 0; i < ilkHaftaGunu; i++) {
      hucreler.push({ gun: null, iso: null });
    }
    for (let g = 1; g <= gunSayisi; g++) {
      const iso = `${gorunenYil}-${String(gorunenAy + 1).padStart(2, '0')}-${String(
        g
      ).padStart(2, '0')}`;
      hucreler.push({ gun: g, iso });
    }
    return hucreler;
  }, [gorunenYil, gorunenAy]);

  const ayDegistir = (fark: number) => {
    void Haptics.selectionAsync();
    const yeni = new Date(gorunenYil, gorunenAy + fark, 1);
    setGorunenYil(yeni.getFullYear());
    setGorunenAy(yeni.getMonth());
  };

  const gunSecildi = (iso: string) => {
    void Haptics.selectionAsync();
    if (tarihModu === 'tarih_araligi' && onBitisTarihiDegis) {
      if (aralikAdim === 'baslangic' || !tarih || iso < tarih) {
        onTarihDegis(iso);
        if (bitisTarihi && bitisTarihi < iso) {
          onBitisTarihiDegis('');
        }
        setAralikAdim('bitis');
      } else {
        onBitisTarihiDegis(iso);
        setAralikAdim('baslangic');
      }
      return;
    }
    onTarihDegis(iso);
    setTakvimAcik(false);
  };

  const seciliBas = saatBaslangic || '09:00';
  const seciliBit = saatBitis || '10:00';
  const saatGoster =
    tarihModu === 'gun_saat' ||
    tarihModu === 'saat_araligi' ||
    (tarihModu === 'vardiya' && ozelVardiyaAcik);
  const bitisSaatGoster =
    tarihModu === 'saat_araligi' ||
    (tarihModu === 'vardiya' && ozelVardiyaAcik);

  return (
    <View
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: tema.sinir,
        borderRadius: 15,
        padding: 12,
        gap: 10,
        marginBottom: 10,
      }}
    >
      {/* Üst Satır: Etiket + Net Ay & Yıl */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="calendar-outline" size={15} color={tema.vurgu} />
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
            {etiket}
          </Text>
        </View>
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: tema.vurgu,
            fontVariant: ['tabular-nums'],
          }}
        >
          {tarihModu === 'tarih_araligi' && tarih
            ? `${kisaTarihGoster(tarih)} → ${
                bitisTarihi ? kisaTarihGoster(bitisTarihi) : 'Bitiş seç'
              }`
            : tarih
            ? kisaTarihGoster(tarih)
            : `${AYLAR[gorunenAy]} ${gorunenYil}`}
        </Text>
      </View>

      {/* Hızlı Seçim Çipleri */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {(
          [
            ['Bugün', bugun],
            ['Yarın', yarin],
            ['+3 Gün', ucGun],
          ] as const
        ).map(([ad, iso]) => {
          const aktif = tarih === iso && !takvimAcik;
          return (
            <TouchableOpacity
              key={ad}
              onPress={() => {
                void Haptics.selectionAsync();
                onTarihDegis(iso);
                if (tarihModu === 'tarih_araligi' && onBitisTarihiDegis && (!bitisTarihi || bitisTarihi < iso)) {
                  onBitisTarihiDegis(iso);
                }
                setTakvimAcik(false);
              }}
              style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
            >
              <Text style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}>
                {ad}
              </Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          onPress={() => {
            void Haptics.selectionAsync();
            setTakvimAcik((v) => !v);
          }}
          style={[
            styles.filtreHap,
            takvimAcik && styles.aktifFiltreHap,
            { flexDirection: 'row', alignItems: 'center', gap: 4 },
          ]}
        >
          <Ionicons
            name="grid-outline"
            size={12.5}
            color={takvimAcik ? tema.monokromButonYazi : tema.ikincilMetin}
          />
          <Text style={[styles.filtreYazi, takvimAcik && styles.aktifFiltreYazi]}>
            Takvim
          </Text>
        </TouchableOpacity>
      </View>

      {/* Aylık Takvim Izgarası */}
      {takvimAcik ? (
        <View
          style={{
            backgroundColor: tema.kart,
            borderRadius: 13,
            borderWidth: 1,
            borderColor: tema.sinir,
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
              style={{ padding: 6 }}
            >
              <Ionicons name="chevron-back" size={16} color={tema.metin} />
            </TouchableOpacity>
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: tema.metin }}>
              {AYLAR[gorunenAy]} {gorunenYil}
            </Text>
            <TouchableOpacity
              onPress={() => ayDegistir(1)}
              style={{ padding: 6 }}
            >
              <Ionicons name="chevron-forward" size={16} color={tema.metin} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row' }}>
            {HAFTA_GUNLERI.map((h) => (
              <Text
                key={h}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  fontSize: 11,
                  fontWeight: '700',
                  color: tema.solukMetin,
                }}
              >
                {h}
              </Text>
            ))}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {ayHucreleri.map((hucre, idx) => {
              if (!hucre.gun || !hucre.iso) {
                return (
                  <View
                    key={`bos-${idx}`}
                    style={{ width: '14.28%', height: 34 }}
                  />
                );
              }
              const gecmis = hucre.iso < bugun;
              const basSecili = tarih === hucre.iso;
              const bitSecili =
                tarihModu === 'tarih_araligi' && bitisTarihi === hucre.iso;
              const aralikIcinde =
                tarihModu === 'tarih_araligi' &&
                Boolean(tarih) &&
                Boolean(bitisTarihi) &&
                hucre.iso > tarih &&
                hucre.iso < bitisTarihi;
              const secili = basSecili || bitSecili;

              return (
                <TouchableOpacity
                  key={hucre.iso}
                  disabled={gecmis}
                  onPress={() => gunSecildi(hucre.iso!)}
                  style={{
                    width: '14.28%',
                    height: 34,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: secili ? 999 : 0,
                    backgroundColor: secili
                      ? tema.vurgu
                      : aralikIcinde
                      ? tema.vurguYumusak
                      : 'transparent',
                    opacity: gecmis ? 0.32 : 1,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: secili ? '800' : '600',
                      fontVariant: ['tabular-nums'],
                      color: secili ? '#FFFFFF' : tema.metin,
                    }}
                  >
                    {hucre.gun}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Sadeleştirilmiş Vardiya Seçici */}
      {tarihModu === 'vardiya' ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.solukMetin }}>
            Vardiya Saati
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {HAZIR_VARDIYALAR.map((v) => {
              const aktif =
                !ozelVardiyaAcik && seciliBas === v.bas && seciliBit === v.bit;
              return (
                <TouchableOpacity
                  key={v.etiket}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setOzelVardiyaAcik(false);
                    onSaatBaslangicDegis(v.bas);
                    onSaatBitisDegis(v.bit);
                  }}
                  style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktif && styles.aktifFiltreYazi,
                      { fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    {v.etiket} {v.bas}–{v.bit}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => {
                void Haptics.selectionAsync();
                setOzelVardiyaAcik((o) => !o);
              }}
              style={[styles.filtreHap, ozelVardiyaAcik && styles.aktifFiltreHap]}
            >
              <Text
                style={[
                  styles.filtreYazi,
                  ozelVardiyaAcik && styles.aktifFiltreYazi,
                ]}
              >
                Özel Saat
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Sade Saat / Saat Aralığı Seçici */}
      {saatGoster ? (
        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.solukMetin }}>
              {bitisSaatGoster ? 'Başlangıç – Bitiş' : 'Saat'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => onSaatBaslangicDegis(dakikaKaydir(seciliBas, -15))}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 8,
                  backgroundColor: tema.kart,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}>
                  -15d
                </Text>
              </TouchableOpacity>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '800',
                  color: tema.vurgu,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {seciliBas}
                {bitisSaatGoster ? ` – ${seciliBit}` : ''}
              </Text>
              <TouchableOpacity
                onPress={() => onSaatBaslangicDegis(dakikaKaydir(seciliBas, 15))}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 8,
                  backgroundColor: tema.kart,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}>
                  +15d
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {HIZLI_SAATLER.map((saat) => {
              const aktif = seciliBas === saat;
              return (
                <TouchableOpacity
                  key={saat}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSaatBaslangicDegis(saat);
                    if (bitisSaatGoster) {
                      onSaatBitisDegis(dakikaKaydir(saat, 60));
                    }
                  }}
                  style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktif && styles.aktifFiltreYazi,
                      { fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    {saat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {bitisSaatGoster ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 4,
              }}
            >
              <Text style={{ fontSize: 11.5, color: tema.solukMetin }}>
                Bitiş Saati
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => onSaatBitisDegis(dakikaKaydir(seciliBit, -30))}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: tema.kart,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}>
                    -30d
                  </Text>
                </TouchableOpacity>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: tema.metin,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {seciliBit}
                </Text>
                <TouchableOpacity
                  onPress={() => onSaatBitisDegis(dakikaKaydir(seciliBit, 30))}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: tema.kart,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}>
                    +30d
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
