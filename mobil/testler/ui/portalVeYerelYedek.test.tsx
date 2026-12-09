import { topluMisafirDagitimOlusturVeKaydet } from '../../src/services/yerelRehberServisi';
import {
  etiketKanonik,
  portalHashUret,
  telefonKanonik,
  yerelYedekCoz,
  yerelYedekSifrele,
} from '../../src/services/yerelYedekServisi';
import { supabase } from '../../src/supabase';

describe('Paket 24C — Tuzlu Portal Hash, Şifreli Yerel Yedekleme ve KVKK', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('yerelYedekSifrele + yerelYedekCoz doğru parolada birebir çözer, yanlış parolada ve 1 karakter bozulmada reddeder', () => {
    const orijinal = {
      v: 1,
      panelId: 'panel-1',
      kisiler: [
        { id: 'k1', adSoyad: 'Ahmet Yılmaz', telefon: '905321112233', etiket: 'Daire 14' },
      ],
      eslesmeler: [],
    };

    const sifreli = yerelYedekSifrele(orijinal, 'GizliParola123');
    expect(sifreli.startsWith('AKSIYON-YEDEK-V1.')).toBe(true);

    const cozulmus = yerelYedekCoz<typeof orijinal>(sifreli, 'GizliParola123');
    expect(cozulmus).toEqual(orijinal);

    expect(() => yerelYedekCoz(sifreli, 'YanlisParola123')).toThrow(
      'Parola hatalı veya yedek metni bozulmuş.'
    );

    const sonKarakter = sifreli.slice(-1) === 'A' ? 'B' : 'A';
    const bozuk = sifreli.slice(0, -1) + sonKarakter;
    expect(() => yerelYedekCoz(bozuk, 'GizliParola123')).toThrow(
      'Parola hatalı veya yedek metni bozulmuş.'
    );
  });

  it('portalHashUret deterministik vektör üretir (Daire 14 == daire14 == DAİRE 14, 0532 == +90532)', () => {
    expect(telefonKanonik('0532 111 22 33')).toBe('905321112233');
    expect(telefonKanonik('+90 (532) 111 22 33')).toBe('905321112233');
    expect(etiketKanonik('Daire 14')).toBe('daire14');
    expect(etiketKanonik('daire14')).toBe('daire14');
    expect(etiketKanonik('DAİRE 14')).toBe('daire14');

    const h1 = portalHashUret('AB12CD34EF56', '0532 111 22 33', 'Daire 14');
    const h2 = portalHashUret('ab12cd34ef56', '+905321112233', 'daire14');
    const h3 = portalHashUret('AB12CD34EF56', '5321112233', 'DAİRE 14');

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeCrypto = require('crypto');
    const beklenenNodeSha = nodeCrypto
      .createHash('sha256')
      .update('AB12CD34EF56|905321112233|daire14')
      .digest('hex');

    expect(h1).toHaveLength(64);
    expect(h1).toBe(beklenenNodeSha);
    expect(h1).toBe(h2);
    expect(h1).toBe(h3);
  });

  it('portal açık toplu dağıtımda sunucu RPC payloadında ham telefon numarası hiç bulunmaz', async () => {
    const rpcSpy = jest.spyOn(supabase, 'rpc').mockResolvedValue({
      data: [
        {
          sira: 1,
          kart_id: 'kart-1',
          toplu_dagitim_id: 'dag-1',
          misafir_erisim_kodu: 'kod-1',
          alici_etiketi: 'Daire 14',
        },
      ],
      error: null,
    } as any);

    await topluMisafirDagitimOlusturVeKaydet({
      panelId: 'panel-kurumsal-1',
      baslik: 'Mart Aidatı',
      arketip: 'transfer_deger',
      maliKritik: true,
      tutar: 1500,
      seciliKisiler: [
        {
          id: 'k1',
          adSoyad: 'Mehmet Demir',
          telefon: '905334445566',
          etiket: 'Daire 14',
          olusturulmaTarihi: '2026-12-09T10:00:00Z',
        },
      ],
      portalAktif: true,
      portalKodu: 'PORTAL123456',
    });

    expect(rpcSpy).toHaveBeenCalledTimes(1);
    const [rpcAdi, payload] = rpcSpy.mock.calls[0] as [string, any];
    expect(rpcAdi).toBe('toplu_misafir_kart_olustur');
    expect(payload.p_portal_aktif).toBe(true);
    expect(Array.isArray(payload.p_portal_hashleri)).toBe(true);
    expect(payload.p_portal_hashleri[0]).toMatch(/^[0-9a-f]{64}$/);

    const seriPayload = JSON.stringify(payload);
    expect(seriPayload).not.toContain('5334445566');
    expect(seriPayload).not.toContain('905334445566');
    expect(seriPayload).not.toContain('Mehmet Demir');
  });
});
