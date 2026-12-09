import { ArketipTipi, GorunumModu } from '../../types';
import { TeklifKalemi } from './AltTipOzelAlanlari';

export type OncelikSeviyesi = 'Normal' | 'Yüksek' | 'Acil';

export const INSAN_DILI_TUR_ETIKETLERI: Record<
  GorunumModu,
  Record<ArketipTipi, string>
> = {
  bireysel: {
    surec_gorev: 'Görev',
    zaman_kaynak: 'Buluşma / Plan',
    varlik_dongu: 'Hatırlatma',
    transfer_deger: 'Hesap / Paylaşım',
  },
  kurumsal: {
    surec_gorev: 'İş / Görev',
    zaman_kaynak: 'Randevu / Plan',
    varlik_dongu: 'Bakım / Takip',
    transfer_deger: 'Tahsilat / Ödeme',
  },
};

export const INSAN_DILI_ORNEK_BASLIK: Record<
  GorunumModu,
  Record<ArketipTipi, string>
> = {
  bireysel: {
    surec_gorev: 'Örn: Marketten çay ve meyve al',
    zaman_kaynak: 'Örn: Cumartesi 19:00 akşam yemeği',
    varlik_dongu: 'Örn: Araç muayene hatırlatması',
    transfer_deger: 'Örn: Ortak ev alışverişi paylaşımı',
  },
  kurumsal: {
    surec_gorev: 'Örn: Haftalık depo kontrolü',
    zaman_kaynak: 'Örn: Salı 10:30 müşteri toplantısı',
    varlik_dongu: 'Örn: Klima periyodik bakımı',
    transfer_deger: 'Örn: Mart ayı aidat / fatura tahsilatı',
  },
};

export function temizOzelAlanlariDerle(params: {
  ozelAlanDegerleri: Record<string, any>;
  seciliAltTur: string | null;
  seciliAltSemaKod?: string | null;
  seciliAltSemaEtiket?: string | null;
  oncelikGoster?: boolean;
  oncelik: OncelikSeviyesi;
  sayisalTutar: number | null;
  teklifKalemleri: TeklifKalemi[];
  teklifAraToplam: number;
  teklifGenelToplam: number;
}): Record<string, any> {
  const {
    ozelAlanDegerleri,
    seciliAltTur,
    seciliAltSemaKod,
    seciliAltSemaEtiket,
    oncelikGoster,
    oncelik,
    sayisalTutar,
    teklifKalemleri,
    teklifAraToplam,
    teklifGenelToplam,
  } = params;

  const temizOzelAlanlar: Record<string, any> = {
    alt_tur: seciliAltSemaKod ?? seciliAltTur,
    alt_tur_etiket: seciliAltSemaEtiket ?? seciliAltTur,
  };
  if (oncelikGoster) {
    temizOzelAlanlar.oncelik = oncelik;
  }

  for (const [anahtar, ham] of Object.entries(ozelAlanDegerleri)) {
    if (ham !== undefined && ham !== null && String(ham).trim() !== '') {
      temizOzelAlanlar[anahtar] = ham;
    }
  }
  if (
    sayisalTutar !== null &&
    Number.isFinite(sayisalTutar) &&
    sayisalTutar > 0
  ) {
    temizOzelAlanlar.tutar = sayisalTutar;
  }
  if (seciliAltTur === 'teklif_hakedis' && teklifKalemleri.length > 0) {
    temizOzelAlanlar.teklif_kalemleri = teklifKalemleri;
    temizOzelAlanlar.ara_toplam = Number(teklifAraToplam.toFixed(2));
    temizOzelAlanlar.genel_toplam = Number(teklifGenelToplam.toFixed(2));
  }
  if (seciliAltTur === 'ortak_masraf' && sayisalTutar && sayisalTutar > 0) {
    const kisiSayisi = Math.max(
      1,
      Number(ozelAlanDegerleri.kisi_sayisi ?? 2) || 2
    );
    temizOzelAlanlar.kisi_basi_pay = Number(
      (sayisalTutar / kisiSayisi).toFixed(2)
    );
  }
  if (
    String(ozelAlanDegerleri.saat_baslangic ?? '').trim() &&
    String(ozelAlanDegerleri.saat_bitis ?? '').trim()
  ) {
    temizOzelAlanlar.saat_araligi = `${ozelAlanDegerleri.saat_baslangic} - ${ozelAlanDegerleri.saat_bitis}`;
  }
  return temizOzelAlanlar;
}
