import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  GorunumModu,
  HareketKaydi,
  KART_DURUM_ETIKETLERI,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
} from '../types';
import {
  kalipBilgisi,
  karsiTarafOnayiBekleniyorMu,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  tarihKisaBicimle,
  tarihSaatBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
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
}

export function KartlarSekmesi({
  kullanici,
  kartlar,
  paneller,
  hareketler,
  kullaniciAdlari,
  panelEtiketleri,
  gorunumModu,
  kartYonFiltresi,
  setKartYonFiltresi,
  seciliPanelFiltresi,
  setSeciliPanelFiltresi,
  islemdekiKartId,
  tema,
  styles,
  onKartIslemYap,
  onDuzeltmeKaydiAc,
  onKartDetayAc,
  onYeniPanelAc,
  onModSifirla,
}: KartlarSekmesiProps) {
  const filtrelenmisKartlar = useMemo(() => {
    let liste = kartlar;
    if (seciliPanelFiltresi) {
      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
    }
    if (kartYonFiltresi === 'bekleyen') {
      return liste.filter((k) => k.durum !== 'tamamlandi');
    }
    if (kartYonFiltresi === 'bana_gelenler') {
      return liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
    }
    if (kartYonFiltresi === 'gonderdiklerim') {
      return liste.filter(
        (k) =>
          k.gonderen_kullanici_id === kullanici.id &&
          k.hedef_kullanici_id !== kullanici.id
      );
    }
    return liste;
  }, [kartlar, seciliPanelFiltresi, kartYonFiltresi, kullanici.id]);

  const bekleyenSayisi = useMemo(
    () => kartlar.filter((k) => k.durum !== 'tamamlandi').length,
    [kartlar]
  );

  if (paneller.length === 0 && gorunumModu !== 'tumu') {
    const kurumsalMi = gorunumModu === 'kurumsal';
    return (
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
            ? 'Kurumsal Yıldız Panelin Henüz Yok'
            : 'Bireysel Ortak Havuzun Henüz Yok'}
        </Text>
        <Text style={styles.bosModAciklama}>
          {kurumsalMi
            ? 'Müşteri, daire veya veli gibi üyelerin birbirini görmediği izole yönetim panelini tek dokunuşla kurabilirsin.'
            : 'Ev, aile veya yakın ekip içi herkesin birbirini görebildiği ortak havuz panelini hemen açabilirsin.'}
        </Text>
        <View style={styles.bosModButonSatir}>
          <TouchableOpacity style={styles.anaButon} onPress={onYeniPanelAc}>
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {kurumsalMi ? 'Kurumsal Yıldız Panel Kur' : 'Bireysel Panel Kur'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ikincilButon} onPress={onModSifirla}>
            <Text style={styles.ikincilButonYazi}>Tümünü Göster</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <>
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
            [
              'bekleyen',
              bekleyenSayisi > 0 ? `Bekleyen (${bekleyenSayisi})` : 'Bekleyen',
            ],
            ['bana_gelenler', 'Bana Gelen'],
            ['gonderdiklerim', 'Gönderdiğim'],
          ] as const
        ).map(([deger, etiket]) => {
          const aktifMi = kartYonFiltresi === deger;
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
      </ScrollView>

      {filtrelenmisKartlar.length === 0 ? (
        <View style={styles.bosModKart}>
          <View style={styles.bosModIkonDaire}>
            <Ionicons
              name="checkmark-done-outline"
              size={24}
              color={tema.vurgu}
            />
          </View>
          <Text style={styles.bosModBaslik}>Gösterilecek Kart Yok</Text>
          <Text style={styles.bosModAciklama}>
            Seçili filtrede aksiyon kartı bulunmuyor. Sağ alttaki Yeni
            düğmesinden yeni bir kart yayınlayabilirsin.
          </Text>
        </View>
      ) : null}

      {filtrelenmisKartlar.map((kart) => {
        const bilgi = kalipBilgisi(kart.kalip);
        const gorsel = KALIP_GORSELLERI[kart.kalip];
        const kalipRenk = tema.koyuMu ? gorsel.renkKoyu : gorsel.renkAcik;
        const tamamlandi = kart.durum === 'tamamlandi';
        const teyitBekliyor = kart.durum === 'teyit_bekliyor';
        const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(
          kart,
          kullanici.id,
          hareketler
        );
        const mesgul = islemdekiKartId === kart.id;
        const gonderdigimMi =
          kart.gonderen_kullanici_id === kullanici.id &&
          kart.hedef_kullanici_id !== kullanici.id;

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
        const yonOnEki = gonderdigimMi
          ? 'Muhatap'
          : kart.gonderen_kullanici_id === kullanici.id
          ? 'Kayıt'
          : 'Gönderen';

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

        return (
          <TouchableOpacity
            key={kart.id}
            style={styles.kart}
            activeOpacity={0.86}
            onPress={() => onKartDetayAc(kart)}
          >
            <View style={styles.kartUst}>
              <View style={styles.kategoriSatir}>
                <Ionicons name={gorsel.ikon} size={15} color={kalipRenk} />
                <Text style={styles.kalipRozet}>{bilgi.etiket}</Text>
              </View>
              <View
                style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}
              >
                <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
                  {KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
                </Text>
              </View>
            </View>

            <View style={styles.modernKartOrta}>
              <Text style={styles.kartBaslik} numberOfLines={2}>
                {kart.baslik}
              </Text>
              {kart.tutar !== null && kart.tutar !== undefined ? (
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.tutarVurgu}>
                    {tutarBicimle(kart.tutar, kart.para_birimi)}
                  </Text>
                  {kart.kalip === 'tahsilat_odeme' &&
                  !tamamlandi &&
                  kart.vade_tarihi
                    ? (() => {
                        const vade = vadeDurumuHesapla(kart.vade_tarihi);
                        if (!vade) return null;
                        return (
                          <View
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: 999,
                              backgroundColor: vade.geciktiMi
                                ? tema.hataYumusak
                                : vade.bugunMu
                                ? tema.uyariYumusak
                                : tema.ikincilYuzey,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '700',
                                color: vade.geciktiMi
                                  ? tema.hata
                                  : vade.bugunMu
                                  ? tema.uyari
                                  : tema.solukMetin,
                              }}
                            >
                              {vade.etiket} • {tarihKisaBicimle(kart.vade_tarihi)}
                            </Text>
                          </View>
                        );
                      })()
                    : null}
                </View>
              ) : null}
            </View>

            <Text style={styles.kisiSatiri} numberOfLines={1}>
              {yonOnEki}: {karsiTarafMetni} •{' '}
              {panelAdiBul(kart.panel_id, paneller)}
            </Text>

            <View style={styles.aksiyonSatir}>
              {!tamamlandi ? (
                karsiOnayKilidi ? (
                  <View style={styles.karsiOnayBekliyorKutu}>
                    <Ionicons
                      name="hourglass-outline"
                      size={14}
                      color={tema.uyari}
                    />
                    <Text style={styles.karsiOnayBekliyorYazi}>
                      Karşı tarafın onayı bekleniyor
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      teyitBekliyor && styles.teyitHapButon,
                      mesgul && { opacity: 0.6 },
                    ]}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      onKartIslemYap(kart);
                    }}
                    disabled={mesgul}
                  >
                    <Ionicons
                      name={
                        teyitBekliyor
                          ? 'shield-checkmark-outline'
                          : 'checkmark-circle-outline'
                      }
                      size={15}
                      color={
                        teyitBekliyor ? '#FFFFFF' : tema.monokromButonYazi
                      }
                    />
                    <Text
                      style={[
                        styles.monokromHapButonYazi,
                        teyitBekliyor && styles.teyitHapButonYazi,
                      ]}
                    >
                      {mesgul
                        ? 'Kaydediliyor...'
                        : kart.kalip === 'tahsilat_odeme'
                        ? teyitBekliyor
                          ? 'Ödemeyi Onayla'
                          : 'Ödemeyi Yaptım · Teyit İste'
                        : bilgi.kritikMi && !teyitBekliyor
                        ? 'Teyit Adımına Al'
                        : teyitBekliyor
                        ? 'Onayı Tamamla'
                        : 'Tamamla'}
                    </Text>
                  </TouchableOpacity>
                )
              ) : (
                <View style={styles.tamamSatir}>
                  <View style={styles.detayIpucu}>
                    <Text style={styles.detayIpucuYazi}>
                      {tarihSaatBicimle(kart.olusturulma_tarihi)} • Detay
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color={tema.solukMetin}
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.duzeltmeButon}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      onDuzeltmeKaydiAc(kart);
                    }}
                    disabled={mesgul}
                  >
                    <Text style={styles.duzeltmeYazi}>
                      {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </>
  );
}
