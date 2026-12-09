import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelKisi,
  telefonGosterimBicimi,
  topluListeAyristir,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { tutarBicimle } from '../../utils/helpers';
import { TelefonRehberiSecici } from './TelefonRehberiSecici';

export type MisafirAltMod = 'tek_kisi' | 'rehber_coklu';

interface YeniKartMisafirSeciciProps {
  panelId: string;
  topluYetkiliMi: boolean;
  misafirAltMod: MisafirAltMod;
  setMisafirAltMod: (m: MisafirAltMod) => void;
  misafirAliciAdi: string;
  setMisafirAliciAdi: (v: string) => void;
  misafirEtiket: string;
  setMisafirEtiket: (v: string) => void;
  misafirAliciTelefon: string;
  setMisafirAliciTelefon: (v: string) => void;
  misafirKvkkGizliMod: boolean;
  setMisafirKvkkGizliMod: (v: boolean) => void;
  misafirWhatsappGonder: boolean;
  setMisafirWhatsappGonder: (v: boolean) => void;
  seciliYerelKisiler: YerelKisi[];
  setSeciliYerelKisiler: React.Dispatch<React.SetStateAction<YerelKisi[]>>;
  paylasimTipi: 'kisi_basi' | 'esit';
  setPaylasimTipi: (t: 'kisi_basi' | 'esit') => void;
  portalAktif?: boolean;
  setPortalAktif?: (v: boolean) => void;
  tahsilatMi: boolean;
  tutarMetni: string;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function YeniKartMisafirSecici({
  topluYetkiliMi,
  misafirAltMod,
  setMisafirAltMod,
  misafirAliciAdi,
  setMisafirAliciAdi,
  misafirEtiket,
  setMisafirEtiket,
  misafirAliciTelefon,
  setMisafirAliciTelefon,
  misafirKvkkGizliMod,
  setMisafirKvkkGizliMod,
  misafirWhatsappGonder,
  setMisafirWhatsappGonder,
  seciliYerelKisiler,
  setSeciliYerelKisiler,
  paylasimTipi,
  setPaylasimTipi,
  portalAktif = false,
  setPortalAktif,
  tahsilatMi,
  tutarMetni,
  tema,
  styles,
}: YeniKartMisafirSeciciProps) {
  const [rehberSeciciAcik, setRehberSeciciAcik] = useState(false);
  const [yapistirAcik, setYapistirAcik] = useState(false);
  const [hamListe, setHamListe] = useState('');
  const [yapistirBilgi, setYapistirBilgi] = useState('');

  const ayristirma = useMemo(() => topluListeAyristir(hamListe), [hamListe]);

  const sayisalTutar = useMemo(() => {
    const n = Number(tutarMetni.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [tutarMetni]);

  const kisiBasiOnizleme = useMemo(() => {
    if (!tahsilatMi || sayisalTutar <= 0 || seciliYerelKisiler.length === 0) {
      return null;
    }
    return paylasimTipi === 'kisi_basi'
      ? sayisalTutar
      : Number((sayisalTutar / seciliYerelKisiler.length).toFixed(2));
  }, [tahsilatMi, sayisalTutar, seciliYerelKisiler.length, paylasimTipi]);

  const yapistirilanListeyiEkle = () => {
    if (ayristirma.kisiler.length === 0) return;
    setSeciliYerelKisiler((onceki) => {
      const harita = new Map(onceki.map((k) => [k.telefon, k]));
      for (const k of ayristirma.kisiler) {
        harita.set(k.telefon, {
          id: `liste-${k.telefon}`,
          adSoyad: k.adSoyad,
          telefon: k.telefon,
          ...(k.etiket ? { etiket: k.etiket } : {}),
        });
      }
      return Array.from(harita.values());
    });
    setHamListe('');
    setYapistirAcik(false);
    setYapistirBilgi(`${ayristirma.kisiler.length} kişi listeye eklendi.`);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  return (
    <View
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: tema.sinir,
        borderRadius: 14,
        padding: 12,
        marginBottom: 12,
        gap: 10,
      }}
    >
      {/* 2 Sade Seçenek: Tek Kişi | Çoklu Kişi */}
      {topluYetkiliMi ? (
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: tema.kart,
            borderRadius: 10,
            padding: 3,
            borderWidth: 1,
            borderColor: tema.sinir,
            gap: 4,
          }}
        >
          {(
            [
              ['tek_kisi', 'Tek Kişi'],
              ['rehber_coklu', 'Çoklu Kişi'],
            ] as const
          ).map(([kod, etiket]) => {
            const aktif = misafirAltMod === kod;
            return (
              <TouchableOpacity
                key={kod}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setMisafirAltMod(kod);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 7,
                  paddingHorizontal: 6,
                  borderRadius: 8,
                  alignItems: 'center',
                  backgroundColor: aktif
                    ? tema.monokromButonZemin
                    : 'transparent',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: aktif ? tema.monokromButonYazi : tema.ikincilMetin,
                  }}
                >
                  {etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {misafirAltMod === 'tek_kisi' ? (
        <>
          <TouchableOpacity
            testID="tek-kisi-rehber-buton"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setRehberSeciciAcik(true);
            }}
            style={[
              styles.ikincilButon,
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 10,
              },
            ]}
          >
            <Ionicons name="people-outline" size={16} color={tema.vurgu} />
            <Text style={[styles.ikincilButonYazi, { color: tema.vurgu }]}>
              Telefon Rehberinden Seç
            </Text>
          </TouchableOpacity>

          <View>
            <Text style={[styles.alanEtiketi, { marginBottom: 4 }]}>
              Kişi / Müşteri Adı
            </Text>
            <TextInput
              style={styles.girdi}
              placeholder="Örn: Ahmet Yılmaz"
              placeholderTextColor={tema.solukMetin}
              value={misafirAliciAdi}
              onChangeText={setMisafirAliciAdi}
            />
          </View>
          <View>
            <Text style={[styles.alanEtiketi, { marginBottom: 4 }]}>
              Telefon Numarası (05XX...)
            </Text>
            <TextInput
              style={styles.girdi}
              placeholder="Örn: 0555 123 45 67"
              placeholderTextColor={tema.solukMetin}
              keyboardType="phone-pad"
              value={misafirAliciTelefon}
              onChangeText={setMisafirAliciTelefon}
            />
          </View>
          <View>
            <Text style={[styles.alanEtiketi, { marginBottom: 4 }]}>
              Anonim Etiket (İsteğe Bağlı)
            </Text>
            <TextInput
              style={styles.girdi}
              placeholder="Örn: Daire 14 veya Müşteri #1"
              placeholderTextColor={tema.solukMetin}
              value={misafirEtiket}
              onChangeText={setMisafirEtiket}
            />
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontSize: 12,
                fontWeight: '600',
                color: tema.metin,
              }}
            >
              Sunucuya telefon gönderme (KVKK gizli mod)
            </Text>
            <Switch
              value={misafirKvkkGizliMod}
              onValueChange={setMisafirKvkkGizliMod}
              trackColor={{ false: tema.sinir, true: tema.basari }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontSize: 12.5,
                fontWeight: '600',
                color: tema.metin,
              }}
            >
              Kaydedince WhatsApp ile gönder
            </Text>
            <Switch
              value={misafirWhatsappGonder}
              onValueChange={setMisafirWhatsappGonder}
              trackColor={{ false: tema.sinir, true: tema.vurgu }}
              thumbColor="#FFFFFF"
            />
          </View>
        </>
      ) : (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              padding: 8,
              borderRadius: 10,
              backgroundColor: tema.basariYumusak,
            }}
          >
            <Ionicons name="lock-closed" size={14} color={tema.basari} />
            <Text
              style={{
                flex: 1,
                fontSize: 11,
                fontWeight: '600',
                color: tema.metin,
              }}
            >
              Rehberiniz yalnızca telefonunuzda kalır; sunucuya telefon
              numarası gönderilmez.
            </Text>
          </View>

          <TouchableOpacity
            testID="coklu-rehber-buton"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setRehberSeciciAcik(true);
            }}
            style={[
              styles.monokromHapButon,
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 10,
              },
            ]}
          >
            <Ionicons
              name="people-outline"
              size={16}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.monokromHapButonYazi}>
              Telefon Rehberinden Çoklu Seç
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.ikincilButon,
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 8,
              },
            ]}
            onPress={() => setYapistirAcik((o) => !o)}
          >
            <Ionicons name="clipboard-outline" size={15} color={tema.vurgu} />
            <Text style={[styles.ikincilButonYazi, { color: tema.vurgu }]}>
              Excel / Liste Yapıştır (İsteğe Bağlı)
            </Text>
          </TouchableOpacity>

          {yapistirAcik ? (
            <View
              style={{
                padding: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.vurgu,
                backgroundColor: tema.kart,
                gap: 8,
              }}
            >
              <TextInput
                multiline
                textAlignVertical="top"
                style={[styles.girdi, { minHeight: 96, fontSize: 12 }]}
                placeholder={
                  'Ahmet Yılmaz, 0532 111 22 33, Daire 14\nAyşe Kaya, 0533 222 33 44, Daire 15'
                }
                placeholderTextColor={tema.placeholder}
                value={hamListe}
                onChangeText={setHamListe}
              />
              {hamListe.trim() ? (
                <Text
                  style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}
                >
                  {ayristirma.kisiler.length} geçerli kişi ·{' '}
                  {ayristirma.atlananSatirSayisi} satır atlandı
                </Text>
              ) : null}
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  { paddingVertical: 9 },
                  ayristirma.kisiler.length === 0 && { opacity: 0.55 },
                ]}
                disabled={ayristirma.kisiler.length === 0}
                onPress={yapistirilanListeyiEkle}
              >
                <Text style={styles.monokromHapButonYazi}>
                  Listeye Ekle ({ayristirma.kisiler.length})
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {yapistirBilgi ? (
            <Text
              style={{ fontSize: 11.5, fontWeight: '700', color: tema.basari }}
            >
              {yapistirBilgi}
            </Text>
          ) : null}

          {seciliYerelKisiler.length > 0 ? (
            <View style={{ gap: 6 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{ fontSize: 12, fontWeight: '700', color: tema.vurgu }}
                >
                  {seciliYerelKisiler.length} kişi seçildi
                </Text>
                <TouchableOpacity onPress={() => setSeciliYerelKisiler([])}>
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: tema.ikincilMetin,
                    }}
                  >
                    Temizle
                  </Text>
                </TouchableOpacity>
              </View>
              {seciliYerelKisiler.slice(0, 5).map((k) => (
                <View
                  key={k.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: tema.kart,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 12, fontWeight: '600', color: tema.metin, flex: 1 }}
                  >
                    {k.adSoyad}
                    {k.etiket ? ` · ${k.etiket}` : ''}
                  </Text>
                  <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                    {telefonGosterimBicimi(k.telefon, true)}
                  </Text>
                </View>
              ))}
              {seciliYerelKisiler.length > 5 ? (
                <Text style={{ fontSize: 11, color: tema.ikincilMetin }}>
                  +{seciliYerelKisiler.length - 5} kişi daha...
                </Text>
              ) : null}
            </View>
          ) : null}

          {tahsilatMi && seciliYerelKisiler.length > 0 ? (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(
                  [
                    ['kisi_basi', 'Kişi Başı Tutar'],
                    ['esit', 'Toplam Tutarı Eşit Böl'],
                  ] as const
                ).map(([kod, etiket]) => {
                  const aktif = paylasimTipi === kod;
                  return (
                    <TouchableOpacity
                      key={kod}
                      style={[
                        styles.filtreHap,
                        { flex: 1, justifyContent: 'center' },
                        aktif && styles.aktifFiltreHap,
                      ]}
                      onPress={() => setPaylasimTipi(kod)}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.filtreYazi,
                          aktif && styles.aktifFiltreYazi,
                        ]}
                      >
                        {etiket}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {kisiBasiOnizleme !== null ? (
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.vurgu,
                  }}
                >
                  {seciliYerelKisiler.length} kişi · Kişi başı:{' '}
                  {tutarBicimle(kisiBasiOnizleme, 'TRY')}
                </Text>
              ) : null}
            </View>
          ) : null}

          {seciliYerelKisiler.length > 0 && setPortalAktif ? (
            <View
              style={{
                marginTop: 4,
                padding: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: portalAktif ? tema.vurgu : tema.sinir,
                backgroundColor: portalAktif ? tema.vurguYumusak : tema.kart,
                gap: 6,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Grup için tek portal linkini aç (İsteğe bağlı)
                </Text>
                <Switch
                  testID="portal-aktif-switch"
                  value={portalAktif}
                  onValueChange={setPortalAktif}
                  trackColor={{ false: tema.sinir, true: tema.vurgu }}
                />
              </View>
              <Text
                style={{
                  fontSize: 11.5,
                  color: tema.ikincilMetin,
                  lineHeight: 16,
                }}
              >
                Açılırsa kişiler gruba attığınız tek linkten Telefon + Etiket
                girerek kartını bulur. Hassas/özel borçlar için kapalı bırakıp
                kişiye özel link gönderin.
              </Text>
            </View>
          ) : null}
        </>
      )}

      <TelefonRehberiSecici
        acikMi={rehberSeciciAcik}
        tekliMod={misafirAltMod === 'tek_kisi'}
        baslangicSecili={misafirAltMod === 'rehber_coklu' ? seciliYerelKisiler : []}
        tema={tema}
        styles={styles}
        onKapat={() => setRehberSeciciAcik(false)}
        onSecimUygula={(secilenler) => {
          if (misafirAltMod === 'tek_kisi') {
            const ilk = secilenler[0];
            if (ilk) {
              setMisafirAliciAdi(ilk.adSoyad);
              setMisafirAliciTelefon(ilk.telefon);
            }
          } else {
            setSeciliYerelKisiler(secilenler);
          }
        }}
      />
    </View>
  );
}
