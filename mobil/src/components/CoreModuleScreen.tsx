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
  createScheduleRule,
  fetchContextAuditLogs,
  fetchContextRecords,
  fetchContextScheduleRules,
  fetchKvkkConsent,
  fetchTunnelConsolidation,
  fetchUserContexts,
  recordKvkkConsent,
  updateCollectionStatus,
  updateScheduleThreshold,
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
  CoreScheduleRule,
  KvkkConsent,
  RuleCategory,
  ScheduleRuleType,
  TunnelConsolidationRow,
  VoiceDraftItem,
} from '../types/coreTypes';
import {
  computeApprovedRevisionTotal,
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

const HIZLI_KALEM_KATALOGU = [
  { etiket: 'Aidat', tutar: '1500', maliyet: '0' },
  { etiket: 'Bakım / Onarım', tutar: '3500', maliyet: '1200' },
  { etiket: 'Malzeme / Montaj', tutar: '6500', maliyet: '3800' },
  { etiket: 'Danışmanlık', tutar: '2500', maliyet: '0' },
] as const;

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
  const [scheduleRules, setScheduleRules] = useState<CoreScheduleRule[]>([]);

  // Eşik ve Mali Takvim sade giriş durumu
  const [kuralKategori, setKuralKategori] = useState<RuleCategory>('sector_threshold');
  const [kuralTipi, setKuralTipi] = useState<ScheduleRuleType>('odometer_km');
  const [kuralBaslik, setKuralBaslik] = useState('');
  const [kuralDeger, setKuralDeger] = useState('');
  const [kuralPeriyot, setKuralPeriyot] = useState('');
  const [kuralDogrulayan, setKuralDogrulayan] = useState('');
  const [gozlenenGirdiler, setGozlenenGirdiler] = useState<Record<string, string>>({});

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
        const [kayitlar, loglar, kurallar] = await Promise.all([
          fetchContextRecords(aktifId),
          fetchContextAuditLogs(aktifId),
          fetchContextScheduleRules(aktifId),
        ]);
        setRecords(kayitlar);
        setAuditLogs(loglar);
        setScheduleRules(kurallar);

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
        setScheduleRules([]);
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
      const onay = await recordKvkkConsent(
        'first_contact',
        seciliContextId,
        kullanici.id
      );
      setKvkkOnay(onay);
      setBilgiMesaji('KVKK onayı kalıcı olarak kaydedildi.');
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
    const onayliRevizyonToplami = computeApprovedRevisionTotal(record.id, records);
    const etkinToplam = (Number(record.amount) || 0) + onayliRevizyonToplami;
    const yeniTutar =
      yeniDurum === 'paid'
        ? etkinToplam
        : yeniDurum === 'partial'
        ? Math.round((etkinToplam / 2) * 100) / 100
        : 0;

    setIslemde(true);
    setHataMesaji('');
    try {
      await updateCollectionStatus({
        record,
        nextStatus: yeniDurum,
        collectedAmount: yeniTutar,
        approvedRevisionTotal: onayliRevizyonToplami,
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

  const esikVeyaTakvimEkle = async () => {
    if (!seciliContext) {
      setHataMesaji('Önce bir bağlam seçin.');
      return;
    }
    setIslemde(true);
    setHataMesaji('');
    try {
      const etkinTip: ScheduleRuleType =
        kuralKategori === 'official_fiscal_calendar' ? 'tax_official_date' : kuralTipi;

      await createScheduleRule({
        contextId: seciliContext.id,
        createdBy: kullanici.id,
        ruleCategory: kuralKategori,
        ruleType: etkinTip,
        title: kuralBaslik,
        baseValueNumeric:
          etkinTip === 'odometer_km' ? Number(kuralDeger.replace(',', '.')) || 0 : null,
        intervalNumeric:
          etkinTip === 'odometer_km' ? Number(kuralPeriyot.replace(',', '.')) || 0 : null,
        intervalDays:
          etkinTip === 'interval_days' ? Math.round(Number(kuralPeriyot) || 0) : null,
        nextDueDate:
          etkinTip === 'date' || etkinTip === 'tax_official_date'
            ? kuralDeger.trim()
            : null,
        verifiedBy:
          kuralKategori === 'official_fiscal_calendar' ? kuralDogrulayan : null,
      });

      setKuralBaslik('');
      setKuralDeger('');
      setKuralPeriyot('');
      setKuralDogrulayan('');
      setBilgiMesaji(
        kuralKategori === 'official_fiscal_calendar'
          ? 'Doğrulanmış mali/resmî takvim tarihi eklendi.'
          : 'Sektörel dinamik eşik kuralı eklendi.'
      );
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Kural eklenemedi.');
    } finally {
      setIslemde(false);
    }
  };

  const tekDokunusEsikGuncelle = async (rule: CoreScheduleRule) => {
    const ham = (gozlenenGirdiler[rule.id] ?? '').trim();
    setIslemde(true);
    setHataMesaji('');
    try {
      if (rule.rule_type === 'odometer_km') {
        const km = Number(ham.replace(',', '.'));
        if (!ham || Number.isNaN(km) || km < 0) {
          throw new Error('Gözlenen km değerini girin.');
        }
        await updateScheduleThreshold({ ruleId: rule.id, observedNumeric: km });
      } else if (rule.rule_type === 'interval_days') {
        if (ham && !/^\d{4}-\d{2}-\d{2}$/.test(ham)) {
          throw new Error('Tarihi YYYY-AA-GG formatında girin veya boş bırakın.');
        }
        const tarih = ham || new Date().toISOString().slice(0, 10);
        await updateScheduleThreshold({ ruleId: rule.id, observedDate: tarih });
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(ham)) {
          throw new Error('Yeni doğrulanmış tarihi YYYY-AA-GG olarak girin.');
        }
        await updateScheduleThreshold({ ruleId: rule.id, observedDate: ham });
      }

      setGozlenenGirdiler((onceki) => ({ ...onceki, [rule.id]: '' }));
      setBilgiMesaji('Eşik güncellendi ve denetim izine (audit_logs) işlendi.');
      await verileriYukle();
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : 'Eşik güncellenemedi.');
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

      {hataMesaji ? (
        <View style={s.hataKutu}>
          <Ionicons name="alert-circle-outline" size={16} color="#EF4444" />
          <Text style={s.hataYazi}>{hataMesaji}</Text>
        </View>
      ) : null}
      {bilgiMesaji ? (
        <View style={s.bilgiKutu}>
          <Ionicons name="information-circle-outline" size={16} color={tema.vurgu} />
          <Text style={s.bilgiYazi}>{bilgiMesaji}</Text>
        </View>
      ) : null}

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

      {/* Sesli Taslak & Hızlı Kalem Tek Ekran Girişi */}
      {seciliContext ? (
        <View style={s.kart}>
          <View style={s.baslikSatir}>
            <Ionicons name="mic-outline" size={18} color={tema.vurgu} />
            <Text style={s.kartBaslik}>Sesli Taslak & Hızlı Kalem</Text>
          </View>
          <View style={s.satirButonlar}>
            {HIZLI_KALEM_KATALOGU.map((item) => (
              <TouchableOpacity
                key={item.etiket}
                style={s.ikincilButon}
                onPress={() => {
                  setSesliMetin(item.etiket);
                  setSesliKalemTutar(item.tutar);
                  setSesliMaliyet(item.maliyet);
                }}
              >
                <Text style={s.ikincilButonYazi}>+ {item.etiket}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={s.girdi}
            placeholder="Örn: Daire 4 aidat ve bakım bedeli"
            placeholderTextColor={tema.solukMetin}
            value={sesliMetin}
            onChangeText={setSesliMetin}
          />
          <View style={s.ucAlanSatir}>
            <View style={s.ucAlanSutun}>
              <Text style={s.alanUstEtiket}>Tutar (₺)</Text>
              <TextInput
                style={s.girdi}
                placeholder="0"
                placeholderTextColor={tema.solukMetin}
                keyboardType="numeric"
                value={sesliKalemTutar}
                onChangeText={setSesliKalemTutar}
              />
            </View>
            <View style={s.ucAlanSutun}>
              <Text style={s.alanUstEtiket}>Tahmini Maliyet</Text>
              <TextInput
                style={s.girdi}
                placeholder="0"
                placeholderTextColor={tema.solukMetin}
                keyboardType="numeric"
                value={sesliMaliyet}
                onChangeText={setSesliMaliyet}
              />
            </View>
            <View style={s.ucAlanSutun}>
              <Text style={s.alanUstEtiket}>Onay Eşiği (₺)</Text>
              <TextInput
                style={s.girdi}
                placeholder="5000"
                placeholderTextColor={tema.solukMetin}
                keyboardType="numeric"
                value={esikTutari}
                onChangeText={setEsikTutari}
              />
            </View>
          </View>
          {sesliKalemTutar ? (
            <Text style={s.solukMetin}>
              Önizleme:{' '}
              {(Number(sesliKalemTutar.replace(',', '.')) || 0) >
              (Number(esikTutari.replace(',', '.')) || 0)
                ? 'Onay Bekliyor (Eşik Aşıldı)'
                : 'Taslak (Eşik İçinde)'}{' '}
              • Tahmini Kâr:{' '}
              {formatMoney(
                (Number(sesliKalemTutar.replace(',', '.')) || 0) -
                  (Number(sesliMaliyet.replace(',', '.')) || 0)
              )}
            </Text>
          ) : null}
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
        const tutar = Number(rec.amount) || 0;
        const maliyet = Number(rec.estimated_cost) || 0;
        const karFarki = tutar - maliyet;
        const durumEtiketi =
          rec.lock_status === 'locked'
            ? 'Kilitli'
            : rec.lock_status === 'pending_approval'
            ? 'Onay Bekliyor'
            : 'Taslak';
        const tahsilatEtiketi =
          rec.collection_status === 'paid'
            ? 'Tahsil Edildi'
            : rec.collection_status === 'partial'
            ? 'Kısmi'
            : 'Bekliyor';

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
              Tutar: {formatMoney(tutar)} • Maliyet: {formatMoney(maliyet)} • Kâr:{' '}
              {formatMoney(karFarki)}
            </Text>
            <Text style={s.solukMetin}>
              Durum: {durumEtiketi}
              {rec.voice_threshold_amount !== null
                ? ` • Eşik: ${formatMoney(Number(rec.voice_threshold_amount))} (${
                    rec.voice_threshold_exceeded ? 'Eşik Aşıldı' : 'Eşik İçinde'
                  })`
                : ''}
            </Text>
            {Array.isArray(rec.voice_items) && rec.voice_items.length > 0 ? (
              <View style={{ gap: 2 }}>
                {rec.voice_items.map((kalem, idx) => (
                  <Text key={`${rec.id}-kalem-${idx}`} style={s.solukMetin}>
                    • {kalem.label} ({kalem.quantity} × {formatMoney(Number(kalem.unit_price))}) ={' '}
                    {formatMoney(Number(kalem.total))}
                  </Text>
                ))}
              </View>
            ) : null}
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
                  Tahsilat: {tahsilatEtiketi} ({formatMoney(Number(rec.collected_amount))})
                </Text>
                <View style={s.satirButonlar}>
                  <TouchableOpacity
                    style={s.ikincilButon}
                    disabled={islemde}
                    onPress={() => tahsilatDegistir(rec, 'pending')}
                  >
                    <Text style={s.ikincilButonYazi}>Bekliyor</Text>
                  </TouchableOpacity>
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

      {/* Eşik ve Mali Takvim Bloğu (%20 sade arayüz) */}
      {seciliContext ? (
        <View style={s.kart}>
          <View style={s.baslikSatir}>
            <Ionicons name="calendar-outline" size={18} color={tema.vurgu} />
            <Text style={s.kartBaslik}>Eşik ve Mali Takvim</Text>
          </View>

          <View style={s.satirButonlar}>
            <TouchableOpacity
              style={[
                s.cip,
                kuralKategori === 'sector_threshold' && { backgroundColor: tema.vurgu },
              ]}
              onPress={() => setKuralKategori('sector_threshold')}
            >
              <Text
                style={[
                  s.cipYazi,
                  kuralKategori === 'sector_threshold' && { color: tema.cekirdekIkonRenk },
                ]}
              >
                Sektörel Eşik
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                s.cip,
                kuralKategori === 'official_fiscal_calendar' && { backgroundColor: tema.vurgu },
              ]}
              onPress={() => setKuralKategori('official_fiscal_calendar')}
            >
              <Text
                style={[
                  s.cipYazi,
                  kuralKategori === 'official_fiscal_calendar' && {
                    color: tema.cekirdekIkonRenk,
                  },
                ]}
              >
                Mali / Resmî Takvim
              </Text>
            </TouchableOpacity>
          </View>

          {kuralKategori === 'sector_threshold' ? (
            <View style={s.satirButonlar}>
              {(
                [
                  ['odometer_km', 'KM Eşiği'],
                  ['interval_days', 'Gün Periyodu'],
                  ['date', 'Tarih'],
                ] as [ScheduleRuleType, string][]
              ).map(([tip, etiket]) => (
                <TouchableOpacity
                  key={tip}
                  style={[
                    s.ikincilButon,
                    kuralTipi === tip && { borderColor: tema.vurgu },
                  ]}
                  onPress={() => setKuralTipi(tip)}
                >
                  <Text style={s.ikincilButonYazi}>{etiket}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={s.solukMetin}>
              Yalnızca kullanıcı veya mali müşavir tarafından doğrulanmış resmî tarihleri girin.
            </Text>
          )}

          <TextInput
            style={s.girdi}
            placeholder={
              kuralKategori === 'official_fiscal_calendar'
                ? 'Örn: KDV Beyanı / Muhtasar'
                : kuralTipi === 'odometer_km'
                ? 'Örn: 10.000 km Yağ & Filtre Bakımı'
                : 'Örn: Vernik Kuruma / PVC Montaj Kontrolü'
            }
            placeholderTextColor={tema.solukMetin}
            value={kuralBaslik}
            onChangeText={setKuralBaslik}
          />

          <View style={s.satirButonlar}>
            {kuralKategori === 'sector_threshold' && kuralTipi === 'odometer_km' ? (
              <>
                <TextInput
                  style={[s.girdi, { flex: 1 }]}
                  placeholder="Gözlenen KM"
                  placeholderTextColor={tema.solukMetin}
                  keyboardType="numeric"
                  value={kuralDeger}
                  onChangeText={setKuralDeger}
                />
                <TextInput
                  style={[s.girdi, { flex: 1 }]}
                  placeholder="Periyot (KM)"
                  placeholderTextColor={tema.solukMetin}
                  keyboardType="numeric"
                  value={kuralPeriyot}
                  onChangeText={setKuralPeriyot}
                />
              </>
            ) : kuralKategori === 'sector_threshold' && kuralTipi === 'interval_days' ? (
              <TextInput
                style={[s.girdi, { flex: 1 }]}
                placeholder="Periyot (Gün, örn: 7)"
                placeholderTextColor={tema.solukMetin}
                keyboardType="numeric"
                value={kuralPeriyot}
                onChangeText={setKuralPeriyot}
              />
            ) : (
              <TextInput
                style={[s.girdi, { flex: 1 }]}
                placeholder="Tarih (YYYY-AA-GG)"
                placeholderTextColor={tema.solukMetin}
                value={kuralDeger}
                onChangeText={setKuralDeger}
              />
            )}

            {kuralKategori === 'official_fiscal_calendar' ? (
              <TextInput
                style={[s.girdi, { flex: 1 }]}
                placeholder="Doğrulayan (Müşavir)"
                placeholderTextColor={tema.solukMetin}
                value={kuralDogrulayan}
                onChangeText={setKuralDogrulayan}
              />
            ) : null}
          </View>

          <TouchableOpacity
            style={s.anaButon}
            disabled={islemde}
            onPress={esikVeyaTakvimEkle}
          >
            <Text style={s.anaButonYazi}>Kuralı Ekle</Text>
          </TouchableOpacity>

          {scheduleRules.map((rule) => (
            <View key={rule.id} style={s.tunelSatir}>
              <Text style={s.metinBold}>
                {rule.title} •{' '}
                {rule.rule_category === 'official_fiscal_calendar'
                  ? 'Mali Takvim'
                  : 'Sektörel Eşik'}
              </Text>
              <Text style={s.solukMetin}>
                {rule.rule_type === 'odometer_km'
                  ? `Sonraki Eşik: ${
                      rule.next_threshold_numeric ?? rule.target_value ?? '-'
                    } km (Gözlenen: ${
                      rule.last_observed_value ?? rule.base_value_numeric ?? 0
                    } km)`
                  : `Sonraki Tarih: ${rule.next_due_date ?? '-'}${
                      rule.verified_by ? ` • Doğrulayan: ${rule.verified_by}` : ''
                    }`}
              </Text>
              <View style={s.satirButonlar}>
                <TextInput
                  style={[s.girdi, { flex: 1 }]}
                  placeholder={
                    rule.rule_type === 'odometer_km'
                      ? 'Yeni gözlenen km'
                      : rule.rule_type === 'interval_days'
                      ? 'Tarih (boş = bugün)'
                      : 'Yeni tarih (YYYY-AA-GG)'
                  }
                  placeholderTextColor={tema.solukMetin}
                  keyboardType={rule.rule_type === 'odometer_km' ? 'numeric' : 'default'}
                  value={gozlenenGirdiler[rule.id] ?? ''}
                  onChangeText={(txt) =>
                    setGozlenenGirdiler((prev) => ({ ...prev, [rule.id]: txt }))
                  }
                />
                <TouchableOpacity
                  style={s.ikincilButon}
                  disabled={islemde}
                  onPress={() => tekDokunusEsikGuncelle(rule)}
                >
                  <Text style={s.ikincilButonYazi}>Güncelle</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      ) : null}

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
    kapsayici: { gap: 12, paddingTop: 4, paddingBottom: 140 },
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
    hataKutu: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
      flexShrink: 0,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.35)',
    },
    hataYazi: { color: '#EF4444', fontSize: 13, fontWeight: '600', flex: 1, lineHeight: 18 },
    bilgiKutu: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
      flexShrink: 0,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: tema.ikincilYuzey,
      borderWidth: 1,
      borderColor: tema.sinir,
    },
    bilgiYazi: { color: tema.vurgu, fontSize: 13, fontWeight: '600', flex: 1, lineHeight: 18 },
    ucAlanSatir: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    ucAlanSutun: {
      flex: 1,
      minWidth: 96,
      gap: 4,
    },
    alanUstEtiket: {
      color: tema.solukMetin,
      fontSize: 11,
      fontWeight: '600',
    },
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
