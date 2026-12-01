import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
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
  sessizSaatteMi,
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
  const [sessizBekletilenleriGoster, setSessizBekletilenleriGoster] =
    useState(false);

  const filtrelenmisKartlar = useMemo(() => {
    let liste = kartlar;
    if (seciliPanelFiltresi) {
      liste = liste.filter((k) => k.panel_id === seciliPanelFiltresi);
    }
    if (kartYonFiltresi === 'bekleyen') {
      liste = liste.filter((k) => k.durum !== 'tamamlandi');
    } else if (kartYonFiltresi === 'bana_gelenler') {
      liste = liste.filter((k) => k.hedef_kullanici_id === kullanici.id);
    } else if (kartYonFiltresi === 'gonderdiklerim') {
      liste = liste.filter(
        (k) =>
          k.gonderen_kullanici_id === kullanici.id &&
          k.hedef_kullanici_id !== kullanici.id
      );
    }

    return [...liste].sort((a, b) => {
      const aAcilAktif = Boolean(a.acil_mi) && a.durum !== 'tamamlandi' ? 1 : 0;
      const bAcilAktif = Boolean(b.acil_mi) && b.durum !== 'tamamlandi' ? 1 : 0;
      if (aAcilAktif !== bAcilAktif) return bAcilAktif - aAcilAktif;
      return 0;
    });
  }, [kartlar, seciliPanelFiltresi, kartYonFiltresi, kullanici.id]);

  const kisiselSessizAktifMi = sessizSaatteMi(
    kullanici.sessiz_saat_aktif,
    kullanici.sessiz_baslangic,
    kullanici.sessiz_bitis,
    kullanici.hafta_sonu_sessiz
  );

  const { bekletilenSayisi, gorunenKartlar } = useMemo(() => {
    const panelHaritasi = new Map(paneller.map((p) => [p.id, p]));
    let bekletilen = 0;
    const acikListe: KartKaydi[] = [];

    for (const kart of filtrelenmisKartlar) {
      const tamamlandi =
        kart.durum === 'tamamlandi' ||
        kart.durum === 'gecersiz_kilindi' ||
        kart.durum === 'arsivlendi';
      if (tamamlandi || kart.acil_mi) {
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
    filtrelenmisKartlar,
    paneller,
    kisiselSessizAktifMi,
    sessizBekletilenleriGoster,
  ]);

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
              Sessiz Saat Aktif · {bekletilenSayisi} standart kayıt bekletiliyor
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
              {sessizBekletilenleriGoster ? 'Gizle' : 'Yine de Göster'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {gorunenKartlar.length === 0 ? (
        <View style={styles.bosModKart}>
          <View style={styles.bosModIkonDaire}>
            <Ionicons
              name={
                bekletilenSayisi > 0 ? 'moon-outline' : 'checkmark-done-outline'
              }
              size={24}
              color={tema.vurgu}
            />
          </View>
          <Text style={styles.bosModBaslik}>
            {bekletilenSayisi > 0
              ? 'Sessiz Saat Koruması Devrede'
              : 'Gösterilecek Kart Yok'}
          </Text>
          <Text style={styles.bosModAciklama}>
            {bekletilenSayisi > 0
              ? `${bekletilenSayisi} standart kayıt sessiz saat bitene kadar bekletiliyor. İstersen yukarıdan "Yine de Göster" ile açabilirsin.`
              : 'Seçili filtrede aksiyon kartı bulunmuyor. Sağ alttaki Yeni düğmesinden yeni bir kart yayınlayabilirsin.'}
          </Text>
        </View>
      ) : null}

      {gorunenKartlar.map((kart) => {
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
                {kart.acil_mi ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: 'rgba(255, 56, 92, 0.14)',
                    }}
                  >
                    <Ionicons name="alert-circle" size={11} color="#FF385C" />
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '700',
                        color: '#FF385C',
                      }}
                    >
                      Acil
                    </Text>
                  </View>
                ) : null}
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
