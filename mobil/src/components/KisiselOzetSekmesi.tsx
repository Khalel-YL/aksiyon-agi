import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  BIREYSEL_ARKETIP_ETIKETLERI,
  KART_DURUM_ETIKETLERI,
  KartKaydi,
  PanelGorunumu,
  PrivateCardWithMembers,
} from '../types';
import {
  izoleTarihBicimle,
  panelAdiBul,
  tarihKisaBicimle,
  tutarBicimle,
} from '../utils/helpers';
import { TepkiliKart } from './TepkiliKart';

interface KisiselOzetSekmesiProps {
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  izoleKartlar: PrivateCardWithMembers[];
  kabulEdilenBaglantiSayisi: number;
  bekleyenDavetSayisi: number;
  tema: Tema;
  styles: UygulamaStilleri;
  onKartDetayAc: (kart: KartKaydi) => void;
  onIzoleKartDetayAc?: (kart: PrivateCardWithMembers) => void;
  onCemberAc: () => void;
  onAktifKartlarAc: () => void;
  onTamamlananKartlarAc: () => void;
  onBanaOzelAc?: () => void;
  onHesaplasmalarAc?: () => void;
  onGecmisAc?: () => void;
}

export function KisiselOzetSekmesi({
  paneller,
  kartlar,
  izoleKartlar,
  kabulEdilenBaglantiSayisi,
  bekleyenDavetSayisi,
  tema,
  styles,
  onKartDetayAc,
  onIzoleKartDetayAc,
  onCemberAc,
  onAktifKartlarAc,
  onTamamlananKartlarAc,
  onBanaOzelAc,
  onHesaplasmalarAc,
  onGecmisAc,
}: KisiselOzetSekmesiProps) {
  const {
    aktifKartlar,
    aktifIzoleKartlar,
    aktifIzoleSayisi,
    tamamlananSayisi,
    banaOzelSayisi,
    hesaplasmaOzeti,
  } = useMemo(() => {
    const aktif: KartKaydi[] = [];
    let tamamlanan = 0;
    let banaOzel = 0;
    let hesapAdet = 0;
    let hesapToplam = 0;
    for (const k of kartlar) {
      if (
        k.durum === 'tamamlandi' ||
        k.durum === 'gecersiz_kilindi' ||
        k.durum === 'arsivlendi'
      ) {
        tamamlanan += 1;
      } else {
        aktif.push(k);
        if (
          k.hedef_kullanici_id &&
          k.gonderen_kullanici_id === k.hedef_kullanici_id
        ) {
          banaOzel += 1;
        }
        if (k.arketip === 'transfer_deger' || k.kalip === 'tahsilat_odeme') {
          hesapAdet += 1;
          if (typeof k.tutar === 'number' && Number.isFinite(k.tutar)) {
            hesapToplam += k.tutar;
          }
        }
      }
    }
    const izoleAktifListe: PrivateCardWithMembers[] = [];
    for (const izole of izoleKartlar) {
      if (izole.status === 'completed') {
        tamamlanan += 1;
      } else {
        izoleAktifListe.push(izole);
        if (izole.members.length === 0) {
          banaOzel += 1;
        }
      }
    }
    return {
      aktifKartlar: aktif,
      aktifIzoleKartlar: izoleAktifListe,
      aktifIzoleSayisi: izoleAktifListe.length,
      tamamlananSayisi: tamamlanan,
      banaOzelSayisi: banaOzel,
      hesaplasmaOzeti: { adet: hesapAdet, toplamTutar: hesapToplam },
    };
  }, [kartlar, izoleKartlar]);

  return (
    <View style={{ gap: 12, paddingBottom: 20 }}>
      {/* 4'lü Tıklanabilir Kişisel Özet Izgarası (Mikro-Renkli İkon Kapsüllü) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <TepkiliKart
          kapsayiciStyle={{ width: '48.2%' }}
          onPress={onBanaOzelAc ?? onAktifKartlarAc}
          style={[
            styles.kart,
            { padding: 14, gap: 8, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.arketipRenkleri.zaman_kaynak.zemin,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="layers-outline"
                size={16}
                color={tema.arketipRenkleri.zaman_kaynak.ana}
              />
            </View>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                letterSpacing: -0.5,
                fontVariant: ['tabular-nums'],
                color: tema.metin,
              }}
            >
              {aktifKartlar.length + aktifIzoleSayisi}
            </Text>
            <Text style={[styles.panelEtiket, { fontWeight: '600' }]}>
              Aktif Kartlar
            </Text>
          </View>
        </TepkiliKart>

        <TepkiliKart
          kapsayiciStyle={{ width: '48.2%' }}
          onPress={onTamamlananKartlarAc}
          style={[
            styles.kart,
            { padding: 14, gap: 8, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.arketipRenkleri.surec_gorev.zemin,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="checkmark-done-outline"
                size={16}
                color={tema.arketipRenkleri.surec_gorev.ana}
              />
            </View>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                letterSpacing: -0.5,
                fontVariant: ['tabular-nums'],
                color: tema.basari,
              }}
            >
              {tamamlananSayisi}
            </Text>
            <Text style={[styles.panelEtiket, { fontWeight: '600' }]}>
              Tamamlanan
            </Text>
          </View>
        </TepkiliKart>

        <TepkiliKart
          kapsayiciStyle={{ width: '48.2%' }}
          onPress={onBanaOzelAc ?? onAktifKartlarAc}
          style={[
            styles.kart,
            { padding: 14, gap: 8, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.arketipRenkleri.varlik_dongu.zemin,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="lock-closed-outline"
                size={16}
                color={tema.arketipRenkleri.varlik_dongu.ana}
              />
            </View>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                letterSpacing: -0.5,
                fontVariant: ['tabular-nums'],
                color: tema.metin,
              }}
            >
              {banaOzelSayisi}
            </Text>
            <Text style={[styles.panelEtiket, { fontWeight: '600' }]}>
              Bana Özel
            </Text>
          </View>
        </TepkiliKart>

        <TepkiliKart
          kapsayiciStyle={{ width: '48.2%' }}
          onPress={onCemberAc}
          style={[
            styles.kart,
            { padding: 14, gap: 8, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: tema.arketipRenkleri.transfer_deger.zemin,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="people-outline"
                size={16}
                color={tema.arketipRenkleri.transfer_deger.ana}
              />
            </View>
            {bekleyenDavetSayisi > 0 ? (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: tema.vurgu,
                }}
              >
                <Text
                  style={{ fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' }}
                >
                  +{bekleyenDavetSayisi} davet
                </Text>
              </View>
            ) : (
              <Ionicons
                name="chevron-forward"
                size={14}
                color={tema.solukMetin}
              />
            )}
          </View>
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                letterSpacing: -0.5,
                fontVariant: ['tabular-nums'],
                color: tema.vurgu,
              }}
            >
              {kabulEdilenBaglantiSayisi}
            </Text>
            <Text style={[styles.panelEtiket, { fontWeight: '600' }]}>
              Bağlantılarım
            </Text>
          </View>
        </TepkiliKart>
      </View>

      {/* Tek Satırlık Hesaplaşma Özeti (Yalnızca aktif Hesap/Paylaşım kartı varsa) */}
      {hesaplasmaOzeti.adet > 0 ? (
        <TepkiliKart
          onPress={onHesaplasmalarAc ?? onAktifKartlarAc}
          style={[
            styles.kart,
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 12,
              paddingHorizontal: 14,
              marginBottom: 0,
              gap: 10,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="wallet-outline" size={17} color={tema.vurgu} />
            <Text
              style={{ fontSize: 13, fontWeight: '700', color: tema.metin, flex: 1 }}
              numberOfLines={1}
            >
              Açık Hesaplaşmalar · {hesaplasmaOzeti.adet} kart
              {hesaplasmaOzeti.toplamTutar > 0
                ? ` · ${tutarBicimle(hesaplasmaOzeti.toplamTutar, 'TRY')}`
                : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={15} color={tema.solukMetin} />
        </TepkiliKart>
      ) : null}

      {/* Aktif Kişisel Hatırlatmalar ve Görevler */}
      <View style={[styles.kart, { gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="calendar-outline" size={18} color={tema.metin} />
          <Text style={styles.kartBaslik}>
            Aktif Bireysel Hatırlatmalar (
            {aktifKartlar.length + aktifIzoleKartlar.length})
          </Text>
        </View>

        {aktifKartlar.length === 0 && aktifIzoleKartlar.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Bekleyen bireysel kart veya hatırlatma bulunmuyor.
          </Text>
        ) : (
          <>
            {aktifIzoleKartlar.slice(0, 3).map((izole) => (
              <TouchableOpacity
                key={`izole-${izole.id}`}
                activeOpacity={0.85}
                onPress={() => onIzoleKartDetayAc?.(izole)}
                style={{
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: tema.sinir,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="lock-closed" size={12} color={tema.vurgu} />
                    <Text
                      style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin, flex: 1 }}
                      numberOfLines={1}
                    >
                      {izole.title}
                    </Text>
                  </View>
                  <Text style={styles.panelEtiket} numberOfLines={1}>
                    Özel Paylaşım
                    {typeof izole.content?.tarih === 'string' &&
                    izole.content.tarih.trim()
                      ? ` • ${izoleTarihBicimle(izole.content.tarih)}`
                      : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.durumRozet,
                    { backgroundColor: tema.vurguYumusak },
                  ]}
                >
                  <Text style={[styles.durumRozetYazi, { color: tema.vurgu }]}>
                    Özel
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
            {aktifKartlar.slice(0, 5).map((kart) => (
            <TouchableOpacity
              key={kart.id}
              activeOpacity={0.85}
              onPress={() => onKartDetayAc(kart)}
              style={{
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin }}
                  numberOfLines={1}
                >
                  {kart.baslik}
                </Text>
                <Text style={styles.panelEtiket} numberOfLines={1}>
                  {panelAdiBul(kart.panel_id, paneller)}
                  {kart.arketip
                    ? ` • ${BIREYSEL_ARKETIP_ETIKETLERI[kart.arketip] ?? kart.arketip}`
                    : ''}
                  {kart.vade_tarihi
                    ? ` • ${tarihKisaBicimle(kart.vade_tarihi)}`
                    : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.durumRozet,
                  { backgroundColor: tema.ikincilYuzey },
                ]}
              >
                <Text style={[styles.durumRozetYazi, { color: tema.solukMetin }]}>
                  {kart.durum === 'teyit_bekliyor'
                    ? 'Yanıt Bekliyor'
                    : KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          </>
        )}
      </View>

      {/* İşlem Geçmişi Erişimi */}
      {onGecmisAc ? (
        <TepkiliKart
          onPress={onGecmisAc}
          style={[
            styles.kart,
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 14,
              paddingHorizontal: 16,
              marginBottom: 0,
              gap: 12,
            },
          ]}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              backgroundColor: tema.ikincilYuzey,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="time-outline" size={18} color={tema.vurgu} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}>
              İşlem Geçmişi
            </Text>
            <Text style={styles.panelEtiket} numberOfLines={1}>
              Tüm hareketler, onaylar ve düzeltme kayıtları
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
        </TepkiliKart>
      ) : null}
    </View>
  );
}
