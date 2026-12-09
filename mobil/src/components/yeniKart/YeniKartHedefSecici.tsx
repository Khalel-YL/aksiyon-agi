import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  EnrichedConnection,
  GorunumModu,
  KapanisKurali,
  KapanisModu,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUyesi,
  PersonalGroupRow,
} from '../../types';
import { AkisKuraliTanimi } from '../../utils/akisKurallariMotoru';
import {
  CEMBER_KATMAN_ETIKETLERI,
  birimEtiketiTemizle,
  cemberKatmaniBul,
  panelKisiEtiketiBul,
} from '../../utils/helpers';

interface YeniKartHedefSeciciProps {
  kullanici: KullaniciKaydi | null;
  gorunumModu: GorunumModu;
  modPanelleri: PanelGorunumu[];
  seciliYeniPanelId: string;
  setYeniPanelId: (id: string) => void;
  panelUyeleri: PanelUyesi[];
  panelEtiketleri: Record<string, string>;
  uyeAcikIsSayilari: Record<string, number>;
  uyelerYukleniyor: boolean;
  uyeCevrimdisiNotu: string;
  yildizKatilimciMi: boolean;
  kurumsalCokluMod: boolean;
  setKurumsalCokluMod: (v: boolean) => void;
  topluMod: boolean;
  seciliTopluUyeler: string[];
  tumunuSecVeyaTemizle: () => void;
  topluUyeSecimDegistir: (uid: string) => void;
  hedefKullaniciId: string;
  setHedefKullaniciId: (id: string) => void;
  seciliKapanis: KapanisKurali;
  setSeciliKapanis: (k: KapanisKurali) => void;
  setAkisKuraliElleSecildiMi: (v: boolean) => void;
  akisGoster: boolean;
  akisSecenekleri: AkisKuraliTanimi[];
  seciliAkisAciklama: string;
  kapanisModu: KapanisModu;
  setKapanisModu: (m: KapanisModu) => void;
  duyuruModu?: boolean;
  bireyselHedefTipi: 'kendime' | 'kisi' | 'grup';
  setBireyselHedefTipi: (t: 'kendime' | 'kisi' | 'grup') => void;
  izoleHedefModu: 'yok' | 'spouse_only' | 'custom_group';
  setIzoleHedefModu: (m: 'yok' | 'spouse_only' | 'custom_group') => void;
  siraliBaglantilar: EnrichedConnection[];
  personalGroups: PersonalGroupRow[];
  seciliGrupId: string | null;
  setSeciliGrupId: (id: string | null) => void;
  seciliCemberUyeleri: string[];
  setSeciliCemberUyeleri: React.Dispatch<React.SetStateAction<string[]>>;
  onHataTemizle: () => void;
  onKisiDavetEt?: () => void;
  misafirModu?: boolean;
  setMisafirModu?: (v: boolean) => void;
  misafirAliciAdi?: string;
  setMisafirAliciAdi?: (v: string) => void;
  misafirAliciTelefon?: string;
  setMisafirAliciTelefon?: (v: string) => void;
  misafirWhatsappGonder?: boolean;
  setMisafirWhatsappGonder?: (v: boolean) => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function YeniKartHedefSecici({
  kullanici,
  gorunumModu,
  modPanelleri,
  seciliYeniPanelId,
  setYeniPanelId,
  panelUyeleri,
  panelEtiketleri,
  uyeAcikIsSayilari,
  uyelerYukleniyor,
  uyeCevrimdisiNotu,
  yildizKatilimciMi,
  kurumsalCokluMod,
  setKurumsalCokluMod,
  topluMod,
  seciliTopluUyeler,
  tumunuSecVeyaTemizle,
  topluUyeSecimDegistir,
  hedefKullaniciId,
  setHedefKullaniciId,
  seciliKapanis,
  setSeciliKapanis,
  setAkisKuraliElleSecildiMi,
  akisGoster,
  akisSecenekleri,
  seciliAkisAciklama,
  kapanisModu,
  setKapanisModu,
  duyuruModu = false,
  bireyselHedefTipi,
  setBireyselHedefTipi,
  izoleHedefModu,
  setIzoleHedefModu,
  siraliBaglantilar,
  personalGroups,
  seciliGrupId,
  setSeciliGrupId,
  seciliCemberUyeleri,
  setSeciliCemberUyeleri,
  onHataTemizle,
  onKisiDavetEt,
  misafirModu = false,
  setMisafirModu,
  misafirAliciAdi = '',
  setMisafirAliciAdi,
  misafirAliciTelefon = '',
  setMisafirAliciTelefon,
  misafirWhatsappGonder = true,
  setMisafirWhatsappGonder,
  tema,
  styles,
}: YeniKartHedefSeciciProps) {
  const bireyselMi = gorunumModu === 'bireysel';
  const cokluKisiSeciliMi = bireyselMi
    ? bireyselHedefTipi === 'grup' && seciliCemberUyeleri.length > 1
    : (topluMod || seciliKapanis === 'cogunluk_onayi') &&
      seciliTopluUyeler.length > 1;

  return (
    <>
      {modPanelleri.length > 1 ? (
        <View style={{ marginBottom: 8 }}>
          <Text style={styles.alanEtiketi}>
            {bireyselMi ? 'Alan' : 'Panel'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
          >
            {modPanelleri.map((panel) => {
              const aktifMi = seciliYeniPanelId === panel.id;
              return (
                <TouchableOpacity
                  key={panel.id}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => {
                    onHataTemizle();
                    setYeniPanelId(panel.id);
                  }}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {panel.ad}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
          gap: 8,
        }}
      >
        <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
          {topluMod ? 'Kime? (Çoklu)' : 'Kime?'}
        </Text>
        {!bireyselMi && panelUyeleri.length > 1 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => {
                const yeniCoklu = !kurumsalCokluMod;
                setKurumsalCokluMod(yeniCoklu);
                setAkisKuraliElleSecildiMi(false);
                if (!yeniCoklu && seciliKapanis === 'toplu_dagitim') {
                  setSeciliKapanis('ikili_mutabakat');
                }
              }}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: tema.vurgu,
                }}
              >
                {kurumsalCokluMod ? 'Tek Kişiye Dön' : 'Çoklu Seç'}
              </Text>
            </TouchableOpacity>
            {topluMod ? (
              <TouchableOpacity onPress={tumunuSecVeyaTemizle}>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: tema.ikincilMetin,
                  }}
                >
                  {seciliTopluUyeler.length === panelUyeleri.length
                    ? 'Temizle'
                    : 'Tümünü Seç'}
                </Text>
              </TouchableOpacity>
            ) : null}

            {setMisafirModu ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  misafirModu && styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setMisafirModu(true);
                  setIzoleHedefModu('yok');
                  setSeciliGrupId(null);
                  setSeciliCemberUyeleri([]);
                  onHataTemizle();
                }}
              >
                <Ionicons
                  name="globe-outline"
                  size={14}
                  color={misafirModu ? tema.monokromButonYazi : tema.ikincilMetin}
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    misafirModu && styles.aktifFiltreYazi,
                  ]}
                >
                  Uygulamasız Kişi
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>

      {yildizKatilimciMi ? (
        <View style={styles.yildizBilgiSeridi}>
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={tema.uyari}
          />
          <Text style={styles.yildizBilgiYazi}>
            Sadece yöneticilere kart gönderebilirsin
          </Text>
        </View>
      ) : null}

      {uyelerYukleniyor ? (
        <View style={styles.uyeYuklemeSatir}>
          <ActivityIndicator size="small" color={tema.vurgu} />
          <Text style={styles.panelEtiket}>Üyeler yükleniyor...</Text>
        </View>
      ) : bireyselMi ? (
        <View style={{ gap: 8, marginBottom: 10 }}>
          <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
            <TouchableOpacity
              style={[
                styles.filtreHap,
                !misafirModu &&
                  bireyselHedefTipi === 'kendime' &&
                  styles.aktifFiltreHap,
              ]}
              onPress={() => {
                setMisafirModu?.(false);
                setBireyselHedefTipi('kendime');
                setIzoleHedefModu('yok');
                setSeciliGrupId(null);
                setSeciliCemberUyeleri([]);
                setHedefKullaniciId(kullanici?.id ?? '');
                onHataTemizle();
              }}
            >
              <Text
                style={[
                  styles.filtreYazi,
                  !misafirModu &&
                    bireyselHedefTipi === 'kendime' &&
                    styles.aktifFiltreYazi,
                ]}
              >
                Kendime
              </Text>
            </TouchableOpacity>

            {onKisiDavetEt ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  {
                    borderColor: tema.vurgu,
                    backgroundColor: tema.vurguYumusak,
                  },
                ]}
                onPress={onKisiDavetEt}
              >
                <Ionicons name="person-add-outline" size={14} color={tema.vurgu} />
                <Text style={[styles.filtreYazi, { color: tema.vurgu }]}>
                  Kişi Davet Et
                </Text>
              </TouchableOpacity>
            ) : null}

            {siraliBaglantilar.length > 0 ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  !misafirModu &&
                    bireyselHedefTipi === 'kisi' &&
                    styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  setMisafirModu?.(false);
                  setBireyselHedefTipi('kisi');
                  setSeciliGrupId(null);
                  const ilk = siraliBaglantilar[0];
                  if (ilk.connection?.relation_type === 'spouse') {
                    setIzoleHedefModu('spouse_only');
                    setSeciliCemberUyeleri([]);
                  } else {
                    setIzoleHedefModu('custom_group');
                    setSeciliCemberUyeleri([ilk.otherAuthUserId]);
                  }
                  onHataTemizle();
                }}
              >
                <Ionicons
                  name="person-outline"
                  size={14}
                  color={
                    bireyselHedefTipi === 'kisi'
                      ? tema.monokromButonYazi
                      : tema.ikincilMetin
                  }
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    bireyselHedefTipi === 'kisi' && styles.aktifFiltreYazi,
                  ]}
                >
                  Kişi
                </Text>
              </TouchableOpacity>
            ) : null}

            {personalGroups.length > 0 || siraliBaglantilar.length > 1 ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  !misafirModu &&
                    bireyselHedefTipi === 'grup' &&
                    styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  setMisafirModu?.(false);
                  setBireyselHedefTipi('grup');
                  setIzoleHedefModu('custom_group');
                  if (personalGroups.length > 0) {
                    setSeciliGrupId(personalGroups[0].id);
                    setSeciliCemberUyeleri(personalGroups[0].member_auth_ids);
                  } else {
                    setSeciliGrupId(null);
                  }
                  onHataTemizle();
                }}
              >
                <Ionicons
                  name="people-outline"
                  size={14}
                  color={
                    bireyselHedefTipi === 'grup'
                      ? tema.monokromButonYazi
                      : tema.ikincilMetin
                  }
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    bireyselHedefTipi === 'grup' && styles.aktifFiltreYazi,
                  ]}
                >
                  Grup
                </Text>
              </TouchableOpacity>
            ) : null}

            {setMisafirModu ? (
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  misafirModu && styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setMisafirModu(true);
                  setIzoleHedefModu('yok');
                  setSeciliGrupId(null);
                  setSeciliCemberUyeleri([]);
                  onHataTemizle();
                }}
              >
                <Ionicons
                  name="globe-outline"
                  size={14}
                  color={misafirModu ? tema.monokromButonYazi : tema.ikincilMetin}
                />
                <Text
                  style={[
                    styles.filtreYazi,
                    misafirModu && styles.aktifFiltreYazi,
                  ]}
                >
                  Uygulamasız Kişi
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {bireyselHedefTipi === 'kisi' && siraliBaglantilar.length > 0 ? (
            <View style={{ gap: 6 }}>
              {(['cekirdek_aile', 'genis_aile', 'arkadaslar'] as const).map(
                (katmanKod) => {
                  const katmanKisileri = siraliBaglantilar.filter(
                    (b) =>
                      cemberKatmaniBul(b.connection?.relation_type) ===
                      katmanKod
                  );
                  if (katmanKisileri.length === 0) return null;
                  return (
                    <View key={katmanKod} style={{ gap: 4 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: tema.solukMetin,
                          letterSpacing: 0.2,
                        }}
                      >
                        {CEMBER_KATMAN_ETIKETLERI[katmanKod]}
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        overScrollMode="never"
                        contentContainerStyle={{ gap: 8 }}
                      >
                        {katmanKisileri.map((baglanti) => {
                          const esMi =
                            baglanti.connection?.relation_type === 'spouse';
                          const seciliMi = esMi
                            ? izoleHedefModu === 'spouse_only'
                            : izoleHedefModu === 'custom_group' &&
                              seciliCemberUyeleri.includes(
                                baglanti.otherAuthUserId
                              );
                          return (
                            <TouchableOpacity
                              key={baglanti.connection.id}
                              style={[
                                styles.filtreHap,
                                seciliMi && styles.aktifFiltreHap,
                              ]}
                              onPress={() => {
                                if (esMi) {
                                  setIzoleHedefModu('spouse_only');
                                  setSeciliCemberUyeleri([]);
                                } else {
                                  setIzoleHedefModu('custom_group');
                                  setSeciliCemberUyeleri([
                                    baglanti.otherAuthUserId,
                                  ]);
                                }
                                onHataTemizle();
                              }}
                            >
                              {esMi ? (
                                <Ionicons
                                  name="lock-closed"
                                  size={12}
                                  color={
                                    seciliMi
                                      ? tema.monokromButonYazi
                                      : tema.vurgu
                                  }
                                />
                              ) : null}
                              <Text
                                style={[
                                  styles.filtreYazi,
                                  seciliMi && styles.aktifFiltreYazi,
                                ]}
                              >
                                {baglanti.otherFullName?.trim() || 'Bağlantı'}
                                {esMi ? ' (Eş)' : ''}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  );
                }
              )}
            </View>
          ) : null}

          {bireyselHedefTipi === 'grup' ? (
            <View style={{ gap: 8 }}>
              {personalGroups.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  overScrollMode="never"
                  contentContainerStyle={{ gap: 8 }}
                >
                  {personalGroups.map((grup) => {
                    const seciliMi = seciliGrupId === grup.id;
                    return (
                      <TouchableOpacity
                        key={grup.id}
                        style={[
                          styles.filtreHap,
                          seciliMi && styles.aktifFiltreHap,
                        ]}
                        onPress={() => {
                          setSeciliGrupId(grup.id);
                          setSeciliCemberUyeleri(grup.member_auth_ids);
                          onHataTemizle();
                        }}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            seciliMi && styles.aktifFiltreYazi,
                          ]}
                        >
                          {grup.name} ({grup.member_auth_ids.length})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : null}
              <View style={styles.filtreSatir}>
                {siraliBaglantilar.map((baglanti) => {
                  const secili = seciliCemberUyeleri.includes(
                    baglanti.otherAuthUserId
                  );
                  return (
                    <TouchableOpacity
                      key={baglanti.connection.id}
                      style={[
                        styles.filtreHap,
                        secili && styles.aktifFiltreHap,
                      ]}
                      onPress={() => {
                        setSeciliGrupId(null);
                        setSeciliCemberUyeleri((onceki) =>
                          onceki.includes(baglanti.otherAuthUserId)
                            ? onceki.filter(
                                (id) => id !== baglanti.otherAuthUserId
                              )
                            : [...onceki, baglanti.otherAuthUserId]
                        );
                      }}
                    >
                      <Ionicons
                        name={secili ? 'checkbox' : 'square-outline'}
                        size={14}
                        color={
                          secili ? tema.monokromButonYazi : tema.ikincilMetin
                        }
                      />
                      <Text
                        style={[
                          styles.filtreYazi,
                          secili && styles.aktifFiltreYazi,
                        ]}
                      >
                        {baglanti.otherFullName?.trim() || 'Bağlantı'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
        >
          {panelUyeleri.map((uye) => {
            const cokluSecim = topluMod || seciliKapanis === 'cogunluk_onayi';
            const seciliMi =
              !misafirModu &&
              (cokluSecim
                ? seciliTopluUyeler.includes(uye.kullanici_id)
                : (hedefKullaniciId || kullanici?.id) === uye.kullanici_id);
            const uyeEtiketi =
              birimEtiketiTemizle(uye.sapka_etiketi) ||
              panelKisiEtiketiBul(
                seciliYeniPanelId,
                uye.kullanici_id,
                panelEtiketleri
              );
            const acikIsSayisi =
              uyeAcikIsSayilari[`${seciliYeniPanelId}:${uye.kullanici_id}`] ?? 0;
            return (
              <TouchableOpacity
                key={uye.kullanici_id}
                style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                onPress={() => {
                  setMisafirModu?.(false);
                  if (cokluSecim) {
                    topluUyeSecimDegistir(uye.kullanici_id);
                  } else {
                    setHedefKullaniciId(uye.kullanici_id);
                  }
                }}
              >
                {cokluSecim ? (
                  <Ionicons
                    name={seciliMi ? 'checkbox' : 'square-outline'}
                    size={14}
                    color={
                      seciliMi ? tema.monokromButonYazi : tema.ikincilMetin
                    }
                  />
                ) : null}
                <Text
                  style={[
                    styles.filtreYazi,
                    seciliMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {uye.ad_soyad || 'Üye'}
                  {uyeEtiketi ? ` • ${uyeEtiketi}` : ''}
                  {uye.ben_mi ? ' (Ben)' : ''}
                  {acikIsSayisi > 0 ? ` · ${acikIsSayisi} açık` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
          {setMisafirModu ? (
            <TouchableOpacity
              style={[styles.filtreHap, misafirModu && styles.aktifFiltreHap]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMisafirModu(true);
                setKurumsalCokluMod(false);
                onHataTemizle();
              }}
            >
              <Ionicons
                name="globe-outline"
                size={14}
                color={misafirModu ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={[
                  styles.filtreYazi,
                  misafirModu && styles.aktifFiltreYazi,
                ]}
              >
                Uygulamasız Kişi
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      )}

      {uyeCevrimdisiNotu ? (
        <Text
          style={[
            styles.panelEtiket,
            { marginTop: -4, marginBottom: 8, color: tema.solukMetin },
          ]}
        >
          {uyeCevrimdisiNotu}
        </Text>
      ) : null}

      {misafirModu ? (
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
          <View>
            <Text style={[styles.alanEtiketi, { marginBottom: 4 }]}>
              Kişi / Müşteri Adı
            </Text>
            <TextInput
              style={styles.girdi}
              placeholder="Örn: Ahmet Yılmaz"
              placeholderTextColor={tema.solukMetin}
              value={misafirAliciAdi}
              onChangeText={(v) => setMisafirAliciAdi?.(v)}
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
              onChangeText={(v) => setMisafirAliciTelefon?.(v)}
            />
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingTop: 2,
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
              onValueChange={(v) => setMisafirWhatsappGonder?.(v)}
              trackColor={{ false: tema.sinir, true: tema.vurgu }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      ) : null}

      {/* Çoklu Kişi Kapanış Modu (Birden fazla alıcı seçildiğinde ve Duyuru modunda değilse) */}
      {cokluKisiSeciliMi && !duyuruModu ? (
        <View style={{ marginBottom: 10, gap: 6 }}>
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            Çoklu Kişi Kapanış Kuralı
          </Text>
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: tema.ikincilYuzey,
              borderRadius: 12,
              padding: 3,
              borderWidth: 1,
              borderColor: tema.sinir,
              gap: 4,
            }}
          >
            {(
              [
                ['herkes_ayri', 'Herkes Ayrı Tamamlasın'],
                ['tek_kisi_yeterli', 'Tek Kişinin Bitirmesi Yeterli'],
              ] as const
            ).map(([kod, etiket]) => {
              const aktifMi = kapanisModu === kod;
              return (
                <TouchableOpacity
                  key={kod}
                  activeOpacity={0.82}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setKapanisModu(kod);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    paddingHorizontal: 6,
                    borderRadius: 9,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: aktifMi
                      ? tema.monokromButonZemin
                      : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      textAlign: 'center',
                      color: aktifMi
                        ? tema.monokromButonYazi
                        : tema.ikincilMetin,
                    }}
                    numberOfLines={2}
                  >
                    {etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Akıllı Akış Kuralı */}
      {akisGoster && akisSecenekleri.length > 0 ? (
        <View style={{ marginBottom: 10, gap: 6 }}>
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            Akış Kuralı
          </Text>
          <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
            {akisSecenekleri.map((k) => {
              const aktifMi = seciliKapanis === k.kod;
              return (
                <TouchableOpacity
                  key={k.kod}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSeciliKapanis(k.kod);
                    setAkisKuraliElleSecildiMi(true);
                  }}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {k.etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text
            style={{
              fontSize: 12,
              color: tema.solukMetin,
              lineHeight: 16,
            }}
            numberOfLines={1}
          >
            {seciliAkisAciklama}
          </Text>
        </View>
      ) : null}
    </>
  );
}
