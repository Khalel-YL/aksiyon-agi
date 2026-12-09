import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  finansBelgesiYukle,
  finansHareketiEkle,
  finansHareketiTersKayit,
} from '../../services/veriServisi';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  FINANS_KATEGORI_SECENEKLERI,
  FinansDurumu,
  FinansHareketi,
  FinansYonu,
  HazirKartEki,
  KartKaydi,
  ODEME_KANALI_ETIKETLERI,
  OdemeKanali,
  PanelGorunumu,
} from '../../types';
import {
  kullaniciDostuHataMesaji,
  panelAdiBul,
  tarihKisaBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
} from '../../utils/helpers';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../../utils/kvkkGorsel';
import { BottomSheetKapsayici } from '../BottomSheetKapsayici';
import { KvkkGorselModali } from '../KvkkGorselModali';
import { PremiumTarihSaatSecici } from '../PremiumTarihSaatSecici';
import { TepkiliKart } from '../TepkiliKart';

interface KurumsalKasaModallariProps {
  paneller: PanelGorunumu[];
  finansPanelleri: PanelGorunumu[];
  yazmaYetkiliPaneller: PanelGorunumu[];
  seciliPanelId: string | null;
  saltOkunurDenetimMi: boolean;
  hareketModalAcik: boolean;
  baslangicDurum: FinansDurumu;
  onHareketModalKapat: () => void;
  onHareketModalAc: (durum: FinansDurumu) => void;
  tahsilatSheetTipi: 'bekleyen' | 'vadesi_gecen' | null;
  onTahsilatSheetKapat: () => void;
  tahsilatSheetHareketleri: FinansHareketi[];
  tahsilatSheetKartlari: KartKaydi[];
  tahsilEdilenId: string | null;
  panelYazmaYetkiliMi: (panelId: string) => boolean;
  onHareketiTahsilEt: (hareket: FinansHareketi) => Promise<void>;
  onizlenenBelgeUrl: string | null;
  onBelgeOnizlemeKapat: () => void;
  tersHedefHareket: FinansHareketi | null;
  onTersHedefKapat: () => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onOzetYenile: () => Promise<void>;
  onVeriYenile?: () => Promise<void>;
  onBilgiNotu?: (mesaj: string) => void;
  onKartDetayAc?: (kart: KartKaydi) => void;
}

export function KurumsalKasaModallari({
  paneller,
  finansPanelleri,
  yazmaYetkiliPaneller,
  seciliPanelId,
  saltOkunurDenetimMi,
  hareketModalAcik,
  baslangicDurum,
  onHareketModalKapat,
  onHareketModalAc,
  tahsilatSheetTipi,
  onTahsilatSheetKapat,
  tahsilatSheetHareketleri,
  tahsilatSheetKartlari,
  tahsilEdilenId,
  panelYazmaYetkiliMi,
  onHareketiTahsilEt,
  onizlenenBelgeUrl,
  onBelgeOnizlemeKapat,
  tersHedefHareket,
  onTersHedefKapat,
  tema,
  styles,
  blurTargetRef,
  onOzetYenile,
  onVeriYenile,
  onBilgiNotu,
  onKartDetayAc,
}: KurumsalKasaModallariProps) {
  const [formPanelId, setFormPanelId] = useState('');
  const [formYon, setFormYon] = useState<FinansYonu>('gelir');
  const [formDurum, setFormDurum] = useState<FinansDurumu>('gerceklesti');
  const [formVadeTarihi, setFormVadeTarihi] = useState('');
  const [formKategori, setFormKategori] = useState<string>(
    FINANS_KATEGORI_SECENEKLERI[0]
  );
  const [formMuhatap, setFormMuhatap] = useState('');
  const [formTutar, setFormTutar] = useState('');
  const [formKanal, setFormKanal] = useState<OdemeKanali>('havale_eft');
  const [formAciklama, setFormAciklama] = useState('');
  const [hazirBelge, setHazirBelge] = useState<HazirKartEki | null>(null);
  const [duzenlenecekBelge, setDuzenlenecekBelge] =
    useState<HazirlananGorsel | null>(null);
  const [belgeSeciliyor, setBelgeSeciliyor] = useState(false);
  const [formHatasi, setFormHatasi] = useState('');
  const [formKaydediliyor, setFormKaydediliyor] = useState(false);

  const [tersGerekce, setTersGerekce] = useState('');
  const [tersHatasi, setTersHatasi] = useState('');
  const [tersKaydediliyor, setTersKaydediliyor] = useState(false);

  const formuSifirla = (durum: FinansDurumu = 'gerceklesti') => {
    setFormYon('gelir');
    setFormDurum(durum);
    setFormVadeTarihi('');
    setFormKategori(FINANS_KATEGORI_SECENEKLERI[0]);
    setFormMuhatap('');
    setFormTutar('');
    setFormKanal('havale_eft');
    setFormAciklama('');
    setHazirBelge(null);
    setDuzenlenecekBelge(null);
    setFormHatasi('');
  };

  useEffect(() => {
    if (!hareketModalAcik) return;
    const varsayilanPanel =
      (seciliPanelId &&
        yazmaYetkiliPaneller.find((p) => p.id === seciliPanelId)?.id) ||
      yazmaYetkiliPaneller[0]?.id ||
      '';
    setFormPanelId(varsayilanPanel);
    formuSifirla(baslangicDurum);
  }, [hareketModalAcik, baslangicDurum, seciliPanelId, yazmaYetkiliPaneller]);

  useEffect(() => {
    if (tersHedefHareket) {
      setTersGerekce('');
      setTersHatasi('');
    }
  }, [tersHedefHareket]);

  const belgeSec = async (kaynak: 'kamera' | 'galeri') => {
    setFormHatasi('');
    setBelgeSeciliyor(true);
    try {
      const secilen = await kameraVeyaGaleridenGorselSec(kaynak);
      if (secilen) {
        setDuzenlenecekBelge(secilen);
      }
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Fiş veya dekont seçilemedi.'));
    } finally {
      setBelgeSeciliyor(false);
    }
  };

  const hareketKaydet = async () => {
    const sayisal = Number(formTutar.replace(',', '.'));
    if (!formPanelId) {
      setFormHatasi('Lütfen bir panel seçiniz.');
      return;
    }
    if (!Number.isFinite(sayisal) || sayisal <= 0) {
      setFormHatasi('Geçerli bir tutar giriniz.');
      return;
    }
    setFormKaydediliyor(true);
    setFormHatasi('');
    try {
      let yuklenenBelgeYolu: string | null = null;
      if (hazirBelge) {
        yuklenenBelgeYolu = await finansBelgesiYukle({
          panelId: formPanelId,
          ek: hazirBelge,
        });
      }

      const sonuc = await finansHareketiEkle({
        panelId: formPanelId,
        yon: formYon,
        tutar: sayisal,
        durum: formDurum,
        vadeTarihi: formDurum === 'bekliyor' ? formVadeTarihi || null : null,
        kategori: formKategori,
        muhatap: formMuhatap.trim() || null,
        belgeYolu: yuklenenBelgeYolu,
        odemeKanali: formKanal,
        aciklama: formAciklama.trim() || null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const vadeliMi = formDurum === 'bekliyor';
      onHareketModalKapat();
      formuSifirla();
      onBilgiNotu?.(
        sonuc.kuyrugaAlindi
          ? 'Çevrimdışı kuyruk: Finans hareketi bağlantı gelince işlenecek.'
          : vadeliMi
          ? 'Vadeli kayıt eklendi.'
          : 'Finans hareketi kaydedildi.'
      );
      await onOzetYenile();
      if (onVeriYenile) await onVeriYenile();
    } catch (e: unknown) {
      setFormHatasi(
        kullaniciDostuHataMesaji(e, 'Finans hareketi kaydedilemedi.')
      );
    } finally {
      setFormKaydediliyor(false);
    }
  };

  const tersKayitOnayla = async () => {
    if (!tersHedefHareket) return;
    if (!tersGerekce.trim()) {
      setTersHatasi('Ters kayıt için gerekçe zorunludur.');
      return;
    }
    setTersKaydediliyor(true);
    setTersHatasi('');
    try {
      const sonuc = await finansHareketiTersKayit({
        hareketId: tersHedefHareket.id,
        gerekce: tersGerekce.trim(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onTersHedefKapat();
      setTersGerekce('');
      onBilgiNotu?.(
        sonuc.kuyrugaAlindi
          ? 'Çevrimdışı kuyruk: Ters kayıt bağlantı gelince işlenecek.'
          : 'Ters kayıt oluşturuldu.'
      );
      await onOzetYenile();
      if (onVeriYenile) await onVeriYenile();
    } catch (e: unknown) {
      setTersHatasi(
        kullaniciDostuHataMesaji(e, 'Ters kayıt oluşturulamadı.')
      );
    } finally {
      setTersKaydediliyor(false);
    }
  };

  return (
    <>
      {/* Hızlı Hareket Ekle Modalı */}
      <BottomSheetKapsayici
        acikMi={hareketModalAcik}
        onKapat={() => {
          onHareketModalKapat();
          formuSifirla();
        }}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        klavyeKorumali
        onUstKatmanKapat={() => setDuzenlenecekBelge(null)}
        ustKatman={
          duzenlenecekBelge ? (
            <KvkkGorselModali
              acikMi={Boolean(duzenlenecekBelge)}
              gorsel={duzenlenecekBelge}
              ekTipi="dekont"
              tema={tema}
              modalOlmadan
              onKapat={() => setDuzenlenecekBelge(null)}
              onHazirlandi={(hazirEk) => {
                setHazirBelge(hazirEk);
                setDuzenlenecekBelge(null);
              }}
            />
          ) : null
        }
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Gelir / Gider Kaydet</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => {
              onHareketModalKapat();
              formuSifirla();
            }}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 18 }}
        >
          <Text style={styles.alanEtiketi}>Panel</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
          >
            {yazmaYetkiliPaneller.map((p) => {
              const aktifMi = formPanelId === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormPanelId(p.id)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {p.ad}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.alanEtiketi}>Yön</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(['gelir', 'gider'] as const).map((y) => {
              const aktifMi = formYon === y;
              return (
                <TouchableOpacity
                  key={y}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormYon(y)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {y === 'gelir' ? 'Gelir' : 'Gider'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Durum</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(
              [
                ['gerceklesti', 'Kasada (Gerçekleşti)'],
                ['bekliyor', 'Vadeli / Bekliyor'],
              ] as const
            ).map(([kod, etiket]) => {
              const aktifMi = formDurum === kod;
              return (
                <TouchableOpacity
                  key={kod}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormDurum(kod)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {formDurum === 'bekliyor' ? (
            <PremiumTarihSaatSecici
              etiket="Vade Tarihi"
              tarihIso={formVadeTarihi}
              saatModu="yok"
              tema={tema}
              onTarihDegisti={setFormVadeTarihi}
            />
          ) : null}

          <Text style={styles.alanEtiketi}>Kategori</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {FINANS_KATEGORI_SECENEKLERI.map((kat) => {
              const aktifMi = formKategori === kat;
              return (
                <TouchableOpacity
                  key={kat}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormKategori(kat)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {kat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Kimden / Kime (Cari)</Text>
          <TextInput
            style={styles.girdi}
            value={formMuhatap}
            onChangeText={setFormMuhatap}
            placeholder={
              formYon === 'gelir'
                ? 'Örn: ABC İnşaat / Müşteri'
                : 'Örn: Tedarikçi / Personel'
            }
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Tutar (₺)</Text>
          <TextInput
            style={styles.girdi}
            value={formTutar}
            onChangeText={(m) => {
              setFormTutar(m);
              if (formHatasi) setFormHatasi('');
            }}
            placeholder="Örn: 2500"
            placeholderTextColor={tema.placeholder}
            keyboardType="numeric"
          />

          <Text style={styles.alanEtiketi}>Ödeme Kanalı</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(
              ['havale_eft', 'nakit', 'kart', 'cek_senet'] as OdemeKanali[]
            ).map((k) => {
              const aktifMi = formKanal === k;
              return (
                <TouchableOpacity
                  key={k}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormKanal(k)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {ODEME_KANALI_ETIKETLERI[k]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Kısa Açıklama (İsteğe Bağlı)</Text>
          <TextInput
            style={styles.girdi}
            value={formAciklama}
            onChangeText={setFormAciklama}
            placeholder="Örn: Ocak aidat tahsilatı"
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Fiş / Dekont Ekle (İsteğe Bağlı)</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <TouchableOpacity
              disabled={belgeSeciliyor}
              onPress={() => void belgeSec('kamera')}
              style={[styles.ikincilButon, { flex: 1, paddingVertical: 9 }]}
            >
              <Ionicons name="camera-outline" size={16} color={tema.metin} />
              <Text style={styles.ikincilButonYazi}>Kamera</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={belgeSeciliyor}
              onPress={() => void belgeSec('galeri')}
              style={[styles.ikincilButon, { flex: 1, paddingVertical: 9 }]}
            >
              <Ionicons name="images-outline" size={16} color={tema.metin} />
              <Text style={styles.ikincilButonYazi}>Galeri</Text>
            </TouchableOpacity>
          </View>

          {hazirBelge ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                padding: 8,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.basari,
                backgroundColor: tema.basariYumusak,
                marginBottom: 12,
              }}
            >
              <Image
                source={{
                  uri: `data:image/jpeg;base64,${hazirBelge.onizlemeBase64}`,
                }}
                style={{ width: 46, height: 36, borderRadius: 8 }}
                resizeMode="cover"
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  fontWeight: '700',
                  color: tema.metin,
                }}
              >
                Fiş / dekont eklendi (KVKK temiz)
              </Text>
              <TouchableOpacity onPress={() => setHazirBelge(null)}>
                <Ionicons name="close-circle" size={20} color={tema.hata} />
              </TouchableOpacity>
            </View>
          ) : null}

          {formHatasi ? (
            <Text style={styles.hataYazi}>{formHatasi}</Text>
          ) : null}

          <TouchableOpacity
            style={[styles.anaButon, formKaydediliyor && { opacity: 0.7 }]}
            onPress={hareketKaydet}
            disabled={formKaydediliyor}
          >
            <Text style={styles.anaButonYazi}>
              {formKaydediliyor
                ? 'Kaydediliyor...'
                : formDurum === 'bekliyor'
                ? 'Vadeli Kaydı Ekle'
                : 'Hareketi Kaydet'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </BottomSheetKapsayici>

      {/* Bekleyen / Vadesi Geçen Tahsilat & Vadeli Kayıtlar Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(tahsilatSheetTipi)}
        onKapat={onTahsilatSheetKapat}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>
            {tahsilatSheetTipi === 'vadesi_gecen'
              ? 'Vadesi Geçenler'
              : 'Bekleyenler & Vadeler'}
          </Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={onTahsilatSheetKapat}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: 430 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        >
          {tahsilatSheetHareketleri.length === 0 &&
          tahsilatSheetKartlari.length === 0 ? (
            <View style={{ paddingVertical: 18, alignItems: 'center', gap: 6 }}>
              <Text style={styles.panelEtiket}>
                {tahsilatSheetTipi === 'vadesi_gecen'
                  ? 'Vadesi geçmiş alacak veya ödeme bulunmuyor.'
                  : 'Bekleyen tahsilat kartı veya vadeli kayıt bulunmuyor.'}
              </Text>
            </View>
          ) : null}

          {tahsilatSheetHareketleri.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Vadeli Defter Kayıtları ({tahsilatSheetHareketleri.length})
              </Text>
              {tahsilatSheetHareketleri.map((h) => {
                const vade = h.vade_tarihi
                  ? vadeDurumuHesapla(h.vade_tarihi)
                  : null;
                const yetkiliMi = panelYazmaYetkiliMi(h.panel_id);
                const isleniyor = tahsilEdilenId === h.id;
                return (
                  <View
                    key={h.id}
                    style={[
                      styles.kart,
                      { marginBottom: 0, padding: 12, gap: 8 },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <View
                            style={[
                              styles.durumRozet,
                              {
                                backgroundColor:
                                  h.yon === 'gelir'
                                    ? tema.basariYumusak
                                    : tema.hataYumusak,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.durumRozetYazi,
                                {
                                  color:
                                    h.yon === 'gelir'
                                      ? tema.basari
                                      : tema.hata,
                                },
                              ]}
                            >
                              {h.yon === 'gelir' ? 'Alacak' : 'Ödeme'}
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 13.5,
                              fontWeight: '700',
                              color: tema.metin,
                              flexShrink: 1,
                            }}
                            numberOfLines={1}
                          >
                            {h.muhatap || h.kategori}
                          </Text>
                        </View>
                        <Text style={styles.panelEtiket} numberOfLines={1}>
                          {h.kategori}
                          {finansPanelleri.length > 1 ? ` · ${h.panel_adi}` : ''}
                          {h.vade_tarihi
                            ? ` · Vade: ${tarihKisaBicimle(h.vade_tarihi)}${
                                vade?.geciktiMi ? ` (${vade.etiket})` : ''
                              }`
                            : ''}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '800',
                          color: vade?.geciktiMi
                            ? tema.hata
                            : h.yon === 'gelir'
                            ? tema.basari
                            : tema.hata,
                        }}
                      >
                        {tutarBicimle(h.tutar, h.para_birimi)}
                      </Text>
                    </View>
                    {yetkiliMi ? (
                      <TouchableOpacity
                        disabled={Boolean(tahsilEdilenId)}
                        onPress={() => void onHareketiTahsilEt(h)}
                        style={{
                          alignSelf: 'flex-end',
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor:
                            h.yon === 'gelir'
                              ? tema.basariYumusak
                              : tema.uyariYumusak,
                          borderWidth: 1,
                          borderColor:
                            h.yon === 'gelir' ? tema.basari : tema.uyari,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color:
                              h.yon === 'gelir' ? tema.basari : tema.uyari,
                          }}
                        >
                          {isleniyor
                            ? 'İşleniyor...'
                            : h.yon === 'gelir'
                            ? 'Tahsil Edildi'
                            : 'Ödendi'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {tahsilatSheetKartlari.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Açık Tahsilat Kartları ({tahsilatSheetKartlari.length})
              </Text>
              {tahsilatSheetKartlari.map((kart) => {
                const kalan = Math.max(
                  0,
                  Number(kart.tutar ?? 0) - Number(kart.odenen_tutar ?? 0)
                );
                const vade = kart.vade_tarihi
                  ? vadeDurumuHesapla(kart.vade_tarihi)
                  : null;
                return (
                  <TepkiliKart
                    key={kart.id}
                    onPress={() => {
                      onTahsilatSheetKapat();
                      onKartDetayAc?.(kart);
                    }}
                    style={[
                      styles.kart,
                      {
                        marginBottom: 0,
                        padding: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                        numberOfLines={1}
                      >
                        {kart.baslik}
                      </Text>
                      <Text style={styles.panelEtiket} numberOfLines={1}>
                        {panelAdiBul(kart.panel_id, paneller)}
                        {kart.vade_tarihi
                          ? ` · Vade: ${tarihKisaBicimle(kart.vade_tarihi)}${
                              vade?.geciktiMi ? ` (${vade.etiket})` : ''
                            }`
                          : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '800',
                          color: vade?.geciktiMi ? tema.hata : tema.vurgu,
                        }}
                      >
                        {tutarBicimle(kalan, kart.para_birimi)}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={tema.solukMetin}
                      />
                    </View>
                  </TepkiliKart>
                );
              })}
            </View>
          ) : null}

          {!saltOkunurDenetimMi && yazmaYetkiliPaneller.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                onTahsilatSheetKapat();
                setTimeout(() => {
                  onHareketModalAc('bekliyor');
                }, 180);
              }}
              style={[styles.ikincilButon, { marginTop: 4 }]}
            >
              <Text style={styles.ikincilButonYazi}>
                + Vadeli Alacak / Borç Ekle
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </BottomSheetKapsayici>

      {/* Belge Önizleme Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(onizlenenBelgeUrl)}
        onKapat={onBelgeOnizlemeKapat}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Fiş / Dekont</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={onBelgeOnizlemeKapat}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        {onizlenenBelgeUrl ? (
          <Image
            source={{ uri: onizlenenBelgeUrl }}
            style={{
              width: '100%',
              height: 360,
              borderRadius: 14,
              backgroundColor: tema.ikincilYuzey,
            }}
            resizeMode="contain"
          />
        ) : null}
      </BottomSheetKapsayici>

      {/* Ters Kayıt Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(tersHedefHareket)}
        onKapat={onTersHedefKapat}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        klavyeKorumali
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Ters Kayıt Oluştur</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={onTersHedefKapat}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        <Text style={styles.alanEtiketi}>İptal / Ters Kayıt Gerekçesi *</Text>
        <TextInput
          style={styles.girdi}
          value={tersGerekce}
          onChangeText={(m) => {
            setTersGerekce(m);
            if (tersHatasi) setTersHatasi('');
          }}
          placeholder="Örn: Yanlış tutar girildi"
          placeholderTextColor={tema.placeholder}
        />

        {tersHatasi ? <Text style={styles.hataYazi}>{tersHatasi}</Text> : null}

        <TouchableOpacity
          style={[
            styles.anaButon,
            { backgroundColor: tema.hata },
            tersKaydediliyor && { opacity: 0.7 },
          ]}
          onPress={tersKayitOnayla}
          disabled={tersKaydediliyor}
        >
          <Text style={[styles.anaButonYazi, { color: '#FFFFFF' }]}>
            {tersKaydediliyor ? 'İşleniyor...' : 'Ters Kaydı Onayla'}
          </Text>
        </TouchableOpacity>
      </BottomSheetKapsayici>
    </>
  );
}
