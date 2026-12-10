import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelMisafirEslesme,
  yerelEslesmeDegisimDinle,
  yerelMisafirEslesmeHaritasiGetir,
} from '../services/yerelRehberServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  AkisHizliSuzgec,
  GelenPanelDaveti,
  GorunumModu,
  KART_DURUM_ETIKETLERI,
  KartDurumu,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUnvanBilgisi,
  PrivateCardTemplate,
  PrivateCardWithMembers,
} from '../types';
import {
  genelMisafirEtiketiMi,
  izoleTarihBicimle,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  rolEtiketiBul,
  sessizSaatteMi,
  tarihSaatBicimle,
  tutarBicimle,
} from '../utils/helpers';
import { UnvanRozeti } from './panelUyeleri/UnvanRozeti';
import { TepkiliKart } from './TepkiliKart';

const ARKETIP_MIKRO_IKON: Record<
  'surec_gorev' | 'zaman_kaynak' | 'varlik_dongu' | 'transfer_deger',
  keyof typeof Ionicons.glyphMap
> = {
  surec_gorev: 'checkmark-done-outline',
  zaman_kaynak: 'calendar-outline',
  varlik_dongu: 'construct-outline',
  transfer_deger: 'wallet-outline',
};

const ARKETIP_KISA_ETIKET: Record<
  'surec_gorev' | 'zaman_kaynak' | 'varlik_dongu' | 'transfer_deger',
  string
> = {
  surec_gorev: 'Görev',
  zaman_kaynak: 'Plan',
  varlik_dongu: 'Takip',
  transfer_deger: 'Finans',
};

interface KartlarSekmesiProps {
  kullanici: KullaniciKaydi;
  kartlar: KartKaydi[];
  paneller: PanelGorunumu[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  panelUnvanHaritasi?: Record<string, PanelUnvanBilgisi>;
  gorunumModu: GorunumModu;
  kartYonFiltresi: KartYonFiltresi;
  setKartYonFiltresi: (filtre: KartYonFiltresi) => void;
  seciliPanelFiltresi: string | null;
  setSeciliPanelFiltresi: (panelId: string | null) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  onKartDetayAc: (kart: KartKaydi) => void;
  onYeniPanelAc: () => void;
  onModSifirla: () => void;
  izoleKartlar?: PrivateCardWithMembers[];
  hata?: string | null;
  akisSegmenti?: 'aktif' | 'tamamlanan';
  setAkisSegmenti?: (seg: 'aktif' | 'tamamlanan') => void;
  onTekrarDene?: () => void;
  onIzoleKartDetayAc?: (kart: PrivateCardWithMembers) => void;
  aktifAuthUserId?: string;
  onayliEsAdi?: string | null;
  aramaAcik?: boolean;
  aramaMetni?: string;
  setAramaMetni?: (metin: string) => void;
  onAramaKapat?: () => void;
  hizliSuzgec?: AkisHizliSuzgec;
  setHizliSuzgec?: (suzgec: AkisHizliSuzgec) => void;
  yukleniyor?: boolean;
  gelenPanelDavetleri?: GelenPanelDaveti[];
  yanitlananDavetId?: string | null;
  onPanelDavetYanitla?: (talepId: string, karar: 'kabul' | 'red') => void;
  varlikFiltresi?: string | null;
  onVarlikFiltresiTemizle?: () => void;
  onVarlikSec?: (etiket: string) => void;
  onBumerangYeniKartAc?: (kart: KartKaydi) => void;
  onBumerangTamamla?: (kart: KartKaydi) => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  dahaFazlaTamamlananVar?: boolean;
  dahaFazlaYukleniyor?: boolean;
  onDahaFazlaTamamlananYukle?: () => void;
  ustDurumBandi?: React.ReactNode;
}

type AkisSegmenti = 'aktif' | 'tamamlanan';

type AkisOgesi =
  | { tur: 'normal'; tarihMs: number; acil: boolean; kart: KartKaydi }
  | {
      tur: 'izole';
      tarihMs: number;
      acil: boolean;
      izole: PrivateCardWithMembers;
    };

const KAPANAN_DURUMLAR: KartDurumu[] = [
  'tamamlandi',
  'gecersiz_kilindi',
  'arsivlendi',
];

function kapananKartMi(durum: KartDurumu): boolean {
  return KAPANAN_DURUMLAR.includes(durum);
}

const IZOLE_SABLON_ETIKETI: Record<PrivateCardTemplate, string> = {
  spouse_only: 'Sadece Eş',
  family_plan: 'Aile Planı',
  custom_group: 'Özel Çember',
};

export function KartlarSekmesi({
  kullanici,
  kartlar,
  paneller,
  kullaniciAdlari,
  panelEtiketleri,
  panelUnvanHaritasi = {},
  gorunumModu,
  kartYonFiltresi,
  setKartYonFiltresi,
  seciliPanelFiltresi,
  setSeciliPanelFiltresi,
  tema,
  styles,
  onKartDetayAc,
  onYeniPanelAc,
  onModSifirla,
  izoleKartlar = [],
  hata = null,
  akisSegmenti: disAkisSegmenti,
  setAkisSegmenti: disSetAkisSegmenti,
  onTekrarDene,
  onIzoleKartDetayAc,
  aktifAuthUserId,
  onayliEsAdi = null,
  aramaAcik = false,
  aramaMetni: disAramaMetni,
  setAramaMetni: disSetAramaMetni,
  onAramaKapat,
  hizliSuzgec: disHizliSuzgec,
  setHizliSuzgec: disSetHizliSuzgec,
  yukleniyor = false,
  gelenPanelDavetleri = [],
  yanitlananDavetId = null,
  onPanelDavetYanitla,
  varlikFiltresi = null,
  onVarlikFiltresiTemizle,
  onVarlikSec,
  onBumerangYeniKartAc,
  onBumerangTamamla,
  refreshing = false,
  onRefresh,
  dahaFazlaTamamlananVar = false,
  dahaFazlaYukleniyor = false,
  onDahaFazlaTamamlananYukle,
  ustDurumBandi,
}: KartlarSekmesiProps) {
  const [icAkisSegmenti, setIcAkisSegmenti] = useState<AkisSegmenti>('aktif');
  const [yerelEslesmeHaritasi, setYerelEslesmeHaritasi] = useState<
    Record<string, YerelMisafirEslesme>
  >({});

  useEffect(() => {
    let iptal = false;
    const yukle = () => {
      yerelMisafirEslesmeHaritasiGetir()
        .then((harita) => {
          if (!iptal) setYerelEslesmeHaritasi(harita);
        })
        .catch(() => {});
    };
    yukle();
    const abonelikTemizle = yerelEslesmeDegisimDinle(yukle);
    return () => {
      iptal = true;
      abonelikTemizle();
    };
  }, [kartlar]);
  const akisSegmenti = disAkisSegmenti ?? icAkisSegmenti;
  const setAkisSegmenti = disSetAkisSegmenti ?? setIcAkisSegmenti;
  const [sessizBekletilenleriGoster, setSessizBekletilenleriGoster] =
    useState(false);
  const [icAramaMetni, setIcAramaMetni] = useState('');
  const aramaMetni = disAramaMetni ?? icAramaMetni;
  const setAramaMetni = disSetAramaMetni ?? setIcAramaMetni;
  const [icHizliSuzgec, setIcHizliSuzgec] = useState<AkisHizliSuzgec>('yok');
  const hizliSuzgec = disHizliSuzgec ?? icHizliSuzgec;
  const setHizliSuzgec = (
    deger: AkisHizliSuzgec | ((onceki: AkisHizliSuzgec) => AkisHizliSuzgec)
  ) => {
    const sonraki = typeof deger === 'function' ? deger(hizliSuzgec) : deger;
    if (disSetHizliSuzgec) {
      disSetHizliSuzgec(sonraki);
    } else {
      setIcHizliSuzgec(sonraki);
    }
  };

  const temizArama = aramaMetni.trim().toLocaleLowerCase('tr-TR');

  const { acilVarMi, teyitBekleyenVarMi } = useMemo(() => {
    let acil = false;
    let teyit = false;
    for (const k of kartlar) {
      if (kapananKartMi(k.durum)) continue;
      if (k.acil_mi) acil = true;
      if (k.durum === 'teyit_bekliyor' || k.durum === 'ihtilafli') teyit = true;
    }
    if (gorunumModu === 'bireysel') {
      for (const izole of izoleKartlar) {
        if (izole.status === 'completed') continue;
        if (izole.acil_mi) acil = true;
        if (izole.status === 'pending_confirm') teyit = true;
      }
    }
    return { acilVarMi: acil, teyitBekleyenVarMi: teyit };
  }, [kartlar, gorunumModu, izoleKartlar]);

  const panelVeYonFiltreliKartlar = useMemo(() => {
    let liste = kartlar;
    if (seciliPanelFiltresi) {
      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
    }
    if (kartYonFiltresi === 'bana_gelenler') {
      liste = liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
    } else if (kartYonFiltresi === 'gonderdiklerim') {
      liste = liste.filter(
        (k) =>
          k.gonderen_kullanici_id === kullanici.id &&
          k.hedef_kullanici_id !== kullanici.id
      );
    }
    if (hizliSuzgec === 'acil') {
      liste = liste.filter((k) => Boolean(k.acil_mi) && !kapananKartMi(k.durum));
    } else if (hizliSuzgec === 'teyit') {
      liste = liste.filter(
        (k) =>
          !kapananKartMi(k.durum) &&
          (k.durum === 'teyit_bekliyor' || k.durum === 'ihtilafli')
      );
    } else if (hizliSuzgec === 'bana_ozel') {
      liste = liste.filter(
        (k) =>
          !kapananKartMi(k.durum) &&
          Boolean(k.hedef_kullanici_id) &&
          k.gonderen_kullanici_id === k.hedef_kullanici_id
      );
    } else if (hizliSuzgec === 'hesaplasma') {
      liste = liste.filter(
        (k) =>
          !kapananKartMi(k.durum) &&
          (k.arketip === 'transfer_deger' || k.kalip === 'tahsilat_odeme')
      );
    }
    if (temizArama) {
      liste = liste.filter((k) => {
        const panelAdi = panelAdiBul(k.panel_id, paneller).toLocaleLowerCase('tr-TR');
        const baslik = (k.baslik ?? '').toLocaleLowerCase('tr-TR');
        const aciklama = (k.aciklama ?? '').toLocaleLowerCase('tr-TR');
        return (
          baslik.includes(temizArama) ||
          panelAdi.includes(temizArama) ||
          aciklama.includes(temizArama)
        );
      });
    }
    return liste;
  }, [
    kartlar,
    paneller,
    seciliPanelFiltresi,
    kartYonFiltresi,
    kullanici.id,
    hizliSuzgec,
    temizArama,
  ]);

  const { aktifIzoleKartlar, tamamlananIzoleKartlar, segmentIzoleKartlari } =
    useMemo(() => {
      if (gorunumModu !== 'bireysel') {
        return {
          aktifIzoleKartlar: [] as PrivateCardWithMembers[],
          tamamlananIzoleKartlar: [] as PrivateCardWithMembers[],
          segmentIzoleKartlari: [] as PrivateCardWithMembers[],
        };
      }
      const aktif: PrivateCardWithMembers[] = [];
      const tamamlanan: PrivateCardWithMembers[] = [];
      for (const izole of izoleKartlar) {
        if (hizliSuzgec === 'acil' && (!izole.acil_mi || izole.status === 'completed')) {
          continue;
        }
        if (hizliSuzgec === 'teyit' && izole.status !== 'pending_confirm') {
          continue;
        }
        if (
          hizliSuzgec === 'bana_ozel' &&
          (izole.status === 'completed' || izole.members.length > 0)
        ) {
          continue;
        }
        if (hizliSuzgec === 'hesaplasma') {
          const maliIzole =
            (typeof izole.tutar === 'number' && izole.tutar > 0) ||
            izole.content?.tur === 'transfer_deger';
          if (izole.status === 'completed' || !maliIzole) {
            continue;
          }
        }
        if (kartYonFiltresi === 'gonderdiklerim') {
          if (!aktifAuthUserId || izole.creator_id !== aktifAuthUserId) continue;
        } else if (kartYonFiltresi === 'bana_gelenler') {
          if (aktifAuthUserId && izole.creator_id === aktifAuthUserId) continue;
        }
        if (temizArama) {
          const baslik = (izole.title ?? '').toLocaleLowerCase('tr-TR');
          const notMetni =
            typeof izole.content?.not === 'string'
              ? izole.content.not.toLocaleLowerCase('tr-TR')
              : '';
          if (!baslik.includes(temizArama) && !notMetni.includes(temizArama)) {
            continue;
          }
        }
        if (izole.status === 'completed') {
          tamamlanan.push(izole);
        } else {
          aktif.push(izole);
        }
      }
      return {
        aktifIzoleKartlar: aktif,
        tamamlananIzoleKartlar: tamamlanan,
        segmentIzoleKartlari: akisSegmenti === 'aktif' ? aktif : tamamlanan,
      };
    }, [
      gorunumModu,
      izoleKartlar,
      akisSegmenti,
      kartYonFiltresi,
      aktifAuthUserId,
      hizliSuzgec,
      temizArama,
    ]);

  const { aktifSayisi, tamamlananSayisi, segmentKartlari } = useMemo(() => {
    const aktifListe: KartKaydi[] = [];
    const tamamListe: KartKaydi[] = [];

    for (const kart of panelVeYonFiltreliKartlar) {
      const katilimcilar = kart.katilimcilar ?? [];
      const benimKatilim = katilimcilar.find(
        (k) => k.kullanici_id === kullanici.id
      );
      const benimIcinKapandi =
        kapananKartMi(kart.durum) ||
        (kart.kapanis_modu !== 'tek_kisi_yeterli' &&
          katilimcilar.length > 1 &&
          benimKatilim?.durum === 'tamamlandi');
      if (benimIcinKapandi) {
        tamamListe.push(kart);
      } else {
        aktifListe.push(kart);
      }
    }

    const siralanmisAktif = [...aktifListe].sort(
      (a, b) => (b.acil_mi ? 1 : 0) - (a.acil_mi ? 1 : 0)
    );

    return {
      aktifSayisi: siralanmisAktif.length + aktifIzoleKartlar.length,
      tamamlananSayisi: tamamListe.length + tamamlananIzoleKartlar.length,
      segmentKartlari: akisSegmenti === 'aktif' ? siralanmisAktif : tamamListe,
    };
  }, [
    panelVeYonFiltreliKartlar,
    akisSegmenti,
    kullanici.id,
    aktifIzoleKartlar.length,
    tamamlananIzoleKartlar.length,
  ]);

  const kisiselSessizAktifMi = sessizSaatteMi(
    kullanici.sessiz_saat_aktif,
    kullanici.sessiz_baslangic,
    kullanici.sessiz_bitis,
    kullanici.hafta_sonu_sessiz
  );

  const takipGunuGelenler = useMemo(() => {
    const simdiMs = Date.now();
    return kartlar.filter(
      (k) =>
        (k.sonraki_takip_durumu === 'planlandi' ||
          k.sonraki_takip_durumu === 'hatirlatildi') &&
        Boolean(k.sonraki_takip_tarihi) &&
        new Date(k.sonraki_takip_tarihi!).getTime() <= simdiMs
    );
  }, [kartlar]);

  const { bekletilenSayisi, gorunenKartlar } = useMemo(() => {
    if (varlikFiltresi) {
      const karne = kartlar
        .filter((k) => k.varlik_etiketi === varlikFiltresi)
        .sort(
          (a, b) =>
            new Date(b.olusturulma_tarihi).getTime() -
            new Date(a.olusturulma_tarihi).getTime()
        );
      return { bekletilenSayisi: 0, gorunenKartlar: karne };
    }
    if (akisSegmenti === 'tamamlanan') {
      return { bekletilenSayisi: 0, gorunenKartlar: segmentKartlari };
    }

    const panelHaritasi = new Map(paneller.map((p) => [p.id, p]));
    let bekletilen = 0;
    const acikListe: KartKaydi[] = [];

    for (const kart of segmentKartlari) {
      if (kart.acil_mi) {
        acikListe.push(kart);
        continue;
      }

      const panel = panelHaritasi.get(kart.panel_id);
      const panelSessizMi = sessizSaatteMi(
        panel?.sessiz_saat_aktif,
        panel?.sessiz_baslangic,
        panel?.sessiz_bitis
      );

      if (kisiselSessizAktifMi || panelSessizMi) {
        bekletilen += 1;
        if (sessizBekletilenleriGoster) {
          acikListe.push(kart);
        }
      } else {
        acikListe.push(kart);
      }
    }

    return {
      bekletilenSayisi: bekletilen,
      gorunenKartlar: acikListe,
    };
  }, [
    akisSegmenti,
    segmentKartlari,
    paneller,
    kisiselSessizAktifMi,
    sessizBekletilenleriGoster,
    varlikFiltresi,
    kartlar,
  ]);

  const izoleKartSatiriOlustur = (izole: PrivateCardWithMembers) => {
    const icerik = (izole.content ?? {}) as {
      not?: unknown;
      tarih?: unknown;
    };
    const notMetni =
      typeof icerik.not === 'string' ? icerik.not.trim() : '';
    const tarihMetni =
      typeof icerik.tarih === 'string'
        ? izoleTarihBicimle(icerik.tarih)
        : '';
    const tamamlandi = izole.status === 'completed';
    const benimOlusturdugum = Boolean(
      aktifAuthUserId && izole.creator_id === aktifAuthUserId
    );
    const paylasimMetni = benimOlusturdugum
      ? izole.template === 'spouse_only'
        ? onayliEsAdi
          ? `Eşim (${onayliEsAdi}) ile paylaşıldı`
          : 'Eşimle paylaşıldı'
        : izole.template === 'custom_group'
        ? 'Özel çember paylaşımı'
        : 'Aile planı paylaşımı'
      : `Gönderen: ${izole.creatorFullName?.trim() || 'Kullanıcı'}`;

    return (
      <TepkiliKart
        key={`izole-${izole.id}`}
        onPress={() => onIzoleKartDetayAc?.(izole)}
        style={[
          styles.kart,
          {
            borderColor:
              izole.acil_mi && !tamamlandi
                ? 'rgba(255, 56, 92, 0.42)'
                : tema.koyuMu
                ? 'rgba(244, 106, 132, 0.24)'
                : 'rgba(225, 29, 72, 0.18)',
          },
        ]}
      >
        {/* Üst Satır: Mikro-Renkli Kategori Kapsülü + Durum Rozeti */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 8,
              paddingVertical: 3.5,
              borderRadius: 999,
              backgroundColor: tema.vurguYumusak,
            }}
          >
            <Ionicons name="lock-closed" size={11} color={tema.vurgu} />
            <Text
              style={{
                fontSize: 10.5,
                fontWeight: '700',
                color: tema.vurgu,
              }}
            >
              {IZOLE_SABLON_ETIKETI[izole.template] ?? izole.template}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {izole.acil_mi && !tamamlandi ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 3,
                  paddingHorizontal: 7,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 56, 92, 0.14)',
                }}
              >
                <Ionicons name="alert-circle" size={11} color="#FF385C" />
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: '#FF385C',
                  }}
                >
                  Acil
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.durumRozet,
                {
                  backgroundColor: tamamlandi
                    ? tema.basariYumusak
                    : izole.status === 'disputed'
                    ? tema.hataYumusak
                    : izole.status === 'pending_confirm'
                    ? tema.uyariYumusak
                    : tema.ikincilYuzey,
                },
              ]}
            >
              <Text
                style={[
                  styles.durumRozetYazi,
                  {
                    color: tamamlandi
                      ? tema.basari
                      : izole.status === 'disputed'
                      ? tema.hata
                      : izole.status === 'pending_confirm'
                      ? tema.uyari
                      : tema.solukMetin,
                  },
                ]}
              >
                {tamamlandi
                  ? 'Tamamlandı'
                  : izole.status === 'disputed'
                  ? 'İhtilaflı'
                  : izole.status === 'pending_confirm'
                  ? 'Onay Bekliyor'
                  : 'Aktif'}
              </Text>
            </View>
          </View>
        </View>

        <Text
          style={[styles.kartBaslik, { fontSize: 15.5, lineHeight: 21 }]}
          numberOfLines={2}
        >
          {izole.title}
        </Text>

        {notMetni ? (
          <Text
            style={[styles.kartOzet, { fontSize: 13, lineHeight: 18 }]}
            numberOfLines={2}
          >
            {notMetni}
          </Text>
        ) : null}

        {/* Alt İmza Satırı: İnce Ayırıcıyla Kişi + Zaman */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingTop: 7,
            marginTop: 1,
            borderTopWidth: 1,
            borderTopColor: tema.sinir,
          }}
        >
          <Text style={[styles.kisiSatiri, { flex: 1 }]} numberOfLines={1}>
            {paylasimMetni}
          </Text>
          <Text style={styles.panelEtiket}>
            {tarihMetni || tarihSaatBicimle(izole.created_at)}
          </Text>
        </View>
      </TepkiliKart>
    );
  };

  const birlesikAkisOgeleri = useMemo(() => {
    const liste: AkisOgesi[] = [
      ...gorunenKartlar.map((kart) => ({
        tur: 'normal' as const,
        tarihMs:
          (kart?.olusturulma_tarihi
            ? new Date(kart.olusturulma_tarihi).getTime()
            : 0) || 0,
        acil: akisSegmenti === 'aktif' && Boolean(kart?.acil_mi),
        kart,
      })),
      ...segmentIzoleKartlari.map((izole) => ({
        tur: 'izole' as const,
        tarihMs:
          (izole?.created_at ? new Date(izole.created_at).getTime() : 0) || 0,
        acil: akisSegmenti === 'aktif' && Boolean(izole.acil_mi),
        izole,
      })),
    ];
    return liste.sort((a, b) => {
      if (a.acil !== b.acil) return (b.acil ? 1 : 0) - (a.acil ? 1 : 0);
      return b.tarihMs - a.tarihMs;
    });
  }, [gorunenKartlar, segmentIzoleKartlari, akisSegmenti]);

  const gelenPanelDavetKarti =
    gorunumModu === 'kurumsal' && gelenPanelDavetleri.length > 0 ? (
      <View style={[styles.kart, { gap: 10, marginBottom: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="mail-unread-outline" size={18} color={tema.vurgu} />
          <Text style={styles.kartBaslik}>
            Gelen Panel Davetleri ({gelenPanelDavetleri.length})
          </Text>
        </View>
        {gelenPanelDavetleri.map((davet) => {
          const islemde = yanitlananDavetId === davet.talep_id;
          return (
            <View
              key={`akis-davet-${davet.talep_id}`}
              style={{
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                gap: 8,
              }}
            >
              <View style={{ gap: 2 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}
                  numberOfLines={1}
                >
                  {davet.panel_adi}
                </Text>
                <Text style={styles.panelEtiket} numberOfLines={1}>
                  Davet eden: {davet.davet_eden_adi} ·{' '}
                  {rolEtiketiBul(davet.rol)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  disabled={Boolean(yanitlananDavetId)}
                  onPress={() => onPanelDavetYanitla?.(davet.talep_id, 'kabul')}
                  style={[
                    styles.monokromHapButon,
                    { flex: 1, paddingVertical: 9 },
                    islemde && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.monokromHapButonYazi}>
                    {islemde ? 'İşleniyor...' : 'Kabul Et'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={Boolean(yanitlananDavetId)}
                  onPress={() => onPanelDavetYanitla?.(davet.talep_id, 'red')}
                  style={[
                    styles.ikincilButon,
                    { flex: 1, paddingVertical: 9 },
                    islemde && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.ikincilButonYazi}>Reddet</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    ) : null;

  if (
    paneller.length === 0 &&
    !(gorunumModu === 'bireysel' && izoleKartlar.length > 0)
  ) {
    if (yukleniyor) {
      return (
        <View style={{ flex: 1, backgroundColor: tema.zemin, paddingVertical: 40, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={tema.vurgu} />
        </View>
      );
    }
    const kurumsalMi = gorunumModu === 'kurumsal';
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: tema.zemin }}
        contentContainerStyle={styles.icerikKutu}
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={tema.vurgu}
            />
          ) : undefined
        }
      >
        {ustDurumBandi}
        {gelenPanelDavetKarti}
        <View style={styles.bosModKart}>
        <View style={styles.bosModIkonDaire}>
          <Ionicons
            name={kurumsalMi ? 'shield-checkmark-outline' : 'people-outline'}
            size={26}
            color={tema.vurgu}
          />
        </View>
        <Text style={styles.bosModBaslik}>
          {kurumsalMi
            ? 'Kurumsal Panelin Henüz Yok'
            : 'Bireysel Alanın Henüz Yok'}
        </Text>
        <Text style={styles.bosModAciklama}>
          {kurumsalMi
            ? 'Üyelerin birbirini görmediği izole yönetim panelini tek dokunuşla kurabilirsin.'
            : 'Bireysel işlerini ve günlük takiplerini düzenlemek için ilk bireysel alanını hemen açabilirsin.'}
        </Text>
        <View style={styles.bosModButonSatir}>
          <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {kurumsalMi ? 'Kurumsal Panel Kur' : 'Bireysel Alan Kur'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
            <Text style={styles.ikincilButonYazi}>
              {kurumsalMi ? 'Bireysele Geç' : 'Kurumsala Geç'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      </ScrollView>
    );
  }

  const listeBasligi = (
    <View>
      {ustDurumBandi}
      {gelenPanelDavetKarti}
      {seciliPanelFiltresi ? (
        <View style={styles.filtreSatir}>
          <TouchableOpacity
            style={styles.panelFiltreEtiketHap}
            onPress={() => setSeciliPanelFiltresi(null)}
          >
            <Ionicons name="funnel-outline" size={13} color={tema.vurgu} />
            <Text style={styles.panelFiltreEtiketYazi}>
              {panelAdiBul(seciliPanelFiltresi, paneller)}
            </Text>
            <Ionicons name="close-circle" size={15} color={tema.vurgu} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* İnce Monokrom Segment Geçişi: Aktif | Tamamlananlar */}
      <View
        style={{
          flexDirection: 'row',
          padding: 4,
          borderRadius: 999,
          backgroundColor: tema.ikincilYuzey,
          borderWidth: 1,
          borderColor: tema.sinir,
          marginBottom: 10,
        }}
      >
        {(
          [
            ['aktif', `Aktif (${aktifSayisi})`],
            ['tamamlanan', `Tamamlananlar (${tamamlananSayisi})`],
          ] as const
        ).map(([deger, etiket]) => {
          const secili = akisSegmenti === deger;
          return (
            <TouchableOpacity
              key={deger}
              onPress={() => setAkisSegmenti(deger)}
              activeOpacity={0.85}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: secili ? tema.monokromButonZemin : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: secili ? tema.monokromButonYazi : tema.ikincilMetin,
                }}
              >
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sade Yön Filtresi + Hızlı Süzgeç Çipleri */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        style={styles.yatayFiltreScroll}
        contentContainerStyle={styles.yatayFiltreIcerik}
      >
        {(
          [
            ['tumu', 'Tümü'],
            ['bana_gelenler', 'Bana Gelen'],
            ['gonderdiklerim', 'Gönderdiğim'],
          ] as const
        ).map(([deger, etiket]) => {
          const aktifMi =
            kartYonFiltresi === deger ||
            (deger === 'tumu' && kartYonFiltresi === 'bekleyen');
          return (
            <TouchableOpacity
              key={deger}
              style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
              onPress={() => setKartYonFiltresi(deger)}
            >
              <Text
                style={[styles.filtreYazi, aktifMi && styles.aktifFiltreYazi]}
              >
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}

        {acilVarMi ? (
          <TouchableOpacity
            style={[
              styles.filtreHap,
              hizliSuzgec === 'acil' && {
                backgroundColor: '#FF385C',
                borderColor: '#FF385C',
              },
            ]}
            onPress={() =>
              setHizliSuzgec((o) => (o === 'acil' ? 'yok' : 'acil'))
            }
          >
            <Ionicons
              name="alert-circle-outline"
              size={13}
              color={hizliSuzgec === 'acil' ? '#FFFFFF' : '#FF385C'}
            />
            <Text
              style={[
                styles.filtreYazi,
                hizliSuzgec === 'acil' && { color: '#FFFFFF', fontWeight: '700' },
              ]}
            >
              Acil
            </Text>
          </TouchableOpacity>
        ) : null}

        {hizliSuzgec === 'bana_ozel' || hizliSuzgec === 'hesaplasma' ? (
          <TouchableOpacity
            style={[styles.filtreHap, styles.aktifFiltreHap]}
            onPress={() => setHizliSuzgec('yok')}
          >
            <Text style={[styles.filtreYazi, styles.aktifFiltreYazi]}>
              {hizliSuzgec === 'bana_ozel'
                ? 'Bana Özel'
                : 'Açık Hesaplaşmalar'}
            </Text>
            <Ionicons
              name="close-circle"
              size={14}
              color={tema.monokromButonYazi}
            />
          </TouchableOpacity>
        ) : null}

        {teyitBekleyenVarMi ? (
          <TouchableOpacity
            style={[
              styles.filtreHap,
              hizliSuzgec === 'teyit' && styles.aktifFiltreHap,
            ]}
            onPress={() =>
              setHizliSuzgec((o) => (o === 'teyit' ? 'yok' : 'teyit'))
            }
          >
            <Text
              style={[
                styles.filtreYazi,
                hizliSuzgec === 'teyit' && styles.aktifFiltreYazi,
              ]}
            >
              Teyit Bekleyen
            </Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {/* Açılır/Kapanır Tek Satırlık Arama Kutusu */}
      {aramaAcik || Boolean(aramaMetni.trim()) ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: 14,
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tema.sinir,
            marginBottom: 4,
          }}
        >
          <Ionicons name="search-outline" size={16} color={tema.solukMetin} />
          <TextInput
            autoFocus={aramaAcik}
            style={{
              flex: 1,
              fontSize: 13,
              color: tema.metin,
              paddingVertical: 2,
            }}
            value={aramaMetni}
            onChangeText={setAramaMetni}
            placeholder="Başlık, panel veya not ara..."
            placeholderTextColor={tema.placeholder}
          />
          <TouchableOpacity
            onPress={() => {
              setAramaMetni('');
              onAramaKapat?.();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={16} color={tema.solukMetin} />
          </TouchableOpacity>
        </View>
      ) : null}

      {bekletilenSayisi > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: tema.camKenarlik,
            backgroundColor: tema.camZemin,
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="moon" size={16} color={tema.uyari} />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: tema.metin,
                flex: 1,
              }}
            >
              Sessiz Saat Aktif · {bekletilenSayisi} kayıt bekletiliyor
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setSessizBekletilenleriGoster((onceki) => !onceki)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: tema.ikincilYuzey,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: tema.vurgu,
              }}
            >
              {sessizBekletilenleriGoster ? 'Gizle' : 'Göster'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {varlikFiltresi ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 13,
            paddingVertical: 10,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.vurgu,
            backgroundColor: tema.vurguYumusak,
            marginBottom: 10,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="pricetag" size={16} color={tema.vurgu} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: tema.vurgu }}>
                Varlık Karnesi: {varlikFiltresi}
              </Text>
              <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }}>
                {gorunenKartlar.length} kayıt kronolojik listeleniyor
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={onVarlikFiltresiTemizle}
            style={[styles.monokromHapButon, { paddingHorizontal: 11, paddingVertical: 6 }]}
          >
            <Text style={styles.monokromHapButonYazi}>Tümüne Dön</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {!varlikFiltresi && takipGunuGelenler.length > 0 ? (
        <View
          style={{
            padding: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.uyari,
            backgroundColor: tema.uyariYumusak,
            marginBottom: 10,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Ionicons name="repeat" size={16} color={tema.uyari} />
            <Text style={{ fontSize: 13, fontWeight: '800', color: tema.metin }}>
              Takip Günü Gelenler ({takipGunuGelenler.length})
            </Text>
          </View>
          {takipGunuGelenler.slice(0, 3).map((tk) => (
            <View
              key={`bumerang-${tk.id}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                paddingTop: 6,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
              }}
            >
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => onKartDetayAc(tk)}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }} numberOfLines={1}>
                  {tk.baslik}
                </Text>
                {tk.varlik_etiketi || tk.sonraki_takip_notu ? (
                  <Text style={{ fontSize: 11, color: tema.ikincilMetin }} numberOfLines={1}>
                    {[tk.varlik_etiketi, tk.sonraki_takip_notu].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => onBumerangTamamla?.(tk)}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: tema.kart,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tema.ikincilMetin }}>
                    Tamam
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onBumerangYeniKartAc?.(tk)}
                  style={[styles.monokromHapButon, { paddingHorizontal: 10, paddingVertical: 6 }]}
                >
                  <Text style={[styles.monokromHapButonYazi, { fontSize: 11 }]}>
                    Yeni Takip Kartı Aç
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {hata ? (
        <View
          style={{
            paddingVertical: 28,
            paddingHorizontal: 20,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: tema.hata,
            backgroundColor: tema.kart,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            marginTop: 4,
          }}
        >
          <Ionicons name="alert-circle-outline" size={28} color={tema.hata} />
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: '600',
              color: tema.metin,
              textAlign: 'center',
              lineHeight: 19,
            }}
          >
            {hata}
          </Text>
          {onTekrarDene ? (
            <TouchableOpacity
              onPress={onTekrarDene}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 18, paddingVertical: 10, marginTop: 2 },
              ]}
            >
              <Ionicons name="refresh-outline" size={16} color={tema.monokromButonYazi} />
              <Text style={styles.monokromHapButonYazi}>Tekrar Dene</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : gorunenKartlar.length === 0 && segmentIzoleKartlari.length === 0 ? (
        <View
          style={{
            paddingVertical: 34,
            paddingHorizontal: 20,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.kart,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 4,
          }}
        >
          <Ionicons
            name={
              bekletilenSayisi > 0
                ? 'moon-outline'
                : akisSegmenti === 'tamamlanan'
                ? 'archive-outline'
                : 'checkmark-circle-outline'
            }
            size={28}
            color={tema.ikincilMetin}
          />
          <Text
            style={{
              fontSize: 14,
              fontWeight: '600',
              color: tema.ikincilMetin,
              textAlign: 'center',
            }}
          >
            {bekletilenSayisi > 0
              ? `${bekletilenSayisi} kayıt sessiz saat bitene kadar bekletiliyor.`
              : akisSegmenti === 'tamamlanan'
              ? 'Tamamlanmış aksiyon henüz yok.'
              : 'Bekleyen aksiyon yok — her şey yolunda'}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const listeAltBilgisi =
    akisSegmenti === 'tamamlanan' && dahaFazlaTamamlananVar ? (
      <View style={{ paddingVertical: 14, alignItems: 'center' }}>
        <TouchableOpacity
          testID="daha-fazla-yukle-buton"
          disabled={dahaFazlaYukleniyor}
          onPress={onDahaFazlaTamamlananYukle}
          activeOpacity={0.8}
          style={[
            styles.ikincilButon,
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingHorizontal: 22,
              paddingVertical: 11,
              borderRadius: 999,
            },
            dahaFazlaYukleniyor && { opacity: 0.65 },
          ]}
        >
          {dahaFazlaYukleniyor ? (
            <ActivityIndicator size="small" color={tema.vurgu} />
          ) : (
            <Ionicons name="chevron-down-circle-outline" size={17} color={tema.vurgu} />
          )}
          <Text style={styles.ikincilButonYazi}>
            {dahaFazlaYukleniyor ? 'Yükleniyor...' : 'Daha Fazla Yükle'}
          </Text>
        </TouchableOpacity>
      </View>
    ) : null;

  const renderAkisOgesi = ({ item: oge }: { item: AkisOgesi }) => {
    if (oge.tur === 'izole') {
      return izoleKartSatiriOlustur(oge.izole);
    }
    const kart = oge.kart;
        const katilimciListesi = kart.katilimcilar ?? [];
        const benimKatilim = katilimciListesi.find(
          (k) => k.kullanici_id === kullanici.id
        );
        const cokluKatilimciMi =
          katilimciListesi.length > 1 &&
          kart.kapanis_modu !== 'tek_kisi_yeterli';
        const onaylananKatilimciSayisi = cokluKatilimciMi
          ? katilimciListesi.filter((k) => k.durum === 'tamamlandi').length
          : 0;
        const benimPayimTamamlandi =
          cokluKatilimciMi && benimKatilim?.durum === 'tamamlandi';
        const revizeBekliyorMu =
          benimKatilim?.durum === 'revize_bekliyor' ||
          (!benimKatilim &&
            katilimciListesi.some((k) => k.durum === 'revize_bekliyor'));
        const tamamlandi = kapananKartMi(kart.durum) || benimPayimTamamlandi;
        const teyitBekliyor =
          !tamamlandi &&
          (kart.durum === 'teyit_bekliyor' ||
            benimKatilim?.durum === 'teyit_bekliyor');
        const ihtilafliMi = kart.durum === 'ihtilafli';
        const misafirKartiMi = Boolean(kart.misafir_erisim_kodu && !kart.hedef_kullanici_id);
        const yerelEslesme = misafirKartiMi
          ? yerelEslesmeHaritasi[kart.id]
          : undefined;
        const gonderdigimMi =
          kart.gonderen_kullanici_id === kullanici.id &&
          (misafirKartiMi || kart.hedef_kullanici_id !== kullanici.id);
        const kendimeMi =
          !misafirKartiMi &&
          kart.gonderen_kullanici_id === kullanici.id &&
          (!kart.hedef_kullanici_id || kart.hedef_kullanici_id === kullanici.id);

        const karsiTarafId = gonderdigimMi
          ? kart.hedef_kullanici_id
          : kart.gonderen_kullanici_id;
        const misafirKarsiMetin = yerelEslesme
          ? yerelEslesme.yerelEtiket &&
            !genelMisafirEtiketiMi(yerelEslesme.yerelEtiket) &&
            yerelEslesme.yerelEtiket !== yerelEslesme.yerelAd
            ? `${yerelEslesme.yerelAd} (${yerelEslesme.yerelEtiket})`
            : yerelEslesme.yerelAd
          : kart.misafir_alici_adi &&
            !genelMisafirEtiketiMi(kart.misafir_alici_adi)
          ? kart.misafir_alici_adi
          : 'Web Alıcısı';
        const karsiTarafMetni = misafirKartiMi && gonderdigimMi
          ? misafirKarsiMetin
          : kisiAdiVeEtiketiBul(
              kart.panel_id,
              karsiTarafId,
              kullaniciAdlari,
              panelEtiketleri,
              kullanici
            );

        const durumArkaPlan = tamamlandi
          ? tema.basariYumusak
          : ihtilafliMi
          ? 'rgba(239, 68, 68, 0.16)'
          : teyitBekliyor
          ? tema.uyariYumusak
          : tema.ikincilYuzey;
        const durumYaziRenk = tamamlandi
          ? tema.basari
          : ihtilafliMi
          ? '#F87171'
          : teyitBekliyor
          ? tema.uyari
          : tema.solukMetin;

        const altTurEtiket =
          kart.ozel_alanlar &&
          typeof kart.ozel_alanlar.alt_tur_etiket === 'string'
            ? kart.ozel_alanlar.alt_tur_etiket
            : null;
        const gidenMi = gonderdigimMi;
        const gelenMi = !kendimeMi && !gonderdigimMi;

        const yonRozetMetni = kendimeMi
          ? 'Kendine'
          : gidenMi
          ? `Sen → ${karsiTarafMetni}`
          : `${karsiTarafMetni} → Sen`;

        const kartArketip = kart.arketip ?? 'surec_gorev';
        const mikroRenk =
          tema.arketipRenkleri[kartArketip] ?? tema.arketipRenkleri.surec_gorev;
        const kategoriEtiketi =
          altTurEtiket ?? ARKETIP_KISA_ETIKET[kartArketip] ?? 'Kart';
        const kategoriIkonu =
          ARKETIP_MIKRO_IKON[kartArketip] ?? 'layers-outline';

        const durumSeritRengi = tamamlandi
          ? '#10B981'
          : kart.acil_mi
          ? '#F43F5E'
          : revizeBekliyorMu
          ? '#F59E0B'
          : teyitBekliyor
          ? '#6366F1'
          : kart.duyuru_modu
          ? '#14B8A6'
          : tema.sinir;

        return (
          <TepkiliKart
            key={kart.id}
            style={[
              styles.kart,
              {
                borderLeftWidth: 3,
                borderLeftColor: durumSeritRengi,
              },
              kart.acil_mi &&
                !tamamlandi && {
                  borderColor: 'rgba(244, 63, 94, 0.36)',
                  borderLeftColor: '#F43F5E',
                },
            ]}
            onPress={() => onKartDetayAc(kart)}
          >
            {/* Üst Satır: Mikro-Renkli Kategori Kapsülü + Durum Rozeti */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 8,
                  paddingVertical: 3.5,
                  borderRadius: 999,
                  backgroundColor: mikroRenk.zemin,
                  maxWidth: '64%',
                }}
              >
                <Ionicons name={kategoriIkonu} size={11.5} color={mikroRenk.ana} />
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: '700',
                    color: mikroRenk.ana,
                  }}
                  numberOfLines={1}
                >
                  {kategoriEtiketi}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {kart.gorsel_zorunlu && !tamamlandi ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 6,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: tema.ikincilYuzey,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                    }}
                  >
                    <Ionicons name="camera-outline" size={10.5} color={tema.ikincilMetin} />
                    <Text
                      style={{
                        fontSize: 9.5,
                        fontWeight: '700',
                        color: tema.ikincilMetin,
                      }}
                    >
                      Görsel
                    </Text>
                  </View>
                ) : null}
                {kart.varlik_etiketi ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => onVarlikSec?.(kart.varlik_etiketi!)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: tema.vurguYumusak,
                    }}
                  >
                    <Ionicons name="pricetag-outline" size={10} color={tema.vurgu} />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: tema.vurgu,
                      }}
                    >
                      {kart.varlik_etiketi}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {kart.misafir_durum && kart.misafir_durum !== 'yok' ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor:
                        kart.misafir_durum === 'onaylandi'
                          ? 'rgba(16, 185, 129, 0.14)'
                          : kart.misafir_durum === 'itiraz_edildi'
                          ? 'rgba(245, 158, 11, 0.16)'
                          : kart.misafir_durum === 'goruldu'
                          ? 'rgba(59, 130, 246, 0.14)'
                          : tema.vurguYumusak,
                    }}
                  >
                    <Ionicons
                      name={
                        kart.misafir_durum === 'onaylandi'
                          ? 'checkmark-circle'
                          : kart.misafir_durum === 'itiraz_edildi'
                          ? 'alert-circle'
                          : kart.misafir_durum === 'goruldu'
                          ? 'eye-outline'
                          : 'globe-outline'
                      }
                      size={10.5}
                      color={
                        kart.misafir_durum === 'onaylandi'
                          ? '#059669'
                          : kart.misafir_durum === 'itiraz_edildi'
                          ? '#D97706'
                          : kart.misafir_durum === 'goruldu'
                          ? '#2563EB'
                          : tema.vurgu
                      }
                    />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color:
                          kart.misafir_durum === 'onaylandi'
                            ? '#059669'
                            : kart.misafir_durum === 'itiraz_edildi'
                            ? '#D97706'
                            : kart.misafir_durum === 'goruldu'
                            ? '#2563EB'
                            : tema.vurgu,
                      }}
                    >
                      {kart.misafir_durum === 'onaylandi'
                        ? gorunumModu === 'bireysel'
                          ? 'Alıcı Onayladı ✓'
                          : 'Müşteri Onayladı ✓'
                        : kart.misafir_durum === 'itiraz_edildi'
                        ? 'Düzeltme İstendi'
                        : kart.misafir_durum === 'goruldu'
                        ? gorunumModu === 'bireysel'
                          ? 'Alıcı Görüntüledi'
                          : 'Müşteri Görüntüledi'
                        : 'Web Kartı Gönderildi'}
                    </Text>
                  </View>
                ) : null}
                {kart.duyuru_modu ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: 'rgba(20, 184, 166, 0.14)',
                    }}
                  >
                    <Ionicons name="megaphone-outline" size={10.5} color="#14B8A6" />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: '#14B8A6',
                      }}
                    >
                      Duyuru
                    </Text>
                  </View>
                ) : null}
                {cokluKatilimciMi ? (
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: tema.ikincilYuzey,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: tema.metin,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {onaylananKatilimciSayisi}/{katilimciListesi.length}{' '}
                      {kart.duyuru_modu ? 'Gördü' : 'Tamamlandı'}
                    </Text>
                  </View>
                ) : null}
                {revizeBekliyorMu && !tamamlandi ? (
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: tema.uyariYumusak,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: tema.uyari,
                      }}
                    >
                      Revize Bekliyor
                    </Text>
                  </View>
                ) : null}
                {kart.acil_mi && !tamamlandi ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: 'rgba(255, 56, 92, 0.14)',
                    }}
                  >
                    <Ionicons name="alert-circle" size={11} color="#FF385C" />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: '#FF385C',
                      }}
                    >
                      Acil
                    </Text>
                  </View>
                ) : null}
                {!(
                  (kart.misafir_durum === 'onaylandi' ||
                    kart.misafir_durum === 'itiraz_edildi') &&
                  !kapananKartMi(kart.durum)
                ) ? (
                  <View
                    style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}
                  >
                    <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
                      {benimPayimTamamlandi && !kapananKartMi(kart.durum)
                        ? 'Payın Onaylandı'
                        : gorunumModu === 'bireysel' && kart.durum === 'teyit_bekliyor'
                        ? 'Yanıt Bekliyor'
                        : KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Orta Katman: Güçlü Başlık + Tutar */}
            <View style={styles.modernKartOrta}>
              <Text
                style={[styles.kartBaslik, { fontSize: 15.5, lineHeight: 21 }]}
                numberOfLines={2}
              >
                {kart.baslik}
              </Text>
              {kart.tutar !== null &&
              kart.tutar !== undefined &&
              paneller.find((p) => p.id === kart.panel_id)
                ?.finans_katmani_aktif !== false ? (
                <Text style={[styles.tutarVurgu, { fontSize: 15 }]}>
                  {tutarBicimle(kart.tutar, kart.para_birimi)}
                </Text>
              ) : null}
            </View>

            {/* Alt İmza Satırı: İnce Ayırıcıyla Kişi + Panel + Zaman */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                paddingTop: 7,
                marginTop: 1,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
              }}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Ionicons
                  name={
                    gidenMi
                      ? 'arrow-up-outline'
                      : gelenMi
                      ? 'arrow-down-outline'
                      : 'person-outline'
                  }
                  size={12}
                  color={gidenMi || gelenMi ? tema.vurgu : tema.solukMetin}
                />
                <Text
                  style={[styles.kisiSatiri, { flexShrink: 1, marginTop: 0 }]}
                  numberOfLines={1}
                >
                  {yonRozetMetni} · {panelAdiBul(kart.panel_id, paneller)}
                </Text>
                {gorunumModu === 'kurumsal' && karsiTarafId ? (
                  <UnvanRozeti
                    kompakt
                    bilgi={panelUnvanHaritasi[`${kart.panel_id}:${karsiTarafId}`]}
                  />
                ) : null}
              </View>
              <Text style={styles.panelEtiket}>
                {tarihSaatBicimle(kart.olusturulma_tarihi)}
              </Text>
            </View>
          </TepkiliKart>
        );
  };

  return (
    <FlatList
      testID="akis-flatlist"
      data={birlesikAkisOgeleri}
      keyExtractor={(oge) =>
        oge.tur === 'izole' ? `izole-${oge.izole.id}` : `kart-${oge.kart.id}`
      }
      renderItem={renderAkisOgesi}
      ListHeaderComponent={listeBasligi}
      ListFooterComponent={listeAltBilgisi ?? undefined}
      contentContainerStyle={styles.icerikKutu}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={tema.vurgu}
          />
        ) : undefined
      }
    />
  );
}
