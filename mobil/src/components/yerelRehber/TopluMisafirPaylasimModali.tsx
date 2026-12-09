import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import React, {
  ComponentRef,
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelMisafirEslesme,
  dagitimCsvMetniUret,
  numaraliWhatsappMesajiGonder,
  telefonGosterimBicimi,
  yerelEslesmeDegisimDinle,
  yerelMisafirEslesmeleriGetir,
  yerelMisafirWhatsappIsaretle,
} from '../../services/yerelRehberServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { KartKaydi, KullaniciKaydi } from '../../types';
import {
  misafirKartMesajiUret,
  misafirPortalWebLinkiUret,
  tutarBicimle,
} from '../../utils/helpers';
import { BottomSheetKapsayici } from '../BottomSheetKapsayici';

type KuyrukFiltresi = 'bekleyenler' | 'gonderilenler' | 'onaylananlar' | 'tumu';

interface TopluMisafirPaylasimModaliProps {
  acikMi: boolean;
  panelId?: string | null;
  topluDagitimId?: string | null;
  portalKodu?: string | null;
  portalAktif?: boolean;
  kartlar: KartKaydi[];
  kullanici: KullaniciKaydi | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onBilgiNotu?: (mesaj: string) => void;
  onKapat: () => void;
}

export function TopluMisafirPaylasimModali({
  acikMi,
  panelId = null,
  topluDagitimId = null,
  portalKodu = null,
  portalAktif = false,
  kartlar,
  kullanici,
  tema,
  styles,
  blurTargetRef,
  onBilgiNotu,
  onKapat,
}: TopluMisafirPaylasimModaliProps) {
  const [eslesmeler, setEslesmeler] = useState<YerelMisafirEslesme[]>([]);
  const [seciliDagitimId, setSeciliDagitimId] = useState<string | null>(
    topluDagitimId ?? null
  );
  const [filtre, setFiltre] = useState<KuyrukFiltresi>('bekleyenler');
  const [maskeliTelefon, setMaskeliTelefon] = useState(true);
  const [kopyalandiBilgi, setKopyalandiBilgi] = useState('');

  const eslesmeleriYukle = useCallback(async () => {
    const tumu = await yerelMisafirEslesmeleriGetir();
    setEslesmeler(tumu);
  }, []);

  useEffect(() => {
    if (!acikMi) return;
    setSeciliDagitimId(topluDagitimId ?? null);
    setFiltre('bekleyenler');
    setKopyalandiBilgi('');
    void eslesmeleriYukle();
    return yerelEslesmeDegisimDinle(() => {
      void eslesmeleriYukle();
    });
  }, [acikMi, topluDagitimId, eslesmeleriYukle]);

  const panelEslesmeleri = useMemo(() => {
    return eslesmeler.filter((e) => {
      if (panelId && e.panelId !== panelId) return false;
      return Boolean(e.topluDagitimId);
    });
  }, [eslesmeler, panelId]);

  const dagitimGruplari = useMemo(() => {
    const harita = new Map<
      string,
      { id: string; baslik: string; adet: number; tarih: string }
    >();
    for (const e of panelEslesmeleri) {
      if (!e.topluDagitimId) continue;
      const mevcut = harita.get(e.topluDagitimId);
      if (mevcut) {
        mevcut.adet += 1;
      } else {
        harita.set(e.topluDagitimId, {
          id: e.topluDagitimId,
          baslik: e.baslik,
          adet: 1,
          tarih: e.olusturulmaTarihi,
        });
      }
    }
    return Array.from(harita.values());
  }, [panelEslesmeleri]);

  const etkinDagitimId = seciliDagitimId ?? dagitimGruplari[0]?.id ?? null;

  const kartDurumHaritasi = useMemo(() => {
    const harita: Record<string, KartKaydi> = {};
    for (const k of kartlar) {
      harita[k.id] = k;
    }
    return harita;
  }, [kartlar]);

  const aktifListe = useMemo(() => {
    if (!etkinDagitimId) return [];
    return panelEslesmeleri.filter((e) => e.topluDagitimId === etkinDagitimId);
  }, [panelEslesmeleri, etkinDagitimId]);

  const ozetSayilar = useMemo(() => {
    let gonderilen = 0;
    let goruntulenen = 0;
    let onaylanan = 0;
    for (const e of aktifListe) {
      if (e.whatsappGonderildi) gonderilen += 1;
      const durum = kartDurumHaritasi[e.kartId]?.misafir_durum;
      if (durum === 'goruldu' || durum === 'onaylandi') goruntulenen += 1;
      if (durum === 'onaylandi') onaylanan += 1;
    }
    return {
      toplam: aktifListe.length,
      gonderilen,
      goruntulenen,
      onaylanan,
    };
  }, [aktifListe, kartDurumHaritasi]);

  const siraliVeFiltreliListe = useMemo(() => {
    const filtrelenmis = aktifListe.filter((e) => {
      const durum = kartDurumHaritasi[e.kartId]?.misafir_durum;
      if (filtre === 'bekleyenler') return !e.whatsappGonderildi;
      if (filtre === 'gonderilenler') return e.whatsappGonderildi;
      if (filtre === 'onaylananlar') return durum === 'onaylandi';
      return true;
    });
    return [...filtrelenmis].sort((a, b) => {
      if (a.whatsappGonderildi !== b.whatsappGonderildi) {
        return a.whatsappGonderildi ? 1 : -1;
      }
      return a.yerelAd.localeCompare(b.yerelAd, 'tr');
    });
  }, [aktifListe, kartDurumHaritasi, filtre]);

  const whatsappGonderVeIsaretle = async (eslesme: YerelMisafirEslesme) => {
    const mesaj = misafirKartMesajiUret({
      baslik: eslesme.baslik,
      erisimKodu: eslesme.misafirErisimKodu,
      aliciAdi: eslesme.yerelAd,
      gonderenAdi: kullanici?.ad_soyad,
    });
    await numaraliWhatsappMesajiGonder(eslesme.yerelTelefon, mesaj);
    const guncel = await yerelMisafirWhatsappIsaretle(eslesme.kartId, true);
    setEslesmeler(guncel);
    Haptics.selectionAsync().catch(() => {});
  };

  const tumLinkleriKopyalaVePaylas = async () => {
    if (aktifListe.length === 0) return;
    const csvMetin = dagitimCsvMetniUret(aktifListe);
    await Clipboard.setStringAsync(csvMetin);
    setKopyalandiBilgi(
      `${aktifListe.length} kişinin link listesi CSV olarak kopyalandı.`
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onBilgiNotu?.(
      `${aktifListe.length} kişinin kişiye özel linki panoya kopyalandı.`
    );
    try {
      await Share.share({
        message: csvMetin,
        title: `${aktifListe[0]?.baslik ?? 'Toplu Web Kartı'} — Link Listesi`,
      });
    } catch {
      // Paylaşım diyaloğu iptal edilse bile pano kopyası tamamlandı
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik}>Toplu Paylaşım Kuyruğu</Text>
          <Text style={styles.panelEtiket} numberOfLines={1}>
            {aktifListe[0]?.baslik ?? 'Kayıtlı toplu web kartı dağıtımı'}
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {dagitimGruplari.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, marginBottom: 8 }}
        >
          {dagitimGruplari.map((g) => {
            const aktif = etkinDagitimId === g.id;
            return (
              <TouchableOpacity
                key={g.id}
                style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                onPress={() => setSeciliDagitimId(g.id)}
              >
                <Text
                  style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
                >
                  {g.baslik} ({g.adet})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      {portalAktif && portalKodu ? (
        <View
          style={{
            padding: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.vurgu,
            backgroundColor: tema.vurguYumusak,
            marginBottom: 10,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="globe-outline" size={16} color={tema.vurgu} />
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '800', color: tema.metin }}>
              Grup İçin Tek Portal Linki Aktif
            </Text>
          </View>
          <Text style={{ fontSize: 11.5, color: tema.ikincilMetin, lineHeight: 16 }}>
            Gruptaki kişiler bu tek linke tıklayıp Telefon + Etiket girerek kendi kartını açabilir:
          </Text>
          <TouchableOpacity
            testID="portal-whatsapp-paylas-buton"
            onPress={() => {
              const link = misafirPortalWebLinkiUret(portalKodu);
              const mesaj = `${aktifListe[0]?.baslik ?? 'Dijital Kartlarınız'} için portal bağlantısı:\n${link}\n\nTelefon numaranız ve daire/referans etiketinizle kartınızı görüntüleyebilirsiniz.`;
              void Clipboard.setStringAsync(link);
              const waUrl = `https://wa.me/?text=${encodeURIComponent(mesaj)}`;
              Linking.openURL(waUrl).catch(() => {
                void Share.share({ message: mesaj });
              });
              onBilgiNotu?.('Portal linki WhatsApp paylaşımı için açıldı.');
            }}
            style={[
              styles.monokromHapButon,
              {
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                paddingVertical: 10,
              },
            ]}
          >
            <Ionicons name="logo-whatsapp" size={16} color={tema.monokromButonYazi} />
            <Text style={styles.monokromHapButonYazi}>
              Grup İçin Tek Portal Linkini WhatsApp'ta Paylaş
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Canlı İlerleme Özeti */}
      <View
        style={{
          padding: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: tema.sinir,
          backgroundColor: tema.ikincilYuzey,
          marginBottom: 10,
          gap: 6,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: '700',
              color: tema.metin,
              fontVariant: ['tabular-nums'],
            }}
          >
            Gönderilen: {ozetSayilar.gonderilen}/{ozetSayilar.toplam} ·
            Görüntülenen: {ozetSayilar.goruntulenen} · Onaylanan:{' '}
            {ozetSayilar.onaylanan}
          </Text>
          <TouchableOpacity
            onPress={() => setMaskeliTelefon((o) => !o)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons
              name={maskeliTelefon ? 'eye-outline' : 'eye-off-outline'}
              size={16}
              color={tema.vurgu}
            />
          </TouchableOpacity>
        </View>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: tema.sinir,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              width: `${
                ozetSayilar.toplam > 0
                  ? Math.round((ozetSayilar.gonderilen / ozetSayilar.toplam) * 100)
                  : 0
              }%`,
              backgroundColor: tema.basari,
            }}
          />
        </View>
      </View>

      {/* Filtre Çipleri */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, marginBottom: 10 }}
      >
        {(
          [
            ['bekleyenler', 'Bekleyenler'],
            ['gonderilenler', 'Gönderilenler'],
            ['onaylananlar', 'Onaylananlar'],
            ['tumu', 'Tümü'],
          ] as const
        ).map(([kod, etiket]) => {
          const aktif = filtre === kod;
          return (
            <TouchableOpacity
              key={kod}
              style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
              onPress={() => setFiltre(kod)}
            >
              <Text
                style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
              >
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        style={{ maxHeight: 330 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {siraliVeFiltreliListe.length === 0 ? (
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
              name="checkmark-done-circle-outline"
              size={24}
              color={tema.basari}
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: tema.ikincilMetin,
                textAlign: 'center',
              }}
            >
              {aktifListe.length === 0
                ? 'Bu panel için kayıtlı toplu web kartı kuyruğu bulunamadı.'
                : filtre === 'bekleyenler'
                ? 'Tüm bekleyen kişilere gönderim tamamlandı.'
                : 'Bu filtrede kayıt bulunmuyor.'}
            </Text>
          </View>
        ) : (
          siraliVeFiltreliListe.map((item) => {
            const webDurum = kartDurumHaritasi[item.kartId]?.misafir_durum;
            const durumEtiketi =
              webDurum === 'onaylandi'
                ? 'Onayladı ✓'
                : webDurum === 'goruldu'
                ? 'Görüntüledi'
                : item.whatsappGonderildi
                ? 'Gönderildi ✓'
                : 'Bekliyor';
            const durumRengi =
              webDurum === 'onaylandi' || item.whatsappGonderildi
                ? tema.basari
                : webDurum === 'goruldu'
                ? tema.vurgu
                : tema.ikincilMetin;

            return (
              <View
                key={item.kartId}
                style={{
                  padding: 11,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor:
                    webDurum === 'onaylandi' ? tema.basari : tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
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
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '700',
                        color: tema.metin,
                      }}
                      numberOfLines={1}
                    >
                      {item.yerelAd}
                      {item.yerelEtiket ? ` · ${item.yerelEtiket}` : ''}
                    </Text>
                    <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                      {telefonGosterimBicimi(item.yerelTelefon, maskeliTelefon)}
                      {item.tutar ? ` · ${tutarBicimle(item.tutar, 'TRY')}` : ''}
                    </Text>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: tema.kart,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: durumRengi,
                      }}
                    >
                      {durumEtiketi}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => void whatsappGonderVeIsaretle(item)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    paddingVertical: 9,
                    borderRadius: 11,
                    backgroundColor: item.whatsappGonderildi
                      ? tema.kart
                      : '#15803D',
                    borderWidth: item.whatsappGonderildi ? 1 : 0,
                    borderColor: tema.sinir,
                  }}
                >
                  <Ionicons
                    name={
                      item.whatsappGonderildi
                        ? 'checkmark-circle-outline'
                        : 'logo-whatsapp'
                    }
                    size={15}
                    color={item.whatsappGonderildi ? tema.basari : '#FFFFFF'}
                  />
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: item.whatsappGonderildi ? tema.metin : '#FFFFFF',
                    }}
                  >
                    {item.whatsappGonderildi
                      ? 'Gönderildi ✓ · Tekrar Gönder'
                      : "WhatsApp'ta Gönder"}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {kopyalandiBilgi ? (
        <Text
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: tema.basari,
            textAlign: 'center',
            marginBottom: 6,
          }}
        >
          {kopyalandiBilgi}
        </Text>
      ) : null}

      <View
        style={{
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
        }}
      >
        <TouchableOpacity
          style={[
            styles.anaButon,
            { marginTop: 0 },
            aktifListe.length === 0 && { opacity: 0.6 },
          ]}
          disabled={aktifListe.length === 0}
          onPress={() => void tumLinkleriKopyalaVePaylas()}
        >
          <Ionicons
            name="copy-outline"
            size={17}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            Tüm Linkleri Kopyala / CSV Paylaş
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheetKapsayici>
  );
}
