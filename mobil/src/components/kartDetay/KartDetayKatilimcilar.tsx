import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import {
  KATILIM_KARAR_ETIKETLERI,
  KartAksiyonTipi,
  KartKatilimNotu,
  KartKatilimcisi,
  KartKaydi,
  KullaniciKaydi,
  PanelUnvanBilgisi,
} from '../../types';
import { kisiAdiBul, tarihSaatBicimle } from '../../utils/helpers';
import { UnvanRozeti } from '../panelUyeleri/UnvanRozeti';

interface KartDetayKatilimcilarProps {
  kart: KartKaydi;
  kullanici: KullaniciKaydi;
  katilimcilar: KartKatilimcisi[];
  ekstraNotluKullanicilar: Array<{
    kullaniciId: string;
    notMetni: string;
    guncellenmeTarihi: string;
  }>;
  yanitNotuHaritasi: Record<string, KartKatilimNotu>;
  kullaniciAdlari: Record<string, string>;
  panelUnvanHaritasi?: Record<string, PanelUnvanBilgisi>;
  bireyselKartMi: boolean;
  yoneticiMi: boolean;
  denetciMi: boolean;
  tamamlandi: boolean;
  aksiyonYukleniyor: boolean;
  onAksiyonCalistir: (
    aksiyon: KartAksiyonTipi,
    hedefKatilimciId?: string,
    not?: string
  ) => Promise<void>;
  tema: Tema;
  styles: UygulamaStilleri;
}

function katilimciDurumMetni(
  kat: KartKatilimcisi,
  kart: KartKaydi,
  bireyselKartMi: boolean
): { etiket: string; renkTip: 'basari' | 'uyari' | 'hata' | 'notr' } {
  const d = kat.durum;
  if (kart.duyuru_modu) {
    if (d === 'tamamlandi' || kat.karar === 'onaylandi') {
      const zaman = kat.karar_tarihi ?? kat.son_teslim_tarihi;
      return {
        etiket: zaman ? `Gördü · ${tarihSaatBicimle(zaman)}` : 'Gördü',
        renkTip: 'basari',
      };
    }
    return { etiket: 'Henüz görmedi', renkTip: 'notr' };
  }
  if (d === 'tamamlandi' || kat.karar === 'onaylandi' || kat.karar === 'secildi') {
    if (bireyselKartMi && kat.karar === 'onaylandi') {
      const etiket =
        kart.kalip === 'karar_katilim' || kart.ozel_alanlar?.alt_tur === 'karar'
          ? 'Katılıyor'
          : 'Geliyor';
      return { etiket, renkTip: 'basari' };
    }
    return { etiket: 'Onaylandı', renkTip: 'basari' };
  }
  if (d === 'teyit_bekliyor') {
    return { etiket: 'Onay Bekliyor', renkTip: 'uyari' };
  }
  if (d === 'revize_bekliyor' || kat.karar === 'reddedildi') {
    return {
      etiket: bireyselKartMi && kat.karar === 'reddedildi' ? 'Katılamıyor' : 'Revize Bekliyor',
      renkTip: 'hata',
    };
  }
  return {
    etiket: KATILIM_KARAR_ETIKETLERI[kat.karar] ?? 'Bekliyor',
    renkTip: 'notr',
  };
}

export function KartDetayKatilimcilar({
  kart,
  kullanici,
  katilimcilar,
  ekstraNotluKullanicilar,
  yanitNotuHaritasi,
  kullaniciAdlari,
  panelUnvanHaritasi = {},
  bireyselKartMi,
  yoneticiMi,
  denetciMi,
  tamamlandi,
  aksiyonYukleniyor,
  onAksiyonCalistir,
  tema,
  styles,
}: KartDetayKatilimcilarProps) {
  const [revizeHedefKatId, setRevizeHedefKatId] = useState<string | null>(null);
  const [revizeNotu, setRevizeNotu] = useState('');

  if (katilimcilar.length === 0 && ekstraNotluKullanicilar.length === 0) {
    return null;
  }

  const onaylananSayisi = katilimcilar.filter(
    (k) => k.durum === 'tamamlandi' || k.karar === 'onaylandi' || k.karar === 'secildi'
  ).length;
  const gonderenVeyaYonetici =
    !denetciMi && (yoneticiMi || kart.gonderen_kullanici_id === kullanici.id);

  return (
    <View
      style={{
        backgroundColor: tema.ikincilYuzey,
        borderWidth: 1,
        borderColor: tema.sinir,
        borderRadius: 16,
        padding: 12,
        marginBottom: 12,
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
        <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
          {kart.duyuru_modu
            ? `Görenler (${onaylananSayisi}/${katilimcilar.length})`
            : `Katılımcı Durumları (${katilimcilar.length + ekstraNotluKullanicilar.length})`}
        </Text>
        {katilimcilar.length > 1 ? (
          <View
            style={[
              styles.durumRozet,
              {
                backgroundColor:
                  onaylananSayisi === katilimcilar.length
                    ? tema.basariYumusak
                    : tema.vurguYumusak,
              },
            ]}
          >
            <Text
              style={[
                styles.durumRozetYazi,
                {
                  color:
                    onaylananSayisi === katilimcilar.length
                      ? tema.basari
                      : tema.vurgu,
                },
              ]}
            >
              {onaylananSayisi}/{katilimcilar.length} Tamamlandı
            </Text>
          </View>
        ) : null}
      </View>

      {katilimcilar.map((kat) => {
        const ad = kat.kullanici_id
          ? kisiAdiBul(kat.kullanici_id, kullaniciAdlari, kullanici)
          : 'Dış Bağlantı';
        const katNot = kat.kullanici_id
          ? yanitNotuHaritasi[kat.kullanici_id]
          : undefined;
        const secilebilirTalip =
          gonderenVeyaYonetici &&
          !tamamlandi &&
          kart.kapanis === 'havuz_secim' &&
          kat.karar === 'uygunum';
        const yoneticiOnaylayabilir =
          gonderenVeyaYonetici &&
          !tamamlandi &&
          kat.durum === 'teyit_bekliyor';

        const durumInfo = katilimciDurumMetni(kat, kart, bireyselKartMi);
        const rozetRenk =
          durumInfo.renkTip === 'basari'
            ? tema.basari
            : durumInfo.renkTip === 'uyari'
            ? tema.uyari
            : durumInfo.renkTip === 'hata'
            ? tema.hata
            : tema.ikincilMetin;
        const rozetZemin =
          durumInfo.renkTip === 'basari'
            ? tema.basariYumusak
            : durumInfo.renkTip === 'uyari'
            ? tema.uyariYumusak
            : durumInfo.renkTip === 'hata'
            ? tema.hataYumusak
            : tema.kart;

        return (
          <View
            key={kat.id}
            style={{
              gap: 8,
              paddingTop: 8,
              borderTopWidth: 1,
              borderTopColor: tema.sinir,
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
              <View style={{ flex: 1, gap: 2 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin }}>
                    {ad}
                  </Text>
                  {!bireyselKartMi && kat.kullanici_id ? (
                    <UnvanRozeti
                      kompakt
                      bilgi={
                        panelUnvanHaritasi[`${kart.panel_id}:${kat.kullanici_id}`]
                      }
                    />
                  ) : null}
                </View>
                {kat.revize_notu ? (
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: tema.hata,
                      fontWeight: '600',
                    }}
                  >
                    Revize: {kat.revize_notu}
                  </Text>
                ) : null}
                {katNot?.notMetni ? (
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: tema.metin,
                      marginTop: 2,
                    }}
                  >
                    “{katNot.notMetni}”
                    {katNot.guncellenmeTarihi
                      ? ` · ${tarihSaatBicimle(katNot.guncellenmeTarihi)}`
                      : ''}
                  </Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.durumRozet,
                  { backgroundColor: rozetZemin },
                ]}
              >
                <Text style={[styles.durumRozetYazi, { color: rozetRenk }]}>
                  {durumInfo.etiket}
                </Text>
              </View>
            </View>

            {secilebilirTalip ? (
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 7 },
                ]}
                onPress={() => void onAksiyonCalistir('sec', kat.id)}
                disabled={aksiyonYukleniyor}
              >
                <Text style={[styles.monokromHapButonYazi, { fontSize: 11.5 }]}>
                  Seç ve Onayla
                </Text>
              </TouchableOpacity>
            ) : null}

            {yoneticiOnaylayabilir ? (
              revizeHedefKatId === kat.id ? (
                <View style={{ gap: 6 }}>
                  <TextInput
                    style={[styles.girdi, { marginBottom: 0, paddingVertical: 8 }]}
                    value={revizeNotu}
                    onChangeText={setRevizeNotu}
                    placeholder="Revize notu (ör: Kablo kanalı açık kalmış...)"
                    placeholderTextColor={tema.placeholder}
                    maxLength={220}
                  />
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={[
                        styles.ikincilButon,
                        { flex: 1, paddingVertical: 8 },
                      ]}
                      onPress={() => {
                        setRevizeHedefKatId(null);
                        setRevizeNotu('');
                      }}
                    >
                      <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={!revizeNotu.trim() || aksiyonYukleniyor}
                      style={[
                        styles.monokromHapButon,
                        {
                          flex: 1,
                          paddingVertical: 8,
                          backgroundColor: tema.hata,
                          opacity: !revizeNotu.trim() || aksiyonYukleniyor ? 0.55 : 1,
                        },
                      ]}
                      onPress={() => {
                        const temiz = revizeNotu.trim();
                        if (!temiz) return;
                        setRevizeHedefKatId(null);
                        setRevizeNotu('');
                        void onAksiyonCalistir('revize_iste', kat.id, temiz);
                      }}
                    >
                      <Text
                        style={[styles.monokromHapButonYazi, { color: '#FFFFFF', fontSize: 12 }]}
                      >
                        Revize Gönder
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    disabled={aksiyonYukleniyor}
                    onPress={() => void onAksiyonCalistir('kisi_onayla', kat.id)}
                    style={[
                      styles.monokromHapButon,
                      { flex: 1, paddingVertical: 8 },
                      aksiyonYukleniyor && { opacity: 0.6 },
                    ]}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={15}
                      color={tema.monokromButonYazi}
                    />
                    <Text style={[styles.monokromHapButonYazi, { fontSize: 12 }]}>
                      Onayla
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={aksiyonYukleniyor}
                    onPress={() => {
                      setRevizeHedefKatId(kat.id);
                      setRevizeNotu('');
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: tema.hata,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 5,
                    }}
                  >
                    <Ionicons name="refresh-outline" size={14} color={tema.hata} />
                    <Text
                      style={{ fontSize: 12, fontWeight: '700', color: tema.hata }}
                    >
                      Revize İste
                    </Text>
                  </TouchableOpacity>
                </View>
              )
            ) : null}
          </View>
        );
      })}

      {ekstraNotluKullanicilar.map((notKaydi) => (
        <View
          key={`not-${notKaydi.kullaniciId}`}
          style={{
            paddingTop: 6,
            borderTopWidth: 1,
            borderTopColor: tema.sinir,
            gap: 2,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin }}>
            {kisiAdiBul(notKaydi.kullaniciId, kullaniciAdlari, kullanici)}
          </Text>
          <Text style={{ fontSize: 11.5, color: tema.metin }}>
            “{notKaydi.notMetni}”
            {notKaydi.guncellenmeTarihi
              ? ` · ${tarihSaatBicimle(notKaydi.guncellenmeTarihi)}`
              : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}
