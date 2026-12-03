import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  approveAndLockRecord,
  createCoreContext,
  createDraftRecord,
  createRevisionRecord,
  fetchContextAuditLogs,
  fetchContextRecords,
  fetchKvkkConsent,
  fetchTunnelConsolidation,
  fetchUserContexts,
  recordKvkkConsent,
  updateCollectionStatus,
} from '../services/coreModuleService';
import { Tema } from '../theme';
import {
  GorunumModu,
  KullaniciKaydi,
} from '../types';
import {
  AuditLogEntry,
  CollectionStatus,
  ContextScaleTier,
  ContextType,
  CoreContext,
  CoreRecord,
  KvkkConsent,
  TunnelConsolidationRow,
  VoiceDraftItem,
} from '../types/coreTypes';
import {
  computeCoreSummary,
  shouldShowHierarchy,
} from '../utils/coreStateMachine';

interface CoreModuleScreenProps {
  kullanici: KullaniciKaydi;
  gorunumModu: GorunumModu;
  tema: Tema;
}

function formatMoney(val: number): string {
  return `${val.toLocaleString('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ₺`;
}

export function CoreModuleScreen({
  kullanici,
  gorunumModu,
  tema,
}: CoreModuleScreenProps) {
  const [yukleniyor, setYukleniyor] = useState(true);
  const [islemde, setIslemde] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');
  const [bilgiMesaji, setBilgiMesaji] = useState('');

  const [kvkkOnay, setKvkkOnay] = useState<KvkkConsent | null>(null);
  const [contexts, setContexts] = useState<CoreContext[]>([]);
  const [seciliContextId, setSeciliContextId] = useState<string | null>(null);
  const [records, setRecords] = useState<CoreRecord[]>([]);
  const [tunnelRows, setTunnelRows] = useState<TunnelConsolidationRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Sesli taslak tek ekran durumu
  const [sesliMetin, setSesliMetin] = useState('');
  const [sesliKalemTutar, setSesliKalemTutar] = useState('');
  const [sesliMaliyet, setSesliMaliyet] = useState('');
  const [esikTutari, setEsikTutari] = useState('5000');

  // Revizyon satır içi formu
  const [revizyonHedefId, setRevizyonHedefId] = useState<string | null>(null);
  const [revizyonBaslik, setRevizyonBaslik] = useState('');
  const [revizyonTutar, setRevizyonTutar] = useState('');

  const seciliContext = useMemo(
    () => contexts.find((c) => c.id === seciliContextId) ?? null,
    [contexts, seciliContextId]
  );

  const ozet = useMemo(() => computeCoreSummary(records), [records]);
  const hiyerarsiGorunur = shouldShowHierarchy(seciliContext);

  const verileriYukle = useCallback(async () => {
    setYukleniyor(true);
    setHataMesaji('');
    try {
      const [onay, baglamlar] = await Promise.all([
        fetchKvkkConsent(kullanici.id),
        fetchUserContexts(kullanici.id),
      ]);
      setKvkkOnay(onay);
      setContexts(baglamlar);

      const aktifId =
        seciliContextId && baglamlar.some((b) => b.id === seciliContextId)
          ? seciliContextId
          : baglamlar[0]?.id ?? null;

      setSeciliContextId(aktifId);

      if (aktifId) {
        const aktifBaglam = baglamlar.find((b) => b.id === aktifId);
        const [kayitlar, loglar] = await Promise.all([
          fetchContextRecords(aktifId),
          fetchContextAuditLogs(aktifId),
        ]);
        setRecords(kayitlar);
        setAuditLogs(loglar);

        if (aktifBaglam && shouldShowHierarchy(aktifBaglam) && !aktifBaglam.parent_context_id) {
          try {
            const tunel = await fetchTunnelConsolidation(aktifId);
            setTunnelRows(tunel);
          } catch (err) {
            console.warn('[CoreModuleScreen] Veri tüneli okunamadı:', err);
            setTunnelRows([]);
          }
        } else {
          setTunnelRows([]);
        }
      } else {
        setRecords([]);
        setAuditLogs([]);
        setTunnelRows([]);
      }
    } catch (err) {
      const mesaj = err instanceof Error ? err.message : 'Veriler yüklenemedi.';
      setHataMesaji(mesaj);
    } finally {
      setYukleniyor(false);
    }
  }, [kullanici.id, seciliContextId]);

  useEffect(() => {
    verileriYukle();
  }, [verileriYukle]);

  const tekAdimKvkkOnayla = async () => {
    setIslemde(true);
    setHataMesaji('');
    try {
      const onay = await recordKvkkConsent('first_contact', seciliContextId);
      setKvkkOnay(onay);
      setBilgiMesaji('KVKK onayı tek adımda kaydedildi.');
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'KVKK onayı başarısız.');
    } finally {
      setIslemde(false);
    }
  };

  const hizliBaglamOlustur = async (
    ad: string,
    tip: ContextType,
    olcek: ContextScaleTier
  ) => {
    setIslemde(true);
    setHataMesaji('');
    try {
      const yeni = await createCoreContext({
        ownerUserId: kullanici.id,
        name: ad,
        contextType: tip,
        scaleTier: olcek,
      });
      setSeciliContextId(yeni.id);
      setBilgiMesaji(`"${yeni.name}" bağlamı oluşturuldu.`);
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Bağlam oluşturulamadı.');
    } finally {
      setIslemde(false);
    }
  };

  const sesliTaslakOlustur = async () => {
    if (!seciliContext) {
      setHataMesaji('Önce bir bağlam seçin veya oluşturun.');
      return;
    }
    const tutar = Number(sesliKalemTutar.replace(',', '.')) || 0;
    const maliyet = Number(sesliMaliyet.replace(',', '.')) || 0;
    const esik = Number(esikTutari.replace(',', '.')) || 0;

    if (!sesliMetin.trim() || tutar <= 0) {
      setHataMesaji('Sesli taslak açıklaması ve geçerli bir tutar girin.');
      return;
    }

    const kalemler: VoiceDraftItem[] = [
      {
        label: sesliMetin.trim(),
        quantity: 1,
        unit_price: tutar,
        total: tutar,
      },
    ];

    setIslemde(true);
    setHataMesaji('');
    try {
      await createDraftRecord({
        contextId: seciliContext.id,
        createdBy: kullanici.id,
        recordKind: 'collection',
        title: sesliMetin.trim(),
        estimatedCost: maliyet,
        voiceTranscript: sesliMetin.trim(),
        voiceItems: kalemler,
        voiceThresholdAmount: esik,
      });
      setSesliMetin('');
      setSesliKalemTutar('');
      setSesliMaliyet('');
      setBilgiMesaji('Sesli giriş taslak olarak kaydedildi. Onayladığınızda kilitlenir.');
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Taslak oluşturulamadı.');
    } finally {
      setIslemde(false);
    }
  };

  const kaydiOnaylaVeKilitle = async (record: CoreRecord) => {
    setIslemde(true);
    setHataMesaji('');
    try {
      await approveAndLockRecord(record, Boolean(kvkkOnay));
      setBilgiMesaji('Kayıt kilitlendi ve denetim izine (audit_logs) işlendi.');
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Kilitleme başarısız.');
    } finally {
      setIslemde(false);
    }
  };

  const tahsilatDegistir = async (
    record: CoreRecord,
    yeniDurum: CollectionStatus
  ) => {
    const yeniTutar =
      yeniDurum === 'paid'
        ? record.amount
        : yeniDurum === 'partial'
        ? Math.round((record.amount / 2) * 100) / 100
        : 0;

    setIslemde(true);
    setHataMesaji('');
    try {
      await updateCollectionStatus({
        record,
        nextStatus: yeniDurum,
        collectedAmount: yeniTutar,
      });
      setBilgiMesaji('Tahsilat durumu iş kilidinden bağımsız güncellendi.');
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Tahsilat güncellenemedi.');
    } finally {
      setIslemde(false);
    }
  };

  const revizyonKaydet = async (parentRecord: CoreRecord) => {
    const tutar = Number(revizyonTutar.replace(',', '.')) || 0;
    setIslemde(true);
    setHataMesaji('');
    try {
      await createRevisionRecord({
        parentRecord,
        title: revizyonBaslik.trim() || `${parentRecord.title} (Revizyon)`,
        amount: tutar,
      });
      setRevizyonHedefId(null);
      setRevizyonBaslik('');
      setRevizyonTutar('');
      setBilgiMesaji('Kilitli kayıt korunarak yeni revizyon kaydı açıldı.');
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Revizyon açılamadı.');
    } finally {
      setIslemde(false);
    }
  };

  const s = useMemo(() => createCoreStyles(tema), [tema]);

  if (yukleniyor) {
    return (
      <View style={s.merkez}>
        <ActivityIndicator color={tema.vurgu} />
      </View>
    );
  }

  return (
    <View style={s.kapsayici}>
      {/* Tek Adımlı KVKK Onayı */}
      {!kvkkOnay ? (
        <View style={s.uyariKart}>
          <Text style={s.uyariBaslik}>Tek Adımlı KVKK Onayı</Text>
          <Text style={s.solukMetin}>
            İlk işlem veya tahsilat kilitleme öncesinde tek dokunuşla onay verin.
          </Text>
          <TouchableOpacity
            style={s.anaButon}
            disabled={islemde}
            onPress={tekAdimKvkkOnayla}
          >
            <Text style={s.anaButonYazi}>KVKK Metnini Onayla</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {hataMesaji ? <Text style={s.hataYazi}>{hataMesaji}</Text> : null}
      {bilgiMesaji ? <Text style={s.bilgiYazi}>{bilgiMesaji}</Text> : null}

      {/* Bağlam Seçimi / Oluşturma */}
      {contexts.length === 0 ? (
        <View style={s.kart}>
          <Text style={s.kartBaslik}>Bağlam Başlat ({gorunumModu === 'bireysel' ? 'Bireysel' : 'İşletme / Site'})</Text>
          <View style={s.satirButonlar}>
            <TouchableOpacity
              style={s.ikincilButon}
              disabled={islemde}
              onPress={() =>
                hizliBaglamOlustur(
                  gorunumModu === 'bireysel' ? 'Kişisel Alanım' : 'Küçük İşletmem',
                  gorunumModu === 'bireysel' ? 'individual' : 'business',
                  'micro'
                )
              }
            >
              <Text style={s.ikincilButonYazi}>+ Sade (Micro)</Text>
            </TouchableOpacity>
            {gorunumModu !== 'bireysel' ? (
              <TouchableOpacity
                style={s.ikincilButon}
                disabled={islemde}
                onPress={() =>
                  hizliBaglamOlustur('Site / Çoklu Yönetim', 'site', 'enterprise')
                }
              >
                <Text style={s.ikincilButonYazi}>+ Site / Üst Çatı</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={s.baglamSerit}>
          {contexts.map((c) => {
            const aktif = c.id === seciliContextId;
            return (
              <TouchableOpacity
                key={c.id}
                style={[s.cip, aktif && { backgroundColor: tema.vurgu }]}
                onPress={() => setSeciliContextId(c.id)}
              >
                <Text
                  style={[
                    s.cipYazi,
                    aktif && { color: tema.cekirdekIkonRenk },
                  ]}
                >
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Sade 4 Rakamlı Ana Sayfa Özeti */}
      <View style={s.ozetIzgara}>
        <View style={s.ozetKutu}>
          <Text style={s.ozetEtiket}>Kilitli Tutar</Text>
          <Text style={s.ozetDeger}>{formatMoney(ozet.lockedTotal)}</Text>
        </View>
        <View style={s.ozetKutu}>
          <Text style={s.ozetEtiket}>Bekleyen Tahsilat</Text>
          <Text style={s.ozetDeger}>{formatMoney(ozet.pendingCollectionTotal)}</Text>
        </View>
        <View style={s.ozetKutu}>
          <Text style={s.ozetEtiket}>Tahsil Edilen</Text>
          <Text style={s.ozetDeger}>{formatMoney(ozet.collectedTotal)}</Text>
        </View>
        <View style={s.ozetKutu}>
          <Text style={s.ozetEtiket}>Tahmini Kâr Farkı</Text>
          <Text style={s.ozetDeger}>{formatMoney(ozet.estimatedProfitTotal)}</Text>
        </View>
      </View>

      {/* Hiyerarşi: micro'da gizli, büyük/site yapısında salt-okunur Veri Tüneli */}
      {hiyerarsiGorunur && tunnelRows.length > 0 ? (
        <View style={s.kart}>
          <Text style={s.kartBaslik}>Veri Tüneli (Salt Okunur Konsolidasyon)</Text>
          {tunnelRows.map((row) => (
            <View key={row.child_context_id} style={s.tunelSatir}>
              <Text style={s.metinBold}>{row.child_name}</Text>
              <Text style={s.solukMetin}>
                Kilitli: {formatMoney(Number(row.locked_total))} • Bekleyen:{' '}
                {formatMoney(Number(row.pending_collection_total))}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Sesli Taslak Tek Ekran Girişi */}
      {seciliContext ? (
        <View style={s.kart}>
          <View style={s.baslikSatir}>
            <Ionicons name="mic-outline" size={18} color={tema.vurgu} />
            <Text style={s.kartBaslik}>Sesli Taslak (Ön Onaylı)</Text>
          </View>
          <TextInput
            style={s.girdi}
            placeholder="Örn: Daire 4 aidat ve bakım bedeli"
            placeholderTextColor={tema.solukMetin}
            value={sesliMetin}
            onChangeText={setSesliMetin}
          />
          <View style={s.satirButonlar}>
            <TextInput
              style={[s.girdi, { flex: 1 }]}
              placeholder="Tutar (₺)"
              placeholderTextColor={tema.solukMetin}
              keyboardType="numeric"
              value={sesliKalemTutar}
              onChangeText={setSesliKalemTutar}
            />
            <TextInput
              style={[s.girdi, { flex: 1 }]}
              placeholder="Tahmini Maliyet"
              placeholderTextColor={tema.solukMetin}
              keyboardType="numeric"
              value={sesliMaliyet}
              onChangeText={setSesliMaliyet}
            />
            <TextInput
              style={[s.girdi, { flex: 1 }]}
              placeholder="Eşik (₺)"
              placeholderTextColor={tema.solukMetin}
              keyboardType="numeric"
              value={esikTutari}
              onChangeText={setEsikTutari}
            />
          </View>
          <TouchableOpacity
            style={s.anaButon}
            disabled={islemde}
            onPress={sesliTaslakOlustur}
          >
            <Text style={s.anaButonYazi}>Taslak Olarak Kaydet</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Kayıtlar (Kilit / Revizyon / Tahsilat Ayrımı) */}
      {records.map((rec) => {
        const kilitli = rec.lock_status === 'locked';
        return (
          <View key={rec.id} style={s.kart}>
            <View style={s.baslikSatir}>
              <Ionicons
                name={kilitli ? 'lock-closed' : 'document-text-outline'}
                size={16}
                color={kilitli ? tema.vurgu : tema.solukMetin}
              />
              <Text style={s.metinBold}>{rec.title}</Text>
            </View>
            <Text style={s.solukMetin}>
              Tutar: {formatMoney(Number(rec.amount))} • Durum: {rec.lock_status}
              {rec.voice_threshold_exceeded ? ' • Eşik Aşıldı' : ''}
            </Text>
            {rec.parent_record_id ? (
              <Text style={s.solukMetin}>Revizyon Kaydı (Üst kayıt kilitli)</Text>
            ) : null}

            {!kilitli ? (
              <TouchableOpacity
                style={s.anaButon}
                disabled={islemde}
                onPress={() => kaydiOnaylaVeKilitle(rec)}
              >
                <Text style={s.anaButonYazi}>Onayla ve Kilitle</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={s.solukMetin}>
                  Tahsilat: {rec.collection_status} ({formatMoney(Number(rec.collected_amount))})
                </Text>
                <View style={s.satirButonlar}>
                  <TouchableOpacity
                    style={s.ikincilButon}
                    disabled={islemde}
                    onPress={() => tahsilatDegistir(rec, 'partial')}
                  >
                    <Text style={s.ikincilButonYazi}>Kısmi</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.ikincilButon}
                    disabled={islemde}
                    onPress={() => tahsilatDegistir(rec, 'paid')}
                  >
                    <Text style={s.ikincilButonYazi}>Tahsil Edildi</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.ikincilButon}
                    disabled={islemde}
                    onPress={() => {
                      setRevizyonHedefId(rec.id);
                      setRevizyonBaslik(`${rec.title} Revizyon`);
                      setRevizyonTutar(String(rec.amount));
                    }}
                  >
                    <Text style={s.ikincilButonYazi}>Revizyon Aç</Text>
                  </TouchableOpacity>
                </View>

                {revizyonHedefId === rec.id ? (
                  <View style={s.revizyonKutu}>
                    <TextInput
                      style={s.girdi}
                      value={revizyonBaslik}
                      onChangeText={setRevizyonBaslik}
                      placeholder="Revizyon nedeni"
                      placeholderTextColor={tema.solukMetin}
                    />
                    <TextInput
                      style={s.girdi}
                      value={revizyonTutar}
                      onChangeText={setRevizyonTutar}
                      keyboardType="numeric"
                      placeholder="Yeni tutar"
                      placeholderTextColor={tema.solukMetin}
                    />
                    <TouchableOpacity
                      style={s.anaButon}
                      disabled={islemde}
                      onPress={() => revizyonKaydet(rec)}
                    >
                      <Text style={s.anaButonYazi}>Revizyonu Oluştur</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </>
            )}
          </View>
        );
      })}

      {/* Son Denetim İzleri */}
      {auditLogs.length > 0 ? (
        <View style={s.kart}>
          <Text style={s.kartBaslik}>Son Denetim İzleri (Audit Logs)</Text>
          {auditLogs.slice(0, 5).map((log) => (
            <Text key={log.id} style={s.solukMetin}>
              • {log.action} ({new Date(log.created_at).toLocaleTimeString('tr-TR')})
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function createCoreStyles(tema: Tema) {
  return StyleSheet.create({
    kapsayici: { gap: 12, paddingBottom: 24 },
    merkez: { padding: 32, alignItems: 'center', justifyContent: 'center' },
    uyariKart: {
      backgroundColor: tema.kart,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: tema.vurgu,
      gap: 8,
    },
    uyariBaslik: { color: tema.metin, fontSize: 15, fontWeight: '700' },
    kart: {
      backgroundColor: tema.kart,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: tema.sinir,
      gap: 8,
    },
    kartBaslik: { color: tema.metin, fontSize: 15, fontWeight: '700' },
    baslikSatir: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    metinBold: { color: tema.metin, fontSize: 14, fontWeight: '600', flex: 1 },
    solukMetin: { color: tema.solukMetin, fontSize: 12 },
    hataYazi: { color: '#EF4444', fontSize: 13, fontWeight: '600' },
    bilgiYazi: { color: tema.vurgu, fontSize: 13, fontWeight: '600' },
    baglamSerit: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    cip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: tema.kart,
      borderWidth: 1,
      borderColor: tema.sinir,
    },
    cipYazi: { color: tema.metin, fontSize: 12, fontWeight: '600' },
    ozetIzgara: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    ozetKutu: {
      width: '48.5%',
      backgroundColor: tema.kart,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: tema.sinir,
      gap: 4,
    },
    ozetEtiket: { color: tema.solukMetin, fontSize: 11, fontWeight: '600' },
    ozetDeger: { color: tema.metin, fontSize: 16, fontWeight: '700' },
    tunelSatir: {
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: tema.sinir,
      gap: 2,
    },
    girdi: {
      backgroundColor: tema.zemin,
      color: tema.metin,
      borderWidth: 1,
      borderColor: tema.sinir,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      fontSize: 13,
    },
    satirButonlar: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    anaButon: {
      backgroundColor: tema.vurgu,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    anaButonYazi: { color: tema.cekirdekIkonRenk, fontSize: 13, fontWeight: '700' },
    ikincilButon: {
      borderWidth: 1,
      borderColor: tema.sinir,
      borderRadius: 10,
      paddingVertical: 7,
      paddingHorizontal: 10,
      backgroundColor: tema.zemin,
    },
    ikincilButonYazi: { color: tema.metin, fontSize: 12, fontWeight: '600' },
    revizyonKutu: {
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: tema.sinir,
      gap: 8,
    },
  });
}
