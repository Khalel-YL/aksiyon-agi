import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Contacts from 'expo-contacts/legacy';
import React from 'react';
import { TelefonRehberiSecici } from '../../src/components/yerelRehber/TelefonRehberiSecici';
import { topluMisafirDagitimOlusturVeKaydet } from '../../src/services/yerelRehberServisi';
import { supabase } from '../../src/supabase';
import {
  etiketKanonik,
  portalHashUret,
  telefonKanonik,
} from '../../src/utils/portalHash';
import { temaVeStilGetir } from './testYardimcilari';

describe('Paket 25 — Portal Hash, expo-contacts Telefon Rehberi Seçici ve KVKK', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  it('TelefonRehberiSecici çoklu seçimde kişileri filtreler ve sunucuya göndermeden uygular', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', false);
    const onSecimUygula = jest.fn();
    const onKapat = jest.fn();

    const view = await render(
      <TelefonRehberiSecici
        acikMi
        tekliMod={false}
        tema={tema}
        styles={styles}
        onKapat={onKapat}
        onSecimUygula={onSecimUygula}
      />
    );

    await waitFor(() => {
      expect(view.getByText('Ahmet Yılmaz')).toBeTruthy();
      expect(view.getByText('Zeynep Kaya')).toBeTruthy();
    });

    expect(
      view.getByText(/Rehberiniz yalnızca telefonunuzda kalır, sunucuya gönderilmez/i)
    ).toBeTruthy();

    await fireEvent.changeText(view.getByPlaceholderText('Ad veya telefon ara...'), 'Zeynep');
    expect(view.queryByText('Ahmet Yılmaz')).toBeNull();
    expect(view.getByText('Zeynep Kaya')).toBeTruthy();

    await fireEvent.press(view.getByTestId('rehber-satir-05334445566'));
    await fireEvent.press(view.getByTestId('rehber-secimi-uygula-btn'));

    expect(onSecimUygula).toHaveBeenCalledWith([
      expect.objectContaining({
        adSoyad: 'Zeynep Kaya',
        telefon: '05334445566',
      }),
    ]);
    expect(onKapat).toHaveBeenCalled();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('TelefonRehberiSecici izin reddedildiğinde sakin bilgilendirme gösterir', async () => {
    (Contacts.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
    });
    (Contacts.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
    });
    const { tema, styles } = temaVeStilGetir('bireysel', true);

    const view = await render(
      <TelefonRehberiSecici
        acikMi
        tekliMod
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onSecimUygula={jest.fn()}
      />
    );

    await waitFor(() => {
      expect(view.getByText('Rehber İzni Gerekli')).toBeTruthy();
      expect(view.getByText('Ayarları Aç')).toBeTruthy();
    });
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
