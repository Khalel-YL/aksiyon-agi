import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  GorunumModu,
  HareketKaydi,
  KART_DURUM_ETIKETLERI,
  KartDurumu,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
  PrivateCardTemplate,
  PrivateCardWithMembers,
} from '../types';
import {
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  sessizSaatteMi,
  tutarBicimle,
} from '../utils/helpers';

interface KartlarSekmesiProps {
  kullanici: KullaniciKaydi;
  kartlar: KartKaydi[];
  paneller: PanelGorunumu[];
  hareketler: HareketKaydi[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  gorunumModu: GorunumModu;
  kartYonFiltresi: KartYonFiltresi;
  setKartYonFiltresi: (filtre: KartYonFiltresi) => void;
  seciliPanelFiltresi: string | null;
  setSeciliPanelFiltresi: (panelId: string | null) => void;
  islemdekiKartId: string | null;
  tema: Tema;
  styles: UygulamaStilleri;
  onKartIslemYap: (kart: KartKaydi) => void;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
  onKartDetayAc: (kart: KartKaydi) => void;
  onYeniPanelAc: () => void;
  onModSifirla: () => void;
  izoleKartlar?: PrivateCardWithMembers[];
  bekleyenDavetSayisi?: number;
  hata?: string | null;
  akisSegmenti?: 'aktif' | 'tamamlanan';
  setAkisSegmenti?: (seg: 'aktif' | 'tamamlanan') => void;
  onTekrarDene?: () => void;
  onIzoleKartDetayAc?: (kart: PrivateCardWithMembers) => void;
  onCemberAc?: () => void;
  aktifAuthUserId?: string;
}

type AkisSegmenti = 'aktif' | 'tamamlanan';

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
  bekleyenDavetSayisi = 0,
  hata = null,
  akisSegmenti: disAkisSegmenti,
  setAkisSegmenti: disSetAkisSegmenti,
  onTekrarDene,
  onIzoleKartDetayAc,
  onCemberAc,
  aktifAuthUserId,
}: KartlarSekmesiProps) {
  const [icAkisSegmenti, setIcAkisSegmenti] = useState<AkisSegmenti>('aktif');
  const akisSegmenti = disAkisSegmenti ?? icAkisSegmenti;
  const setAkisSegmenti = disSetAkisSegmenti ?? setIcAkisSegmenti;
  const [sessizBekletilenleriGoster, setSessizBekletilenleriGoster] =
    useState(false);
  const [aramaMetni, setAramaMetni] = useState('');
  const [hizliSuzgec, setHizliSuzgec] = useState<'yok' | 'acil' | 'teyit'>('yok');

  const temizArama = aramaMetni.trim().toLocaleLowerCase('tr-TR');

  const { acilVarMi, teyitBekleyenVarMi } = useMemo(() => {
    let acil = false;
    let teyit = false;
    for (const k of kartlar) {
      if (kapananKartMi(k.durum)) continue;
      if (k.acil_mi) acil = true;
      if (k.durum === 'teyit_bekliyor') teyit = true;
    }
    return { acilVarMi: acil, teyitBekleyenVarMi: teyit };
  }, [kartlar]);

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
      liste = liste.filter((k) => k.durum === 'teyit_bekliyor');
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
        if (hizliSuzgec === 'acil' || hizliSuzgec === 'teyit') {
          continue;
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
      if (kapananKartMi(kart.durum)) {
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
    aktifIzoleKartlar.length,
    tamamlananIzoleKartlar.length,
  ]);

  const kisiselSessizAktifMi = sessizSaatteMi(
    kullanici.sessiz_saat_aktif,
    kullanici.sessiz_baslangic,
    kullanici.sessiz_bitis,
    kullanici.hafta_sonu_sessiz
  );

  const { bekletilenSayisi, gorunenKartlar } = useMemo(() => {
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
  ]);

  const bireyselUstCubuk =
    gorunumModu === 'bireysel' && onCemberAc ? (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 12,
        }}
      >
        <TouchableOpacity
          onPress={onCemberAc}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 9,
            paddingHorizontal: 14,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.kart,
          }}
        >
          <Ionicons name="shield-outline" size={15} color={tema.metin} />
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
            Çember & Gizlilik
          </Text>
          {bekleyenDavetSayisi > 0 ? (
            <View
              style={{
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                paddingHorizontal: 5,
                backgroundColor: '#FF385C',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' }}>
                {bekleyenDavetSayisi}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>
    ) : null;

  const izoleKartlarBolumu =
    gorunumModu === 'bireysel' && segmentIzoleKartlari.length > 0 ? (
      <View style={{ marginBottom: 14, gap: 8 }}>
        <Text style={styles.bolumBaslik}>
          İzole Kartlarım ({segmentIzoleKartlari.length})
        </Text>
        {segmentIzoleKartlari.map((izole) => {
          const icerik = (izole.content ?? {}) as {
            not?: unknown;
            tarih?: unknown;
          };
          const notMetni =
            typeof icerik.not === 'string' ? icerik.not.trim() : '';
          const tarihMetni =
            typeof icerik.tarih === 'string' ? icerik.tarih.trim() : '';
          const tamamlandi = izole.status === 'completed';

          return (
            <TouchableOpacity
              key={izole.id}
              activeOpacity={0.86}
              onPress={() => onIzoleKartDetayAc?.(izole)}
              style={[
                styles.kart,
                {
                  gap: 6,
                  borderColor: 'rgba(255, 56, 92, 0.28)',
                },
              ]}
            >
              <View style={styles.kartUst}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: 'rgba(255, 56, 92, 0.12)',
                  }}
                >
                  <Ionicons name="lock-closed" size={11} color="#FF385C" />
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '700',
                      color: '#FF385C',
                    }}
                  >
                    {IZOLE_SABLON_ETIKETI[izole.template] ?? izole.template}
                  </Text>
                </View>
                <View
                  style={[
                    styles.durumRozet,
                    {
                      backgroundColor: tamamlandi
                        ? tema.basariYumusak
                        : tema.ikincilYuzey,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.durumRozetYazi,
                      { color: tamamlandi ? tema.basari : tema.solukMetin },
                    ]}
                  >
                    {tamamlandi ? 'Tamamlandı' : 'Aktif'}
                  </Text>
                </View>
              </View>

              <Text style={styles.kartBaslik} numberOfLines={2}>
                {izole.title}
              </Text>

              {notMetni ? (
                <Text style={styles.kartOzet} numberOfLines={2}>
                  {notMetni}
                </Text>
              ) : null}

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Text style={styles.panelEtiket}>
                  {izole.creatorFullName
                    ? `Oluşturan: ${izole.creatorFullName}`
                    : 'İzole Paylaşım'}
                </Text>
                {tarihMetni ? (
                  <Text style={styles.panelEtiket}>{tarihMetni}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    ) : null;

  if (paneller.length === 0) {
    const kurumsalMi = gorunumModu === 'kurumsal';
    return (
      <>
        {bireyselUstCubuk}
        {izoleKartlarBolumu}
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
            : 'Bireysel Ortak Havuzun Henüz Yok'}
        </Text>
        <Text style={styles.bosModAciklama}>
          {kurumsalMi
            ? 'Üyelerin birbirini görmediği izole yönetim panelini tek dokunuşla kurabilirsin.'
            : 'Aile veya ekip içi herkesin birbirini görebildiği ortak havuzu hemen açabilirsin.'}
        </Text>
        <View style={styles.bosModButonSatir}>
          <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {kurumsalMi ? 'Kurumsal Panel Kur' : 'Bireysel Panel Kur'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
            <Text style={styles.ikincilButonYazi}>
              {kurumsalMi ? 'Bireysele Geç' : 'Kurumsala Geç'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      </>
    );
  }

  const toplamAkisKayitSayisi =
    kartlar.length + (gorunumModu === 'bireysel' ? izoleKartlar.length : 0);

  return (
    <>
      {bireyselUstCubuk}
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

      {/* Sade Tek Satırlık Arama Kutusu (3+ kart varsa) */}
      {toplamAkisKayitSayisi >= 3 ? (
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
            marginBottom: 10,
          }}
        >
          <Ionicons name="search-outline" size={16} color={tema.solukMetin} />
          <TextInput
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
          {aramaMetni ? (
            <TouchableOpacity onPress={() => setAramaMetni('')}>
              <Ionicons name="close-circle" size={16} color={tema.solukMetin} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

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

      {izoleKartlarBolumu}

      {/* Sadeleştirilmiş 3 Katmanlı Kart Satırları */}
      {gorunenKartlar.map((kart) => {
        const tamamlandi = kapananKartMi(kart.durum);
        const teyitBekliyor = kart.durum === 'teyit_bekliyor';
        const gonderdigimMi =
          kart.gonderen_kullanici_id === kullanici.id &&
          kart.hedef_kullanici_id !== kullanici.id;
        const kendimeMi =
          kart.gonderen_kullanici_id === kullanici.id &&
          (!kart.hedef_kullanici_id || kart.hedef_kullanici_id === kullanici.id);

        const karsiTarafId = gonderdigimMi
          ? kart.hedef_kullanici_id
          : kart.gonderen_kullanici_id;
        const karsiTarafMetni = kisiAdiVeEtiketiBul(
          kart.panel_id,
          karsiTarafId,
          kullaniciAdlari,
          panelEtiketleri,
          kullanici
        );

        const durumArkaPlan = tamamlandi
          ? tema.basariYumusak
          : teyitBekliyor
          ? tema.uyariYumusak
          : tema.ikincilYuzey;
        const durumYaziRenk = tamamlandi
          ? tema.basari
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

        return (
          <TouchableOpacity
            key={kart.id}
            style={[styles.kart, { gap: 8 }]}
            activeOpacity={0.86}
            onPress={() => onKartDetayAc(kart)}
          >
            {/* Üst Satır: Zarif Yön Rozeti + Alt Tür Etiketi */}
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
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: gidenMi
                    ? tema.vurguYumusak
                    : gelenMi
                    ? tema.ikincilYuzey
                    : tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: gelenMi
                    ? tema.vurgu
                    : gidenMi
                    ? 'transparent'
                    : tema.sinir,
                  maxWidth: '72%',
                }}
              >
                <Ionicons
                  name={
                    gidenMi
                      ? 'arrow-up-outline'
                      : gelenMi
                      ? 'arrow-down-outline'
                      : 'ellipse-outline'
                  }
                  size={12}
                  color={gidenMi || gelenMi ? tema.vurgu : tema.solukMetin}
                />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: gidenMi || gelenMi ? tema.metin : tema.solukMetin,
                  }}
                  numberOfLines={1}
                >
                  {yonRozetMetni}
                </Text>
              </View>

              {altTurEtiket ? (
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: tema.solukMetin,
                  }}
                  numberOfLines={1}
                >
                  {altTurEtiket}
                </Text>
              ) : null}
            </View>

            {/* 1. Katman: Başlık + Tutar / Acil Vurgusu */}
            <View style={styles.modernKartOrta}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {kart.acil_mi && !tamamlandi ? (
                  <Ionicons name="alert-circle" size={16} color="#FF385C" />
                ) : null}
                <Text style={[styles.kartBaslik, { flex: 1 }]} numberOfLines={2}>
                  {kart.baslik}
                </Text>
              </View>
              {kart.tutar !== null &&
              kart.tutar !== undefined &&
              paneller.find((p) => p.id === kart.panel_id)
                ?.finans_katmani_aktif !== false ? (
                <Text style={styles.tutarVurgu}>
                  {tutarBicimle(kart.tutar, kart.para_birimi)}
                </Text>
              ) : null}
            </View>

            {/* 2. Katman & 3. Katman: Panel Adı + Tek Sade Durum Rozeti */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <Text style={[styles.kisiSatiri, { flex: 1, marginTop: 0 }]} numberOfLines={1}>
                {panelAdiBul(kart.panel_id, paneller)}
              </Text>
              <View
                style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}
              >
                <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
                  {gorunumModu === 'bireysel' && kart.durum === 'teyit_bekliyor'
                    ? 'Yanıt Bekliyor'
                    : KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
    </>
  );
}
