import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { izoleKartBildirimiTetikle } from '../services/bildirimServisi';
import {
  deletePrivateCard,
  deletePrivateCardAttachment,
  getPrivateCardNotes,
  listPrivateCardAttachments,
  privateCardAction,
  updatePrivateCardChecklist,
  uploadPrivateCardAttachment,
  upsertPrivateCardNote,
} from '../services/personalPrivacyService';
import { UygulamaStilleri } from '../styles';
import { supabase } from '../supabase';
import { Tema } from '../theme';
import {
  HazirKartEki,
  IzoleAltMadde,
  PrivateCardAttachmentRow,
  PrivateCardNoteRow,
  PrivateCardTemplate,
  PrivateCardWithMembers,
} from '../types';
import {
  altMaddeKonfigurasyonuGetir,
  kullaniciDostuHataMesaji,
  tutarBicimle,
} from '../utils/helpers';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { KvkkGorselModali } from './KvkkGorselModali';

interface IzoleKartDetayModaliProps {
  kart: PrivateCardWithMembers | null;
  aktifAuthUserId?: string;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onGuncellendi: (bilgiMesaji?: string) => Promise<void> | void;
}

const IZOLE_SABLON_ETIKETI: Record<PrivateCardTemplate, string> = {
  spouse_only: 'Sadece Eş',
  family_plan: 'Aile Planı',
  custom_group: 'Özel Çember',
};

const OZEL_ALAN_ETIKETLERI: Record<string, string> = {
  saat: 'Saat',
  yer_mekan: 'Yer / Mekan',
  takip_dongusu: 'Takip Döngüsü',
  bakim_konusu: 'Bakım Konusu',
  belge_konu: 'Belge Konusu',
  referans_no: 'Referans No',
};

export function IzoleKartDetayModali({
  kart,
  aktifAuthUserId,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onGuncellendi,
}: IzoleKartDetayModaliProps) {
  const [notlar, setNotlar] = useState<PrivateCardNoteRow[]>([]);
  const [notlarYukleniyor, setNotlarYukleniyor] = useState(false);
  const [yanitNotu, setYanitNotu] = useState('');
  const [islemSuruyor, setIslemSuruyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');
  const [maddeler, setMaddeler] = useState<IzoleAltMadde[]>([]);
  const [maddeIslemIndex, setMaddeIslemIndex] = useState<number | null>(null);
  const [mazeretAcikIndex, setMazeretAcikIndex] = useState<number | null>(null);
  const [mazeretGirdisi, setMazeretGirdisi] = useState('');
  const [ekler, setEkler] = useState<PrivateCardAttachmentRow[]>([]);
  const [eklerYukleniyor, setEklerYukleniyor] = useState(false);
  const [ekYukleniyor, setEkYukleniyor] = useState(false);
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [onizlemeEki, setOnizlemeEki] =
    useState<PrivateCardAttachmentRow | null>(null);
  const [siliniyorEkId, setSiliniyorEkId] = useState<string | null>(null);
  const [itirazFormAcik, setItirazFormAcik] = useState(false);
  const [itirazGerekce, setItirazGerekce] = useState('');
  const [gecmisCekmeceAcik, setGecmisCekmeceAcik] = useState(false);

  const ekleriYukle = useCallback(async (cardId: string) => {
    setEklerYukleniyor(true);
    try {
      const liste = await listPrivateCardAttachments(cardId);
      setEkler(liste);
    } catch (err: any) {
      console.warn('[IzoleKartDetayModali] Ekler yüklenemedi:', err);
    } finally {
      setEklerYukleniyor(false);
    }
  }, []);

  const notlariYukle = useCallback(async (cardId: string) => {
    setNotlarYukleniyor(true);
    try {
      const liste = await getPrivateCardNotes(cardId);
      setNotlar(liste);
    } catch (err: any) {
      console.warn('[IzoleKartDetayModali] Notlar yüklenemedi:', err);
    } finally {
      setNotlarYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!kart?.id) {
      setNotlar([]);
      setYanitNotu('');
      setHataMesaji('');
      setMaddeler([]);
      setMaddeIslemIndex(null);
      setMazeretAcikIndex(null);
      setMazeretGirdisi('');
      setEkler([]);
      setDuzenlenecekGorsel(null);
      setOnizlemeEki(null);
      setItirazFormAcik(false);
      setItirazGerekce('');
      return;
    }

    const hamMaddeler = Array.isArray(kart.content?.maddeler)
      ? (kart.content.maddeler as Array<Record<string, unknown>>)
          .filter((m) => m && typeof m.baslik === 'string' && m.baslik.trim())
          .map((m) => ({
            baslik: String(m.baslik).trim(),
            tamamlandi: Boolean(m.tamamlandi),
            mazeret_notu:
              typeof m.mazeret_notu === 'string' ? m.mazeret_notu : null,
          }))
      : [];
    setMaddeler(hamMaddeler);
    setMaddeIslemIndex(null);
    setMazeretAcikIndex(null);
    setMazeretGirdisi('');

    setHataMesaji('');
    setYanitNotu('');
    setDuzenlenecekGorsel(null);
    setOnizlemeEki(null);
    setItirazFormAcik(false);
    setItirazGerekce('');
    setGecmisCekmeceAcik(false);
    void notlariYukle(kart.id);
    void ekleriYukle(kart.id);

    const kanal = supabase
      .channel(`izole-notlar-${kart.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'private_card_notes',
          filter: `card_id=eq.${kart.id}`,
        },
        () => {
          void notlariYukle(kart.id);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'private_card_attachments',
          filter: `card_id=eq.${kart.id}`,
        },
        () => {
          void ekleriYukle(kart.id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(kanal);
    };
  }, [kart?.id, notlariYukle, ekleriYukle]);

  const kartDurumu = kart?.status ?? 'active';
  const tamamlandiMi = kartDurumu === 'completed';
  const onayBekliyorMu = kartDurumu === 'pending_confirm';
  const ihtilafliMi = kartDurumu === 'disputed';
  const ikiliMutabakatMi = kart?.kapanis === 'ikili_mutabakat';
  const olusturanBenMiyim = Boolean(
    aktifAuthUserId && kart && kart.creator_id === aktifAuthUserId
  );
  const icerik = (kart?.content ?? {}) as {
    not?: unknown;
    tarih?: unknown;
    ozel_alanlar?: Record<string, unknown>;
  };
  const aciklamaMetni =
    typeof icerik.not === 'string' ? icerik.not.trim() : '';
  const tarihMetni =
    typeof icerik.tarih === 'string' ? icerik.tarih.trim() : '';
  const ozelAlanGirdileri = Object.entries(icerik.ozel_alanlar ?? {}).filter(
    ([, deger]) => deger !== null && deger !== undefined && String(deger).trim() !== ''
  );

  const maddeDurumDegistir = async (indeks: number) => {
    if (!kart || maddeIslemIndex !== null || islemSuruyor || tamamlandiMi) return;
    const guncelListe = maddeler.map((m, i) =>
      i === indeks ? { ...m, tamamlandi: !m.tamamlandi } : m
    );
    setMaddeIslemIndex(indeks);
    setHataMesaji('');
    try {
      await updatePrivateCardChecklist(kart.id, guncelListe);
      setMaddeler(guncelListe);
      await Haptics.selectionAsync();
      await onGuncellendi();
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Kontrol listesi güncellenemedi.');
    } finally {
      setMaddeIslemIndex(null);
    }
  };

  const maddeMazeretKaydet = async (indeks: number) => {
    if (!kart || maddeIslemIndex !== null || islemSuruyor || tamamlandiMi) return;
    const guncelListe = maddeler.map((m, i) =>
      i === indeks
        ? { ...m, tamamlandi: false, mazeret_notu: mazeretGirdisi.trim() || null }
        : m
    );
    setMaddeIslemIndex(indeks);
    setHataMesaji('');
    try {
      await updatePrivateCardChecklist(kart.id, guncelListe);
      setMaddeler(guncelListe);
      setMazeretAcikIndex(null);
      setMazeretGirdisi('');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onGuncellendi('Madde notu kaydedildi.');
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Madde notu kaydedilemedi.');
    } finally {
      setMaddeIslemIndex(null);
    }
  };

  const notuKaydet = async () => {
    const temiz = yanitNotu.trim();
    if (!kart || !temiz || islemSuruyor) return;
    setIslemSuruyor(true);
    setHataMesaji('');
    try {
      await upsertPrivateCardNote(kart.id, temiz);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void izoleKartBildirimiTetikle({
        izoleKartId: kart.id,
        baslik: `Yeni Not: ${kart.title}`,
        mesaj: temiz,
        tip: 'yanit_notu',
      });
      setYanitNotu('');
      await notlariYukle(kart.id);
      await onGuncellendi('Yanıt notu kaydedildi.');
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Yanıt notu kaydedilemedi.');
    } finally {
      setIslemSuruyor(false);
    }
  };

  const gorselSec = async (kaynak: 'kamera' | 'galeri') => {
    if (ekYukleniyor || islemSuruyor) return;
    setHataMesaji('');
    try {
      const hazirlanan = await kameraVeyaGaleridenGorselSec(kaynak);
      if (hazirlanan) {
        setDuzenlenecekGorsel(hazirlanan);
      }
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Görsel seçilemedi.');
    }
  };

  const ekYuklemeyiTamamla = async (hazirEk: HazirKartEki) => {
    if (!kart) return;
    setDuzenlenecekGorsel(null);
    setEkYukleniyor(true);
    setHataMesaji('');
    try {
      await uploadPrivateCardAttachment({ cardId: kart.id, ek: hazirEk });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await ekleriYukle(kart.id);
      await onGuncellendi('Görsel eki yüklendi.');
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Görsel eki yüklenemedi.');
    } finally {
      setEkYukleniyor(false);
    }
  };

  const ekiSilOnayli = (ek: PrivateCardAttachmentRow) => {
    Alert.alert('Eki Sil', 'Bu görseli kalıcı olarak silmek istiyor musunuz?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setSiliniyorEkId(ek.id);
            try {
              await deletePrivateCardAttachment(ek.id);
              setEkler((onceki) => onceki.filter((x) => x.id !== ek.id));
              if (onizlemeEki?.id === ek.id) setOnizlemeEki(null);
              await onGuncellendi('Ek silindi.');
            } catch (err: any) {
              setHataMesaji(err?.message ?? 'Ek silinemedi.');
            } finally {
              setSiliniyorEkId(null);
            }
          })();
        },
      },
    ]);
  };

  const izoleAksiyonCalistir = async (
    aksiyon: 'complete' | 'confirm' | 'dispute' | 'reopen',
    not?: string | null
  ) => {
    if (!kart || islemSuruyor) return;
    setIslemSuruyor(true);
    setHataMesaji('');
    try {
      if (yanitNotu.trim() && aksiyon !== 'dispute') {
        await upsertPrivateCardNote(kart.id, yanitNotu.trim());
        setYanitNotu('');
      }
      const sonuc = await privateCardAction(kart.id, aksiyon, not);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const bildirimBaslik =
        sonuc.status === 'completed'
          ? `Tamamlandı: ${kart.title}`
          : sonuc.status === 'pending_confirm'
          ? `Onay Bekliyor: ${kart.title}`
          : sonuc.status === 'disputed'
          ? `İtiraz Edildi: ${kart.title}`
          : `Tekrar Açıldı: ${kart.title}`;
      const bildirimMesaj =
        not?.trim() ||
        (sonuc.status === 'pending_confirm'
          ? 'Karşı tarafın onayı bekleniyor.'
          : sonuc.status === 'completed'
          ? 'İzole kart tamamlandı.'
          : 'İzole kart güncellendi.');
      void izoleKartBildirimiTetikle({
        izoleKartId: kart.id,
        baslik: bildirimBaslik,
        mesaj: bildirimMesaj,
        tip: aksiyon === 'dispute' ? 'itiraz_edildi' : 'kart_onaylandi',
      });
      setItirazFormAcik(false);
      setItirazGerekce('');
      await onGuncellendi(bildirimMesaj);
      onKapat();
    } catch (err: any) {
      setHataMesaji(
        kullaniciDostuHataMesaji(err, 'İşlem tamamlanamadı.')
      );
    } finally {
      setIslemSuruyor(false);
    }
  };

  const kartiSilOnayli = () => {
    if (!kart || islemSuruyor) return;
    Alert.alert(
      'İzole Kartı Sil',
      'Bu izole kart ve tüm yanıt notları kalıcı olarak silinecek. Emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIslemSuruyor(true);
              setHataMesaji('');
              try {
                await deletePrivateCard(kart.id);
                await Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                await onGuncellendi('İzole kart silindi.');
                onKapat();
              } catch (err: any) {
                setHataMesaji(err?.message ?? 'İzole kart silinemedi.');
              } finally {
                setIslemSuruyor(false);
              }
            })();
          },
        },
      ]
    );
  };

  const ustKatmanNode = duzenlenecekGorsel ? (
    <KvkkGorselModali
      acikMi={Boolean(duzenlenecekGorsel)}
      gorsel={duzenlenecekGorsel}
      ekTipi={kart?.tutar && kart.tutar > 0 ? 'dekont' : 'belge'}
      tema={tema}
      modalOlmadan
      onKapat={() => setDuzenlenecekGorsel(null)}
      onHazirlandi={(ek) => {
        void ekYuklemeyiTamamla(ek);
      }}
    />
  ) : onizlemeEki ? (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(8, 12, 24, 0.96)' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <TouchableOpacity
          onPress={() => setOnizlemeEki(null)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Ionicons name="close" size={22} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
            Kapat
          </Text>
        </TouchableOpacity>
        {olusturanBenMiyim ||
        (aktifAuthUserId && onizlemeEki.uploader_auth_id === aktifAuthUserId) ? (
          <TouchableOpacity
            onPress={() => ekiSilOnayli(onizlemeEki)}
            disabled={siliniyorEkId === onizlemeEki.id}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Ionicons name="trash-outline" size={18} color="#FF385C" />
            <Text style={{ color: '#FF385C', fontSize: 13, fontWeight: '700' }}>
              Sil
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
        {onizlemeEki.imzali_url ? (
          <Image
            source={{ uri: onizlemeEki.imzali_url }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
          />
        ) : null}
      </View>
    </SafeAreaView>
  ) : undefined;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(kart)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
      ustKatman={ustKatmanNode}
      onUstKatmanKapat={() => {
        setDuzenlenecekGorsel(null);
        setOnizlemeEki(null);
      }}
    >
      {kart ? (
      <>
      <View style={styles.modalUst}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: 'rgba(255, 56, 92, 0.12)',
            }}
          >
            <Ionicons name="lock-closed" size={12} color="#FF385C" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FF385C' }}>
              {IZOLE_SABLON_ETIKETI[kart.template] ?? kart.template}
            </Text>
          </View>
          <View
            style={[
              styles.durumRozet,
              {
                backgroundColor: tamamlandiMi
                  ? tema.basariYumusak
                  : ihtilafliMi
                  ? 'rgba(239, 68, 68, 0.14)'
                  : onayBekliyorMu
                  ? tema.uyariYumusak
                  : tema.ikincilYuzey,
              },
            ]}
          >
            <Text
              style={[
                styles.durumRozetYazi,
                {
                  color: tamamlandiMi
                    ? tema.basari
                    : ihtilafliMi
                    ? tema.hata
                    : onayBekliyorMu
                    ? tema.uyari
                    : tema.solukMetin,
                },
              ]}
            >
              {tamamlandiMi
                ? 'Tamamlandı'
                : ihtilafliMi
                ? 'İnceleme bekliyor'
                : onayBekliyorMu
                ? 'Onayınız bekleniyor'
                : 'İşlemde'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 16, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.modalBaslik, { fontSize: 19, lineHeight: 26 }]}>
          {kart.title}
        </Text>

        {tarihMetni ? (
          <Text style={[styles.panelEtiket, { color: tema.metin }]}>
            {tarihMetni}
          </Text>
        ) : null}

        {aciklamaMetni ? (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
            }}
          >
            <Text style={styles.kartOzet}>{aciklamaMetni}</Text>
          </View>
        ) : null}

        {(kart.tutar && kart.tutar > 0) || ozelAlanGirdileri.length > 0 ? (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              gap: 6,
            }}
          >
            {kart.tutar && kart.tutar > 0 ? (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={styles.panelEtiket}>Tutar</Text>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: tema.metin,
                  }}
                >
                  {tutarBicimle(kart.tutar, 'TRY')}
                </Text>
              </View>
            ) : null}
            {ozelAlanGirdileri.map(([anahtar, deger]) => (
              <View
                key={anahtar}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <Text style={styles.panelEtiket}>
                  {OZEL_ALAN_ETIKETLERI[anahtar] ??
                    anahtar.replace(/_/g, ' ')}
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: tema.metin,
                    flexShrink: 1,
                    textAlign: 'right',
                  }}
                >
                  {String(deger)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {maddeler.length > 0 ? (
          <View
            style={{
              padding: 12,
              borderRadius: 14,
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="checkbox-outline" size={15} color={tema.metin} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                {
                  altMaddeKonfigurasyonuGetir(
                    typeof kart.content?.tur === 'string'
                      ? kart.content.tur
                      : null,
                    null,
                    true
                  ).baslik
                }{' '}
                · {maddeler.filter((m) => m.tamamlandi).length}/{maddeler.length}
              </Text>
            </View>
            {maddeler.map((madde, idx) => {
              const isleniyorMu = maddeIslemIndex === idx;
              const mazeretAcikMi = mazeretAcikIndex === idx;
              return (
                <View
                  key={`${madde.baslik}-${idx}`}
                  style={{
                    paddingVertical: 7,
                    paddingHorizontal: 9,
                    borderRadius: 12,
                    backgroundColor: tema.kart,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    gap: 6,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => void maddeDurumDegistir(idx)}
                      disabled={
                        tamamlandiMi || maddeIslemIndex !== null || islemSuruyor
                      }
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        opacity: isleniyorMu ? 0.55 : 1,
                      }}
                    >
                      <Ionicons
                        name={
                          madde.tamamlandi ? 'checkbox' : 'square-outline'
                        }
                        size={20}
                        color={
                          madde.tamamlandi ? tema.basari : tema.solukMetin
                        }
                      />
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 13,
                          color: madde.tamamlandi
                            ? tema.solukMetin
                            : tema.metin,
                          textDecorationLine: madde.tamamlandi
                            ? 'line-through'
                            : 'none',
                        }}
                      >
                        {madde.baslik}
                      </Text>
                    </TouchableOpacity>

                    {!madde.tamamlandi && !tamamlandiMi && !mazeretAcikMi ? (
                      <TouchableOpacity
                        onPress={() => {
                          setMazeretAcikIndex(idx);
                          setMazeretGirdisi(madde.mazeret_notu ?? '');
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: madde.mazeret_notu
                            ? tema.vurgu
                            : tema.sinir,
                          backgroundColor: tema.ikincilYuzey,
                        }}
                      >
                        <Ionicons
                          name="create-outline"
                          size={13}
                          color={
                            madde.mazeret_notu ? tema.vurgu : tema.solukMetin
                          }
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: madde.mazeret_notu
                              ? tema.vurgu
                              : tema.solukMetin,
                          }}
                        >
                          Not
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {madde.mazeret_notu && !mazeretAcikMi ? (
                    <Text
                      style={{
                        fontSize: 11.5,
                        color: tema.solukMetin,
                        paddingLeft: 28,
                      }}
                    >
                      Not: {madde.mazeret_notu}
                    </Text>
                  ) : null}

                  {mazeretAcikMi ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        gap: 6,
                        alignItems: 'center',
                        paddingLeft: 28,
                      }}
                    >
                      <TextInput
                        style={[
                          styles.girdi,
                          {
                            flex: 1,
                            marginBottom: 0,
                            paddingVertical: 6,
                            fontSize: 12,
                          },
                        ]}
                        value={mazeretGirdisi}
                        onChangeText={setMazeretGirdisi}
                        placeholder="Örn: Stokta yoktu, yarın alınacak"
                        placeholderTextColor={tema.placeholder}
                        maxLength={160}
                      />
                      <TouchableOpacity
                        onPress={() => void maddeMazeretKaydet(idx)}
                        disabled={maddeIslemIndex !== null || islemSuruyor}
                        style={[
                          styles.monokromHapButon,
                          { paddingHorizontal: 10, paddingVertical: 7 },
                          (maddeIslemIndex !== null || islemSuruyor) && {
                            opacity: 0.55,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.monokromHapButonYazi,
                            { fontSize: 11.5 },
                          ]}
                        >
                          Kaydet
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setMazeretAcikIndex(null);
                          setMazeretGirdisi('');
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{
                          padding: 6,
                          borderRadius: 999,
                          backgroundColor: tema.ikincilYuzey,
                          borderWidth: 1,
                          borderColor: tema.sinir,
                        }}
                      >
                        <Ionicons
                          name="close"
                          size={15}
                          color={tema.ikincilMetin}
                        />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Görsel Ekler (KVKK) */}
        <View style={{ gap: 8, marginBottom: 14 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.alanEtiketi}>
              {kart.tutar && kart.tutar > 0
                ? `Görsel & Dekontlar (${ekler.length})`
                : `Görseller (${ekler.length})`}
            </Text>
            {!tamamlandiMi ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => void gorselSec('kamera')}
                  disabled={ekYukleniyor}
                  style={[styles.uyelerButon, { paddingHorizontal: 10 }]}
                >
                  <Ionicons name="camera-outline" size={14} color={tema.vurgu} />
                  <Text style={styles.uyelerButonYazi}>Kamera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void gorselSec('galeri')}
                  disabled={ekYukleniyor}
                  style={[styles.uyelerButon, { paddingHorizontal: 10 }]}
                >
                  <Ionicons name="image-outline" size={14} color={tema.vurgu} />
                  <Text style={styles.uyelerButonYazi}>Galeri</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {ekYukleniyor || eklerYukleniyor ? (
            <ActivityIndicator size="small" color={tema.vurgu} />
          ) : ekler.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {ekler.map((ek) => (
                <TouchableOpacity
                  key={ek.id}
                  onPress={() => setOnizlemeEki(ek)}
                  style={{
                    width: 82,
                    height: 82,
                    borderRadius: 12,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                  }}
                >
                  {ek.imzali_url ? (
                    <Image
                      source={{ uri: ek.imzali_url }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name="image-outline"
                        size={20}
                        color={tema.solukMetin}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
        </View>

        {!tamamlandiMi ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <TextInput
              style={[
                styles.girdi,
                {
                  flex: 1,
                  marginBottom: 0,
                  paddingVertical: 8,
                  fontSize: 13,
                },
              ]}
              value={yanitNotu}
              onChangeText={setYanitNotu}
              placeholder="Kısa yanıt notu ekle..."
              placeholderTextColor={tema.placeholder}
              maxLength={220}
              returnKeyType="done"
              onSubmitEditing={() => void notuKaydet()}
            />
            <TouchableOpacity
              disabled={!yanitNotu.trim() || islemSuruyor}
              onPress={() => void notuKaydet()}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 14, paddingVertical: 10 },
                (!yanitNotu.trim() || islemSuruyor) && { opacity: 0.45 },
              ]}
            >
              <Text style={styles.monokromHapButonYazi}>
                {islemSuruyor ? '...' : 'Kaydet'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Alt Katman: Oluşturan Detayı ve İşlem Geçmişi (Varsayılan Kapalı Çekmece) */}
        <TouchableOpacity
          activeOpacity={0.78}
          onPress={() => setGecmisCekmeceAcik((v) => !v)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tema.sinir,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        >
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '700',
              color: tema.metin,
            }}
          >
            Kayıt ve İşlem Geçmişi ({notlar.length})
          </Text>
          <Ionicons
            name={gecmisCekmeceAcik ? 'chevron-up' : 'chevron-down'}
            size={17}
            color={tema.solukMetin}
          />
        </TouchableOpacity>

        {gecmisCekmeceAcik ? (
          <View style={{ gap: 8 }}>
            <View
              style={{
                padding: 11,
                borderRadius: 12,
                backgroundColor: tema.ikincilYuzey,
                borderWidth: 1,
                borderColor: tema.sinir,
                flexDirection: 'row',
                justifyContent: 'space-between',
              }}
            >
              <Text style={styles.detayEtiket}>Oluşturan</Text>
              <Text style={styles.detayDeger}>
                {kart.creatorFullName ?? 'Kullanıcı'}
              </Text>
            </View>
            {notlarYukleniyor ? (
              <ActivityIndicator size="small" color={tema.vurgu} />
            ) : notlar.length === 0 ? (
              <Text style={styles.panelEtiket}>Henüz işlem notu bulunmuyor.</Text>
            ) : (
              notlar.map((notItem) => (
                <View
                  key={notItem.id}
                  style={{
                    padding: 11,
                    borderRadius: 12,
                    backgroundColor: tema.ikincilYuzey,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    gap: 3,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                  >
                    {notItem.authorFullName ?? 'Kullanıcı'}
                  </Text>
                  <Text style={styles.kartOzet}>{notItem.note_text}</Text>
                </View>
              ))
            )}
          </View>
        ) : null}

        {hataMesaji ? (
          <Text style={[styles.hataYazi, { marginTop: 0 }]}>{hataMesaji}</Text>
        ) : null}
      </ScrollView>

      <View
        style={{
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
          gap: 8,
        }}
      >
        {ihtilafliMi ? (
          <View style={{ gap: 8 }}>
            <View
              style={{
                padding: 10,
                borderRadius: 12,
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                borderWidth: 1,
                borderColor: 'rgba(239, 68, 68, 0.45)',
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#F87171' }}>
                İhtilaf Bildirildi
              </Text>
              <Text style={{ fontSize: 12, color: tema.metin, marginTop: 2 }}>
                {kart.itiraz_gerekcesi?.trim() || 'İtiraz edildi.'}
              </Text>
            </View>
            {olusturanBenMiyim ? (
              <TouchableOpacity
                style={[
                  styles.anaButon,
                  { marginTop: 0 },
                  islemSuruyor && { opacity: 0.7 },
                ]}
                onPress={() => void izoleAksiyonCalistir('reopen')}
                disabled={islemSuruyor}
              >
                <Ionicons
                  name="refresh-circle-outline"
                  size={18}
                  color={tema.monokromButonYazi}
                />
                <Text style={styles.anaButonYazi}>
                  {islemSuruyor ? 'İşleniyor...' : 'Tekrar Aç'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : onayBekliyorMu ? (
          olusturanBenMiyim ? (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.anaButon,
                    { flex: 1, marginTop: 0 },
                    islemSuruyor && { opacity: 0.7 },
                  ]}
                  onPress={() => void izoleAksiyonCalistir('confirm')}
                  disabled={islemSuruyor}
                >
                  <Ionicons
                    name="checkmark-done-outline"
                    size={18}
                    color={tema.monokromButonYazi}
                  />
                  <Text style={styles.anaButonYazi}>Onayla</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.ikincilButon,
                    { flex: 1, borderColor: tema.hata },
                  ]}
                  onPress={() => setItirazFormAcik((o) => !o)}
                  disabled={islemSuruyor}
                >
                  <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>
                    Sorun Bildir
                  </Text>
                </TouchableOpacity>
              </View>
              {itirazFormAcik ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    style={[styles.girdi, { marginBottom: 0 }]}
                    value={itirazGerekce}
                    onChangeText={setItirazGerekce}
                    placeholder="Sorun / itiraz gerekçesi (zorunlu)..."
                    placeholderTextColor={tema.placeholder}
                  />
                  <TouchableOpacity
                    disabled={!itirazGerekce.trim() || islemSuruyor}
                    onPress={() =>
                      void izoleAksiyonCalistir('dispute', itirazGerekce.trim())
                    }
                    style={[
                      styles.monokromHapButon,
                      { backgroundColor: tema.hata },
                      (!itirazGerekce.trim() || islemSuruyor) && {
                        opacity: 0.55,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.monokromHapButonYazi,
                        { color: '#FFFFFF' },
                      ]}
                    >
                      Gönder
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: tema.uyariYumusak,
                alignItems: 'center',
              }}
            >
              <Text
                style={{ fontSize: 12.5, fontWeight: '700', color: tema.uyari }}
              >
                Gönderenin Son Onayı Bekleniyor
              </Text>
            </View>
          )
        ) : tamamlandiMi ? (
          olusturanBenMiyim ? (
            <TouchableOpacity
              style={[
                styles.anaButon,
                { marginTop: 0 },
                islemSuruyor && { opacity: 0.7 },
              ]}
              onPress={() => void izoleAksiyonCalistir('reopen')}
              disabled={islemSuruyor}
            >
              <Ionicons
                name="refresh-circle-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>
                {islemSuruyor ? 'İşleniyor...' : 'Tekrar Aç'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: tema.basariYumusak,
                alignItems: 'center',
              }}
            >
              <Text
                style={{ fontSize: 12.5, fontWeight: '700', color: tema.basari }}
              >
                Kart Tamamlandı
              </Text>
            </View>
          )
        ) : ikiliMutabakatMi && olusturanBenMiyim ? (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: tema.uyariYumusak,
              alignItems: 'center',
            }}
          >
            <Text
              style={{ fontSize: 12.5, fontWeight: '700', color: tema.uyari }}
            >
              Karşı Tarafın Onayı Bekleniyor
            </Text>
          </View>
        ) : ikiliMutabakatMi && !olusturanBenMiyim ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[
                  styles.anaButon,
                  { flex: 1, marginTop: 0 },
                  islemSuruyor && { opacity: 0.7 },
                ]}
                onPress={() => void izoleAksiyonCalistir('complete')}
                disabled={islemSuruyor}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={tema.monokromButonYazi}
                />
                <Text style={styles.anaButonYazi}>
                  {islemSuruyor ? 'İşleniyor...' : 'Tamamladım'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.ikincilButon,
                  { flex: 1, borderColor: tema.hata },
                ]}
                onPress={() => setItirazFormAcik((o) => !o)}
                disabled={islemSuruyor}
              >
                <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>
                  Sorun Bildir
                </Text>
              </TouchableOpacity>
            </View>
            {itirazFormAcik ? (
              <View style={{ gap: 8 }}>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={itirazGerekce}
                  onChangeText={setItirazGerekce}
                  placeholder="Sorun / itiraz gerekçesi (zorunlu)..."
                  placeholderTextColor={tema.placeholder}
                />
                <TouchableOpacity
                  disabled={!itirazGerekce.trim() || islemSuruyor}
                  onPress={() =>
                    void izoleAksiyonCalistir('dispute', itirazGerekce.trim())
                  }
                  style={[
                    styles.monokromHapButon,
                    { backgroundColor: tema.hata },
                    (!itirazGerekce.trim() || islemSuruyor) && {
                      opacity: 0.55,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.monokromHapButonYazi,
                      { color: '#FFFFFF' },
                    ]}
                  >
                    Gönder
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.anaButon,
              { marginTop: 0 },
              islemSuruyor && { opacity: 0.7 },
            ]}
            onPress={() => void izoleAksiyonCalistir('complete')}
            disabled={islemSuruyor}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {islemSuruyor ? 'İşleniyor...' : 'Tamamladım'}
            </Text>
          </TouchableOpacity>
        )}

        {olusturanBenMiyim ? (
          <TouchableOpacity
            style={[
              styles.ikincilButon,
              { borderColor: '#FF385C' },
              islemSuruyor && { opacity: 0.6 },
            ]}
            onPress={kartiSilOnayli}
            disabled={islemSuruyor}
          >
            <Ionicons name="trash-outline" size={16} color="#FF385C" />
            <Text style={[styles.ikincilButonYazi, { color: '#FF385C' }]}>
              Kartı Sil
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      </>
      ) : null}
    </BottomSheetKapsayici>
  );
}
