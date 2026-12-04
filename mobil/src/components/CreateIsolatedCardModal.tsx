import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createIsolatedCard } from '../services/personalPrivacyService';
import { UygulamaStilleri, createStyles } from '../styles';
import { Tema, useUygulamaTemasi } from '../theme';
import {
  CardTemplate,
  EnrichedConnection,
  RELATION_LABELS,
  VISIBILITY_META,
} from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface CreateIsolatedCardModalProps {
  visible: boolean;
  acceptedConnections: EnrichedConnection[];
  onClose: () => void;
  onCreated: () => void;
  tema?: Tema;
  styles?: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

type CemberGrubu = 'cekirdek_aile' | 'genis_aile' | 'arkadas_cevre';
type HizliTarihSecenegi = 'tarih_yok' | 'bugun' | 'yarin' | 'hafta_sonu' | 'ozel';

const CEMBER_SECENEKLERI: {
  deger: CemberGrubu;
  etiket: string;
  aciklama: string;
  ikon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    deger: 'cekirdek_aile',
    etiket: 'Çekirdek Aile',
    aciklama: 'Eş ve hane içi özel planlar',
    ikon: 'home-outline',
  },
  {
    deger: 'genis_aile',
    etiket: 'Geniş Aile',
    aciklama: 'Anne, baba, kardeş, akraba',
    ikon: 'heart-outline',
  },
  {
    deger: 'arkadas_cevre',
    etiket: 'Arkadaş & Çevre',
    aciklama: 'Eş dost, sosyal çevre',
    ikon: 'people-outline',
  },
];

const HIZLI_TARIH_CIPLERI: {
  deger: HizliTarihSecenegi;
  etiket: string;
}[] = [
  { deger: 'tarih_yok', etiket: 'Tarih Yok' },
  { deger: 'bugun', etiket: 'Bugün' },
  { deger: 'yarin', etiket: 'Yarın' },
  { deger: 'hafta_sonu', etiket: 'Hafta Sonu' },
  { deger: 'ozel', etiket: 'Özel' },
];

export function CreateIsolatedCardModal({
  visible,
  acceptedConnections,
  onClose,
  onCreated,
  tema: disTema,
  styles: disStyles,
  blurTargetRef,
}: CreateIsolatedCardModalProps) {
  const varsayilanTema = useUygulamaTemasi('bireysel');
  const tema = disTema ?? varsayilanTema;
  const styles = useMemo(
    () => disStyles ?? createStyles(tema),
    [disStyles, tema]
  );

  const [cemberGrubu, setCemberGrubu] = useState<CemberGrubu>('cekirdek_aile');
  const [sadeceEs, setSadeceEs] = useState(true);
  const [title, setTitle] = useState('');
  const [notMetni, setNotMetni] = useState('');
  const [mikrofonIpucu, setMikrofonIpucu] = useState(false);
  const [seciliTarihCipi, setSeciliTarihCipi] =
    useState<HizliTarihSecenegi>('tarih_yok');
  const [tarihMetni, setTarihMetni] = useState('');
  const [seciliUyeIdleri, setSeciliUyeIdleri] = useState<string[]>([]);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');

  const notInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const tarihInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);

  const guvenliBaglantilar = useMemo(
    () => acceptedConnections ?? [],
    [acceptedConnections]
  );

  const onayliEs = useMemo(
    () =>
      guvenliBaglantilar.find(
        (c) => c.connection?.relation_type === 'spouse'
      ) ?? null,
    [guvenliBaglantilar]
  );

  const gecerliSablon: CardTemplate =
    cemberGrubu === 'cekirdek_aile'
      ? sadeceEs
        ? 'spouse_only'
        : 'family_plan'
      : 'custom_group';

  const oncekiVisibleRef = useRef(false);
  const tarihOdakZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mikrofonIpucuZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const zamanlayicilariTemizle = () => {
    if (tarihOdakZamanlayiciRef.current) {
      clearTimeout(tarihOdakZamanlayiciRef.current);
      tarihOdakZamanlayiciRef.current = null;
    }
    if (mikrofonIpucuZamanlayiciRef.current) {
      clearTimeout(mikrofonIpucuZamanlayiciRef.current);
      mikrofonIpucuZamanlayiciRef.current = null;
    }
  };

  useEffect(() => {
    if (!visible) {
      zamanlayicilariTemizle();
    }
    return () => {
      zamanlayicilariTemizle();
    };
  }, [visible]);

  useEffect(() => {
    const onceki = oncekiVisibleRef.current;
    oncekiVisibleRef.current = visible;
    if (!onceki && visible) {
      setCemberGrubu('cekirdek_aile');
      setSadeceEs(Boolean(onayliEs));
      setTitle('');
      setNotMetni('');
      setMikrofonIpucu(false);
      setSeciliTarihCipi('tarih_yok');
      setTarihMetni('');
      setSeciliUyeIdleri([]);
      setKaydediliyor(false);
      setHataMesaji('');
    }
  }, [visible, onayliEs]);

  const uyeSecimDegistir = (authUserId: string) => {
    setSeciliUyeIdleri((onceki) =>
      onceki.includes(authUserId)
        ? onceki.filter((id) => id !== authUserId)
        : [...onceki, authUserId]
    );
  };

  const hizliTarihSec = (secenek: HizliTarihSecenegi) => {
    setSeciliTarihCipi(secenek);
    Haptics.selectionAsync().catch(() => {});
    if (secenek === 'tarih_yok') {
      setTarihMetni('');
    } else if (secenek === 'bugun') {
      setTarihMetni('Bugün');
    } else if (secenek === 'yarin') {
      setTarihMetni('Yarın');
    } else if (secenek === 'hafta_sonu') {
      setTarihMetni('Hafta Sonu');
    } else if (secenek === 'ozel') {
      if (tarihOdakZamanlayiciRef.current) {
        clearTimeout(tarihOdakZamanlayiciRef.current);
      }
      tarihOdakZamanlayiciRef.current = setTimeout(() => {
        tarihInputRef.current?.focus();
        tarihOdakZamanlayiciRef.current = null;
      }, 60);
    }
  };

  const mikrofonKisayolDokun = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMikrofonIpucu(true);
    notInputRef.current?.focus();
    if (mikrofonIpucuZamanlayiciRef.current) {
      clearTimeout(mikrofonIpucuZamanlayiciRef.current);
    }
    mikrofonIpucuZamanlayiciRef.current = setTimeout(() => {
      setMikrofonIpucu(false);
      mikrofonIpucuZamanlayiciRef.current = null;
    }, 3000);
  };

  const seciliAliciAdlari = useMemo(() => {
    if (gecerliSablon === 'spouse_only') {
      return onayliEs ? [onayliEs.otherFullName?.trim() || 'Eş'] : [];
    }
    return guvenliBaglantilar
      .filter((c) => seciliUyeIdleri.includes(c.otherAuthUserId))
      .map((c) => c.otherFullName?.trim() || 'Bağlantı');
  }, [gecerliSablon, onayliEs, guvenliBaglantilar, seciliUyeIdleri]);

  const gonderilebilirMi =
    title.trim().length > 0 &&
    !kaydediliyor &&
    (gecerliSablon === 'spouse_only'
      ? Boolean(onayliEs)
      : seciliUyeIdleri.length > 0);

  const kartOlustur = async () => {
    if (!gonderilebilirMi) return;
    setKaydediliyor(true);
    setHataMesaji('');

    try {
      const content: Record<string, unknown> = {};
      if (notMetni.trim()) content.not = notMetni.trim();
      if (tarihMetni.trim()) content.tarih = tarihMetni.trim();

      await createIsolatedCard({
        template: gecerliSablon,
        title: title.trim(),
        content,
        targetMemberIds:
          gecerliSablon === 'spouse_only' ? [] : seciliUyeIdleri,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCreated();
      onClose();
    } catch (e: any) {
      setHataMesaji(e?.message ?? 'İzole kart oluşturulamadı.');
    } finally {
      setKaydediliyor(false);
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={visible}
      onKapat={onClose}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik}>Yeni İzole Kart</Text>
          <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
            Yalnızca seçili çemberle paylaşılan özel kart
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onClose}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>1. Paylaşım Çemberi</Text>
        <View style={{ gap: 8, marginBottom: 10 }}>
          {CEMBER_SECENEKLERI.map((secenek) => {
            const aktif = cemberGrubu === secenek.deger;
            return (
              <TouchableOpacity
                key={secenek.deger}
                activeOpacity={0.85}
                onPress={() => {
                  setCemberGrubu(secenek.deger);
                  setHataMesaji('');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 13,
                  paddingVertical: 10,
                  borderRadius: 14,
                  borderWidth: aktif ? 1.5 : 1,
                  borderColor: aktif ? '#FF385C' : tema.sinir,
                  backgroundColor: aktif
                    ? 'rgba(255, 56, 92, 0.08)'
                    : tema.ikincilYuzey,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: tema.kart,
                  }}
                >
                  <Ionicons
                    name={secenek.ikon}
                    size={17}
                    color={aktif ? '#FF385C' : tema.solukMetin}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                  >
                    {secenek.etiket}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: tema.ikincilMetin,
                      marginTop: 1,
                    }}
                  >
                    {secenek.aciklama}
                  </Text>
                </View>
                <Ionicons
                  name={aktif ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={aktif ? '#FF385C' : tema.solukMetin}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {cemberGrubu === 'cekirdek_aile' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 13,
              paddingVertical: 10,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: sadeceEs ? '#FF385C' : tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              marginBottom: 12,
              gap: 10,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: tema.metin,
                }}
              >
                Sadece Eş (İkimiz Arasında)
              </Text>
              <Text style={{ fontSize: 11, color: tema.ikincilMetin, marginTop: 1 }}>
                {sadeceEs
                  ? 'Açıksa yalnızca onaylı eş görür'
                  : 'Kapalıysa seçili tüm çekirdek aile görür'}
              </Text>
            </View>
            <Switch
              value={sadeceEs}
              onValueChange={(val) => {
                setSadeceEs(val);
                Haptics.selectionAsync().catch(() => {});
              }}
              trackColor={{ false: tema.sinir, true: '#FF385C' }}
              thumbColor="#FFFFFF"
            />
          </View>
        ) : null}

        {gecerliSablon === 'spouse_only' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: onayliEs ? tema.basari : tema.uyari,
              backgroundColor: onayliEs
                ? tema.basariYumusak
                : tema.uyariYumusak,
              marginBottom: 14,
            }}
          >
            <Ionicons
              name={onayliEs ? 'lock-closed' : 'alert-circle-outline'}
              size={18}
              color={onayliEs ? tema.basari : tema.uyari}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 12.5,
                fontWeight: '600',
                lineHeight: 18,
                color: tema.metin,
              }}
            >
              {onayliEs
                ? `Yalnızca onaylı eşin (${onayliEs.otherFullName?.trim() || 'Eş'}) görebilir. Başka kişi eklenemez.`
                : 'Onaylı bir eş bağlantısı bulunamadı. Önce Çember & Gizlilik üzerinden eş bağlantısını onaylayın.'}
            </Text>
          </View>
        ) : (
          <View style={{ marginBottom: 14, gap: 8 }}>
            <Text style={[styles.alanEtiketi, { marginBottom: 2 }]}>
              2. Görecek Kişileri Seç
            </Text>

            {guvenliBaglantilar.length === 0 ? (
              <Text style={styles.panelEtiket}>
                Henüz onaylı bireysel bağlantın bulunmuyor.
              </Text>
            ) : (
              <View style={{ gap: 6 }}>
                {guvenliBaglantilar.map((baglanti) => {
                  const secili = seciliUyeIdleri.includes(
                    baglanti.otherAuthUserId
                  );
                  const iliski =
                    RELATION_LABELS[baglanti.connection?.relation_type] ??
                    'Bağlantı';
                  const mod =
                    baglanti.privacyControl?.visibility_mode ?? 'full';
                  const kisitliVeyaGorunmez =
                    mod === 'restricted' || mod === 'invisible';
                  const modMeta = VISIBILITY_META[mod] ?? VISIBILITY_META.full;

                  return (
                    <TouchableOpacity
                      key={baglanti.connection.id}
                      activeOpacity={0.85}
                      onPress={() => uyeSecimDegistir(baglanti.otherAuthUserId)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: secili ? '#FF385C' : tema.sinir,
                        backgroundColor: secili
                          ? 'rgba(255, 56, 92, 0.10)'
                          : tema.ikincilYuzey,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: tema.metin,
                          }}
                          numberOfLines={1}
                        >
                          {baglanti.otherFullName?.trim() || 'Bağlantı'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: tema.ikincilMetin,
                            marginTop: 1,
                          }}
                        >
                          {iliski}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        {kisitliVeyaGorunmez ? (
                          <View
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: 999,
                              backgroundColor: modMeta.softColor,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '700',
                                color: modMeta.color,
                              }}
                            >
                              {modMeta.label}
                            </Text>
                          </View>
                        ) : null}
                        <Ionicons
                          name={secili ? 'checkbox' : 'square-outline'}
                          size={20}
                          color={secili ? '#FF385C' : tema.solukMetin}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 10,
                backgroundColor:
                  seciliAliciAdlari.length > 0
                    ? tema.ikincilYuzey
                    : tema.uyariYumusak,
                borderWidth: 1,
                borderColor:
                  seciliAliciAdlari.length > 0 ? tema.sinir : tema.uyari,
              }}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '600',
                  lineHeight: 16,
                  color:
                    seciliAliciAdlari.length > 0
                      ? tema.ikincilMetin
                      : tema.uyari,
                }}
              >
                {seciliAliciAdlari.length > 0
                  ? `Alıcı Özeti (${seciliAliciAdlari.length}): ${seciliAliciAdlari.join(', ')} — diğer bağlantılar göremez.`
                  : 'Paylaşmak için en az 1 alıcı seçmelisiniz; alıcı seçilmeden kart gönderilemez.'}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.alanEtiketi}>Başlık</Text>
        <TextInput
          style={styles.girdi}
          value={title}
          onChangeText={setTitle}
          placeholder="Örn: Hafta sonu aile planı veya ortak alışveriş"
          placeholderTextColor={tema.placeholder}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={styles.alanEtiketi}>Kısa Not (İsteğe Bağlı)</Text>
          <TouchableOpacity
            onPress={mikrofonKisayolDokun}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
            }}
          >
            <Ionicons name="mic-outline" size={14} color="#FF385C" />
            <Text style={{ fontSize: 11, fontWeight: '600', color: tema.metin }}>
              Dikte
            </Text>
          </TouchableOpacity>
        </View>
        {mikrofonIpucu ? (
          <Text
            style={{
              fontSize: 11,
              color: tema.ikincilMetin,
              marginBottom: 6,
            }}
          >
            Klavyedeki mikrofon simgesine dokunarak sesli not yazdırabilirsin.
          </Text>
        ) : null}
        <TextInput
          ref={notInputRef}
          style={[styles.girdi, { minHeight: 72, textAlignVertical: 'top' }]}
          value={notMetni}
          onChangeText={setNotMetni}
          placeholder="Kısa detay veya hatırlatma notu..."
          placeholderTextColor={tema.placeholder}
          multiline
        />

        <Text style={styles.alanEtiketi}>Tarih / Saat (İsteğe Bağlı)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 7, paddingBottom: 8 }}
        >
          {HIZLI_TARIH_CIPLERI.map((cip) => {
            const aktif = seciliTarihCipi === cip.deger;
            return (
              <TouchableOpacity
                key={cip.deger}
                style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                onPress={() => hizliTarihSec(cip.deger)}
              >
                <Text
                  style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
                >
                  {cip.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TextInput
          ref={tarihInputRef}
          style={styles.girdi}
          value={tarihMetni}
          onChangeText={(metin) => {
            setTarihMetni(metin);
            setSeciliTarihCipi(metin.trim() ? 'ozel' : 'tarih_yok');
          }}
          placeholder="Örn: Cumartesi 14:00"
          placeholderTextColor={tema.placeholder}
        />

        {hataMesaji ? (
          <Text style={[styles.hataYazi, { marginBottom: 8 }]}>
            {hataMesaji}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, !gonderilebilirMi && { opacity: 0.5 }]}
          onPress={kartOlustur}
          disabled={!gonderilebilirMi}
        >
          {kaydediliyor ? (
            <ActivityIndicator size="small" color={tema.monokromButonYazi} />
          ) : (
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
          )}
          <Text style={styles.anaButonYazi}>
            {kaydediliyor ? 'Oluşturuluyor...' : 'İzole Kartı Oluştur'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
