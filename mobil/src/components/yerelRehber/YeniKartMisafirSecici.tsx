import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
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
  yerelKisiEkleVeyaGuncelle,
  yerelKisileriGetir,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { tutarBicimle } from '../../utils/helpers';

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
  misafirRehbereKaydet: boolean;
  setMisafirRehbereKaydet: (v: boolean) => void;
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
  panelId,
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
  misafirRehbereKaydet,
  setMisafirRehbereKaydet,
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
  const [rehberKisileri, setRehberKisileri] = useState<YerelKisi[]>([]);
  const [arama, setArama] = useState('');
  const [yapistirAcik, setYapistirAcik] = useState(false);
  const [hamListe, setHamListe] = useState('');
  const [yeniGrupAdi, setYeniGrupAdi] = useState('');
  const [yapistirBilgi, setYapistirBilgi] = useState('');

  useEffect(() => {
    if (!panelId) {
      setRehberKisileri([]);
      return;
    }
    let iptal = false;
    yerelKisileriGetir(panelId)
      .then((liste) => {
        if (!iptal) setRehberKisileri(liste);
      })
      .catch((err) => {
        console.warn('[YeniKartMisafirSecici] Rehber okunamadı:', err);
      });
    return () => {
      iptal = true;
    };
  }, [panelId]);

  const gruplar = useMemo(() => {
    const harita = new Map<string, YerelKisi[]>();
    for (const k of rehberKisileri) {
      const g = k.grupAdi?.trim();
      if (!g) continue;
      const mevcut = harita.get(g) ?? [];
      mevcut.push(k);
      harita.set(g, mevcut);
    }
    return Array.from(harita.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'tr')
    );
  }, [rehberKisileri]);

  const filtrelenmisKisiler = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    if (!q) return rehberKisileri;
    return rehberKisileri.filter(
      (k) =>
        k.adSoyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.telefon.includes(q) ||
        (k.etiket ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.grupAdi ?? '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [rehberKisileri, arama]);

  const seciliIdKumesi = useMemo(
    () => new Set(seciliYerelKisiler.map((k) => k.id)),
    [seciliYerelKisiler]
  );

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

  const kisiSecimDegistir = (kisi: YerelKisi) => {
    Haptics.selectionAsync().catch(() => {});
    setSeciliYerelKisiler((onceki) =>
      onceki.some((x) => x.id === kisi.id)
        ? onceki.filter((x) => x.id !== kisi.id)
        : [...onceki, kisi]
    );
  };

  const grupSec = (grupKisileri: YerelKisi[]) => {
    Haptics.selectionAsync().catch(() => {});
    setSeciliYerelKisiler((onceki) => {
      const harita = new Map(onceki.map((k) => [k.id, k]));
      for (const k of grupKisileri) harita.set(k.id, k);
      return Array.from(harita.values());
    });
  };

  const listeyiKaydetVeSec = async () => {
    if (!panelId || ayristirma.kisiler.length === 0) return;
    const temizGrup = yeniGrupAdi.trim() || undefined;
    const guncel = await yerelKisiEkleVeyaGuncelle(
      panelId,
      ayristirma.kisiler.map((k) => ({ ...k, grupAdi: temizGrup }))
    );
    setRehberKisileri(guncel);
    const yeniTelKumesi = new Set(ayristirma.kisiler.map((k) => k.telefon));
    const secilecekler = guncel.filter((k) => yeniTelKumesi.has(k.telefon));
    setSeciliYerelKisiler((onceki) => {
      const harita = new Map(onceki.map((k) => [k.id, k]));
      for (const k of secilecekler) harita.set(k.id, k);
      return Array.from(harita.values());
    });
    setHamListe('');
    setYeniGrupAdi('');
    setYapistirAcik(false);
    setYapistirBilgi(
      `${secilecekler.length} kişi cihaza kaydedildi ve seçildi.`
    );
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
      {/* 2 Hızlı Mod: Tek Kişi | Kayıtlı Rehberden Seç */}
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
              ['rehber_coklu', 'Kayıtlı Rehberden Seç'],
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
                fontSize: 12,
                fontWeight: '600',
                color: tema.metin,
              }}
            >
              Cihaz Rehberine Kaydet
            </Text>
            <Switch
              value={misafirRehbereKaydet}
              onValueChange={setMisafirRehbereKaydet}
              trackColor={{ false: tema.sinir, true: tema.vurgu }}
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
              Kaydedince WhatsApp ile web kartını gönder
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
              Sunucuya yalnızca anonim etiketler gider; telefon numaraları
              cihazınızdan çıkmaz.
            </Text>
          </View>

          {/* Grup Hızlı Seçim Çipleri + Excel / Liste Yapıştır Kısayolu */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {rehberKisileri.length > 0 ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  seciliYerelKisiler.length === rehberKisileri.length &&
                    styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  if (seciliYerelKisiler.length === rehberKisileri.length) {
                    setSeciliYerelKisiler([]);
                  } else {
                    setSeciliYerelKisiler(rehberKisileri);
                  }
                }}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    seciliYerelKisiler.length === rehberKisileri.length &&
                      styles.aktifFiltreYazi,
                  ]}
                >
                  Tüm Rehber ({rehberKisileri.length})
                </Text>
              </TouchableOpacity>
            ) : null}

            {gruplar.map(([grupAdi, grupKisileri]) => (
              <TouchableOpacity
                key={grupAdi}
                style={styles.filtreHap}
                onPress={() => grupSec(grupKisileri)}
              >
                <Text style={styles.filtreYazi}>
                  {grupAdi} ({grupKisileri.length})
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[
                styles.filtreHap,
                {
                  borderColor: tema.vurgu,
                  backgroundColor: tema.vurguYumusak,
                },
              ]}
              onPress={() => setYapistirAcik((o) => !o)}
            >
              <Ionicons
                name="clipboard-outline"
                size={13}
                color={tema.vurgu}
              />
              <Text style={[styles.filtreYazi, { color: tema.vurgu }]}>
                Excel / Liste Yapıştır
              </Text>
            </TouchableOpacity>
          </ScrollView>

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
              <TextInput
                style={styles.girdi}
                placeholder="Grup adı (isteğe bağlı)"
                placeholderTextColor={tema.placeholder}
                value={yeniGrupAdi}
                onChangeText={setYeniGrupAdi}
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
                onPress={() => void listeyiKaydetVeSec()}
              >
                <Text style={styles.monokromHapButonYazi}>
                  Cihaza Kaydet ve Seç ({ayristirma.kisiler.length})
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

          {rehberKisileri.length > 0 ? (
            <>
              <TextInput
                style={styles.girdi}
                placeholder="Rehberde ara..."
                placeholderTextColor={tema.placeholder}
                value={arama}
                onChangeText={setArama}
              />
              <ScrollView
                style={{ maxHeight: 150 }}
                nestedScrollEnabled
                contentContainerStyle={{ gap: 6 }}
              >
                {filtrelenmisKisiler.map((kisi) => {
                  const secili = seciliIdKumesi.has(kisi.id);
                  return (
                    <TouchableOpacity
                      key={kisi.id}
                      onPress={() => kisiSecimDegistir(kisi)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: secili ? tema.vurgu : tema.sinir,
                        backgroundColor: secili ? tema.vurguYumusak : tema.kart,
                      }}
                    >
                      <Ionicons
                        name={secili ? 'checkbox' : 'square-outline'}
                        size={16}
                        color={secili ? tema.vurgu : tema.ikincilMetin}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '700',
                            color: tema.metin,
                          }}
                          numberOfLines={1}
                        >
                          {kisi.adSoyad}
                          {kisi.etiket ? ` · ${kisi.etiket}` : ''}
                        </Text>
                        <Text
                          style={{ fontSize: 11, color: tema.ikincilMetin }}
                          numberOfLines={1}
                        >
                          {telefonGosterimBicimi(kisi.telefon, true)}
                          {kisi.grupAdi ? ` · ${kisi.grupAdi}` : ''}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          ) : (
            <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
              Kayıtlı yerel kişi yok. Yukarıdan “Excel / Liste Yapıştır” ile
              hemen ekleyebilirsiniz.
            </Text>
          )}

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
          ) : seciliYerelKisiler.length > 0 ? (
            <Text
              style={{ fontSize: 12, fontWeight: '700', color: tema.vurgu }}
            >
              {seciliYerelKisiler.length} kişi seçildi
            </Text>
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
                Açılırsa kişiler gruba attığınız tek linkten Telefon + Etiket girerek kartını bulur. Hassas/özel borçlar için kapalı bırakıp kişiye özel link gönderin.
              </Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}
