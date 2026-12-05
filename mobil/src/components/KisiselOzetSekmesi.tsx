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
  onYeniKartAc?: () => void;
  onIzoleKartAc?: () => void;
  onCemberAc: () => void;
  onAktifKartlarAc: () => void;
  onTamamlananKartlarAc: () => void;
  onKisiselAlanlarAc: () => void;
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
  onYeniKartAc,
  onIzoleKartAc,
  onCemberAc,
  onAktifKartlarAc,
  onTamamlananKartlarAc,
  onKisiselAlanlarAc,
}: KisiselOzetSekmesiProps) {
  const {
    aktifKartlar,
    aktifIzoleKartlar,
    aktifIzoleSayisi,
    tamamlananSayisi,
    hesaplasmaOzeti,
  } = useMemo(() => {
    const aktif: KartKaydi[] = [];
    let tamamlanan = 0;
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
      }
    }
    return {
      aktifKartlar: aktif,
      aktifIzoleKartlar: izoleAktifListe,
      aktifIzoleSayisi: izoleAktifListe.length,
      tamamlananSayisi: tamamlanan,
      hesaplasmaOzeti: { adet: hesapAdet, toplamTutar: hesapToplam },
    };
  }, [kartlar, izoleKartlar]);

  return (
    <View style={{ gap: 12, paddingBottom: 20 }}>
      {/* 4'lü Tıklanabilir Kişisel Özet Izgarası */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onAktifKartlarAc}
          style={[
            styles.kart,
            { width: '48%', padding: 14, gap: 4, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.panelEtiket}>Aktif Kartlar</Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: tema.metin }}>
            {aktifKartlar.length + aktifIzoleSayisi}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onTamamlananKartlarAc}
          style={[
            styles.kart,
            { width: '48%', padding: 14, gap: 4, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.panelEtiket}>Tamamlanan</Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: tema.basari }}>
            {tamamlananSayisi}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onKisiselAlanlarAc}
          style={[
            styles.kart,
            { width: '48%', padding: 14, gap: 4, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.panelEtiket}>Kişisel Alanlar</Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: tema.metin }}>
            {paneller.length}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onCemberAc}
          style={[
            styles.kart,
            { width: '48%', padding: 14, gap: 4, marginBottom: 0 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={styles.panelEtiket}>Bağlantılarım</Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={tema.solukMetin}
            />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: tema.vurgu }}>
            {kabulEdilenBaglantiSayisi}
          </Text>
        </TouchableOpacity>
      </View>

      {/* İzole Çember & Kişisel Kartlar Özeti */}
      <View style={[styles.kart, { gap: 10 }]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="shield-outline" size={18} color={tema.vurgu} />
            <Text style={styles.kartBaslik}>Çember & İzole Paylaşım</Text>
          </View>
          {bekleyenDavetSayisi > 0 ? (
            <View
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: tema.vurgu,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}>
                {bekleyenDavetSayisi} davet
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.panelEtiket}>
          {izoleKartlar.length} izole kart • {kabulEdilenBaglantiSayisi} onaylı
          kişisel bağlantı
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={onYeniKartAc ?? onIzoleKartAc}
            style={[
              styles.monokromHapButon,
              { flex: 1, paddingVertical: 10, backgroundColor: tema.vurgu },
            ]}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
              Yeni Kart
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onCemberAc}
            style={[
              styles.ikincilButon,
              { flex: 1, paddingVertical: 10, alignItems: 'center' },
            ]}
          >
            <Text style={styles.ikincilButonYazi}>Çember & Gizlilik</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tek Satırlık Hesaplaşma Özeti (Yalnızca aktif Hesap/Paylaşım kartı varsa) */}
      {hesaplasmaOzeti.adet > 0 ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onAktifKartlarAc}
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
        </TouchableOpacity>
      ) : null}

      {/* Aktif Kişisel Hatırlatmalar ve Görevler */}
      <View style={[styles.kart, { gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="calendar-outline" size={18} color={tema.metin} />
          <Text style={styles.kartBaslik}>
            Aktif Kişisel Hatırlatmalar (
            {aktifKartlar.length + aktifIzoleKartlar.length})
          </Text>
        </View>

        {aktifKartlar.length === 0 && aktifIzoleKartlar.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Bekleyen kişisel kart veya hatırlatma bulunmuyor.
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
                    <Ionicons name="lock-closed" size={12} color="#FF385C" />
                    <Text
                      style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin, flex: 1 }}
                      numberOfLines={1}
                    >
                      {izole.title}
                    </Text>
                  </View>
                  <Text style={styles.panelEtiket} numberOfLines={1}>
                    İzole Paylaşım
                    {typeof izole.content?.tarih === 'string' &&
                    izole.content.tarih.trim()
                      ? ` • ${izoleTarihBicimle(izole.content.tarih)}`
                      : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.durumRozet,
                    { backgroundColor: 'rgba(255, 56, 92, 0.12)' },
                  ]}
                >
                  <Text style={[styles.durumRozetYazi, { color: '#FF385C' }]}>
                    İzole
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
    </View>
  );
}
