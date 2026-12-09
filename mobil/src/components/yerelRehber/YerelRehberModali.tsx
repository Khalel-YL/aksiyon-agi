import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelKisi,
  telefonGosterimBicimi,
  telefonNormalizeEtTr,
  topluListeAyristir,
  yerelKisiEkleVeyaGuncelle,
  yerelKisiGrupGuncelle,
  yerelKisiSil,
  yerelKisileriGetir,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { PanelGorunumu } from '../../types';
import { BottomSheetKapsayici } from '../BottomSheetKapsayici';
import { YerelRehberYedekBolumu } from './YerelRehberYedekBolumu';

interface YerelRehberModaliProps {
  panel: PanelGorunumu | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onBilgiNotu?: (mesaj: string) => void;
  onKapat: () => void;
}

export function YerelRehberModali({
  panel,
  tema,
  styles,
  blurTargetRef,
  onBilgiNotu,
  onKapat,
}: YerelRehberModaliProps) {
  const [sekme, setSekme] = useState<'kisilerim' | 'toplu_yapistir' | 'yedek'>(
    'kisilerim'
  );
  const [kisiler, setKisiler] = useState<YerelKisi[]>([]);
  const [aramaMetni, setAramaMetni] = useState('');
  const [seciliGrup, setSeciliGrup] = useState<string>('Tümü');

  // Tekil kişi ekleme formu
  const [ekleAcik, setEkleAcik] = useState(false);
  const [yeniAd, setYeniAd] = useState('');
  const [yeniTelefon, setYeniTelefon] = useState('');
  const [yeniEtiket, setYeniEtiket] = useState('');
  const [yeniGrup, setYeniGrup] = useState('');
  const [hataMesaji, setHataMesaji] = useState('');

  // Grup düzenleme satırı
  const [grupDuzenleKisiId, setGrupDuzenleKisiId] = useState<string | null>(null);
  const [grupDuzenleMetin, setGrupDuzenleMetin] = useState('');

  // Toplu yapıştırma sekmesi
  const [hamListeMetni, setHamListeMetni] = useState('');
  const [topluGrupAdi, setTopluGrupAdi] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);

  useEffect(() => {
    if (!panel) {
      setSekme('kisilerim');
      setAramaMetni('');
      setSeciliGrup('Tümü');
      setEkleAcik(false);
      setHataMesaji('');
      setGrupDuzenleKisiId(null);
      return;
    }
    let iptal = false;
    yerelKisileriGetir(panel.id)
      .then((liste) => {
        if (!iptal) setKisiler(liste);
      })
      .catch((err) => {
        console.warn('[YerelRehberModali] Liste okunamadı:', err);
      });
    return () => {
      iptal = true;
    };
  }, [panel?.id]);

  const gruplar = useMemo(() => {
    const kume = new Set<string>();
    for (const k of kisiler) {
      if (k.grupAdi?.trim()) kume.add(k.grupAdi.trim());
    }
    return ['Tümü', ...Array.from(kume).sort((a, b) => a.localeCompare(b, 'tr'))];
  }, [kisiler]);

  const filtrelenmisKisiler = useMemo(() => {
    const q = aramaMetni.trim().toLocaleLowerCase('tr-TR');
    return kisiler.filter((k) => {
      if (seciliGrup !== 'Tümü' && (k.grupAdi?.trim() || '') !== seciliGrup) {
        return false;
      }
      if (!q) return true;
      return (
        k.adSoyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.telefon.includes(q) ||
        (k.etiket ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.grupAdi ?? '').toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [kisiler, seciliGrup, aramaMetni]);

  const ayristirmaOnizleme = useMemo(
    () => topluListeAyristir(hamListeMetni),
    [hamListeMetni]
  );

  const tekilKisiKaydet = async () => {
    if (!panel) return;
    setHataMesaji('');
    const normTel = telefonNormalizeEtTr(yeniTelefon);
    if (!yeniAd.trim()) {
      setHataMesaji('Ad Soyad boş bırakılamaz.');
      return;
    }
    if (!normTel) {
      setHataMesaji('Geçerli bir cep telefonu numarası giriniz (05XX...).');
      return;
    }
    setKaydediliyor(true);
    try {
      const guncel = await yerelKisiEkleVeyaGuncelle(panel.id, [
        {
          adSoyad: yeniAd.trim(),
          telefon: normTel,
          etiket: yeniEtiket.trim() || undefined,
          grupAdi: yeniGrup.trim() || undefined,
        },
      ]);
      setKisiler(guncel);
      setYeniAd('');
      setYeniTelefon('');
      setYeniEtiket('');
      setYeniGrup('');
      setEkleAcik(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onBilgiNotu?.('Kişi cihaz rehberine kaydedildi.');
    } catch (err: unknown) {
      setHataMesaji(
        err instanceof Error ? err.message : 'Kişi cihaza kaydedilemedi.'
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  const topluListeyiKaydet = async () => {
    if (!panel) return;
    setHataMesaji('');
    if (ayristirmaOnizleme.kisiler.length === 0) {
      setHataMesaji('Kaydedilecek geçerli telefonlu satır bulunamadı.');
      return;
    }
    setKaydediliyor(true);
    try {
      const temizGrup = topluGrupAdi.trim() || undefined;
      const guncel = await yerelKisiEkleVeyaGuncelle(
        panel.id,
        ayristirmaOnizleme.kisiler.map((k) => ({
          ...k,
          grupAdi: temizGrup,
        }))
      );
      setKisiler(guncel);
      const eklenenAdet = ayristirmaOnizleme.kisiler.length;
      setHamListeMetni('');
      setTopluGrupAdi('');
      setSekme('kisilerim');
      if (temizGrup) setSeciliGrup(temizGrup);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onBilgiNotu?.(
        `${eklenenAdet} kişi cihaz içi rehbere kaydedildi (sunucuya gönderilmedi).`
      );
    } catch (err: unknown) {
      setHataMesaji(
        err instanceof Error ? err.message : 'Toplu liste cihaza kaydedilemedi.'
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  const kisiKaldir = async (kisiId: string) => {
    if (!panel) return;
    const guncel = await yerelKisiSil(panel.id, kisiId);
    setKisiler(guncel);
    Haptics.selectionAsync().catch(() => {});
  };

  const kisiGrupKaydet = async (kisiId: string) => {
    if (!panel) return;
    const guncel = await yerelKisiGrupGuncelle(
      panel.id,
      kisiId,
      grupDuzenleMetin
    );
    setKisiler(guncel);
    setGrupDuzenleKisiId(null);
    setGrupDuzenleMetin('');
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
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik}>Cihaz İçi Kişi Rehberi</Text>
          {panel ? (
            <Text style={styles.panelEtiket} numberOfLines={1}>
              {panel.ad} · {kisiler.length} kayıtlı kişi
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {/* Şeffaf KVKK Rozeti */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 12,
          paddingVertical: 9,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: tema.basari,
          backgroundColor: tema.basariYumusak,
          marginBottom: 10,
        }}
      >
        <Ionicons name="lock-closed" size={15} color={tema.basari} />
        <Text
          style={{
            flex: 1,
            fontSize: 11.5,
            fontWeight: '600',
            color: tema.metin,
            lineHeight: 16,
          }}
        >
          Cihaz İçi Rehber: Bu liste yalnızca telefonunuzda saklanır, sunucuya
          aktarılmaz.
        </Text>
      </View>

      {/* 3 Sekme */}
      <View
        style={{
          flexDirection: 'row',
          padding: 4,
          borderRadius: 12,
          backgroundColor: tema.ikincilYuzey,
          borderWidth: 1,
          borderColor: tema.sinir,
          marginBottom: 10,
          gap: 4,
        }}
      >
        {(
          [
            ['kisilerim', `Kişilerim (${kisiler.length})`],
            ['toplu_yapistir', 'Toplu Yapıştır'],
            ['yedek', 'Yedekle / Geri Yükle'],
          ] as const
        ).map(([kod, etiket]) => {
          const aktif = sekme === kod;
          return (
            <TouchableOpacity
              key={kod}
              onPress={() => {
                setHataMesaji('');
                setSekme(kod);
              }}
              style={{
                flex: 1,
                paddingVertical: 8,
                paddingHorizontal: 6,
                borderRadius: 9,
                alignItems: 'center',
                backgroundColor: aktif ? tema.monokromButonZemin : 'transparent',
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

      <ScrollView
        style={{ maxHeight: 430 }}
        contentContainerStyle={{ paddingBottom: 16, gap: 10 }}
        showsVerticalScrollIndicator={false}
      >
        {sekme === 'kisilerim' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 11,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                }}
              >
                <Ionicons name="search-outline" size={16} color={tema.solukMetin} />
                <TextInput
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    fontSize: 13,
                    color: tema.metin,
                  }}
                  placeholder="Ad, telefon, etiket veya grup ara..."
                  placeholderTextColor={tema.placeholder}
                  value={aramaMetni}
                  onChangeText={setAramaMetni}
                />
              </View>
              <TouchableOpacity
                onPress={() => setEkleAcik((o) => !o)}
                style={[
                  styles.monokromHapButon,
                  { paddingHorizontal: 12, paddingVertical: 10 },
                ]}
              >
                <Ionicons
                  name={ekleAcik ? 'remove' : 'person-add-outline'}
                  size={15}
                  color={tema.monokromButonYazi}
                />
                <Text style={styles.monokromHapButonYazi}>Ekle</Text>
              </TouchableOpacity>
            </View>

            {ekleAcik ? (
              <View
                style={{
                  padding: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                  gap: 8,
                }}
              >
                <TextInput
                  style={styles.girdi}
                  placeholder="Ad Soyad (örn: Ahmet Yılmaz)"
                  placeholderTextColor={tema.placeholder}
                  value={yeniAd}
                  onChangeText={setYeniAd}
                />
                <TextInput
                  style={styles.girdi}
                  placeholder="Telefon (örn: 0532 111 22 33)"
                  placeholderTextColor={tema.placeholder}
                  keyboardType="phone-pad"
                  value={yeniTelefon}
                  onChangeText={setYeniTelefon}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.girdi, { flex: 1 }]}
                    placeholder="Anonim Etiket (örn: Daire 14)"
                    placeholderTextColor={tema.placeholder}
                    value={yeniEtiket}
                    onChangeText={setYeniEtiket}
                  />
                  <TextInput
                    style={[styles.girdi, { flex: 1 }]}
                    placeholder="Grup (örn: A Blok)"
                    placeholderTextColor={tema.placeholder}
                    value={yeniGrup}
                    onChangeText={setYeniGrup}
                  />
                </View>
                <TouchableOpacity
                  style={[styles.anaButon, { marginTop: 2 }]}
                  disabled={kaydediliyor}
                  onPress={() => void tekilKisiKaydet()}
                >
                  <Text style={styles.anaButonYazi}>
                    {kaydediliyor ? 'Kaydediliyor...' : 'Cihaza Kaydet'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {gruplar.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {gruplar.map((g) => {
                  const aktif = seciliGrup === g;
                  return (
                    <TouchableOpacity
                      key={g}
                      style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                      onPress={() => setSeciliGrup(g)}
                    >
                      <Text
                        style={[
                          styles.filtreYazi,
                          aktif && styles.aktifFiltreYazi,
                        ]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            {hataMesaji ? (
              <Text style={styles.hataYazi}>{hataMesaji}</Text>
            ) : null}

            {filtrelenmisKisiler.length === 0 ? (
              <View
                style={{
                  padding: 18,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Ionicons
                  name="people-outline"
                  size={24}
                  color={tema.solukMetin}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: tema.ikincilMetin,
                    textAlign: 'center',
                  }}
                >
                  {kisiler.length === 0
                    ? 'Rehber boş. Tek tek ekleyebilir veya Excel/Liste sekmesinden yüzlerce kişiyi tek hamlede yapıştırabilirsiniz.'
                    : 'Arama kriterine uyan kişi bulunamadı.'}
                </Text>
              </View>
            ) : (
              filtrelenmisKisiler.map((kisi) => (
                <View
                  key={kisi.id}
                  style={{
                    padding: 11,
                    borderRadius: 13,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                    gap: 6,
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
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                      >
                        {kisi.adSoyad}
                        {kisi.etiket ? ` · ${kisi.etiket}` : ''}
                      </Text>
                      <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                        {telefonGosterimBicimi(kisi.telefon)}
                        {kisi.grupAdi ? ` · ${kisi.grupAdi}` : ''}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        accessibilityLabel={`${kisi.adSoyad} grup ata`}
                        onPress={() => {
                          if (grupDuzenleKisiId === kisi.id) {
                            setGrupDuzenleKisiId(null);
                          } else {
                            setGrupDuzenleKisiId(kisi.id);
                            setGrupDuzenleMetin(kisi.grupAdi ?? '');
                          }
                        }}
                        style={{
                          padding: 7,
                          borderRadius: 9,
                          backgroundColor: tema.kart,
                          borderWidth: 1,
                          borderColor: tema.sinir,
                        }}
                      >
                        <Ionicons
                          name="pricetag-outline"
                          size={14}
                          color={tema.vurgu}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityLabel={`${kisi.adSoyad} sil`}
                        onPress={() => void kisiKaldir(kisi.id)}
                        style={{
                          padding: 7,
                          borderRadius: 9,
                          backgroundColor: tema.hataYumusak,
                        }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={14}
                          color={tema.hata}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {grupDuzenleKisiId === kisi.id ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                      <TextInput
                        style={[styles.girdi, { flex: 1, paddingVertical: 7 }]}
                        placeholder="Grup adı (boş = kaldır)"
                        placeholderTextColor={tema.placeholder}
                        value={grupDuzenleMetin}
                        onChangeText={setGrupDuzenleMetin}
                      />
                      <TouchableOpacity
                        style={[
                          styles.monokromHapButon,
                          { paddingHorizontal: 12 },
                        ]}
                        onPress={() => void kisiGrupKaydet(kisi.id)}
                      >
                        <Text style={styles.monokromHapButonYazi}>Kaydet</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : sekme === 'toplu_yapistir' ? (
          <>
            <View style={{ gap: 6 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Excel, CSV veya Düz Liste Yapıştırın
              </Text>
              <TextInput
                multiline
                textAlignVertical="top"
                style={[
                  styles.girdi,
                  { minHeight: 150, paddingTop: 10, fontSize: 12.5 },
                ]}
                placeholder={
                  'Ahmet Yılmaz, 0532 111 22 33, Daire 14\nAyşe Kaya, 0533 222 33 44, Daire 15'
                }
                placeholderTextColor={tema.placeholder}
                value={hamListeMetni}
                onChangeText={setHamListeMetni}
              />
            </View>

            <View style={{ gap: 4 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Grup Adı (İsteğe Bağlı)
              </Text>
              <TextInput
                style={styles.girdi}
                placeholder="Örn: A Blok, Müşteriler, 4-B Velileri"
                placeholderTextColor={tema.placeholder}
                value={topluGrupAdi}
                onChangeText={setTopluGrupAdi}
              />
            </View>

            {hamListeMetni.trim().length > 0 ? (
              <View
                style={{
                  padding: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor:
                    ayristirmaOnizleme.kisiler.length > 0
                      ? tema.basari
                      : tema.uyari,
                  backgroundColor:
                    ayristirmaOnizleme.kisiler.length > 0
                      ? tema.basariYumusak
                      : tema.uyariYumusak,
                }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  {ayristirmaOnizleme.kisiler.length} geçerli kişi algılandı ·{' '}
                  {ayristirmaOnizleme.atlananSatirSayisi} satır atlandı
                  {ayristirmaOnizleme.mukerrerSayisi > 0
                    ? ` · ${ayristirmaOnizleme.mukerrerSayisi} mükerrer elendi`
                    : ''}
                </Text>
              </View>
            ) : null}

            {hataMesaji ? (
              <Text style={styles.hataYazi}>{hataMesaji}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.anaButon,
                (kaydediliyor || ayristirmaOnizleme.kisiler.length === 0) && {
                  opacity: 0.65,
                },
              ]}
              disabled={kaydediliyor}
              onPress={() => void topluListeyiKaydet()}
            >
              <Ionicons
                name="save-outline"
                size={17}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>
                {kaydediliyor ? 'Kaydediliyor...' : 'Cihaza Kaydet'}
              </Text>
            </TouchableOpacity>
          </>
        ) : panel ? (
          <YerelRehberYedekBolumu
            panelId={panel.id}
            tema={tema}
            styles={styles}
            onBilgiNotu={onBilgiNotu}
            onGeriYuklendi={async () => {
              const guncel = await yerelKisileriGetir(panel.id);
              setKisiler(guncel);
            }}
          />
        ) : null}
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
