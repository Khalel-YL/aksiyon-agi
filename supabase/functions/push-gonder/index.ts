import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const ACIL_KANAL_ID = 'acil-kanal-v3';
const GENEL_KANAL_ID = 'genel-kanal-v3';

const CORS_BASLIKLARI: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type PushModu = 'olay' | 'izole' | 'test';

interface PushIstekBody {
  mod?: PushModu;
  hedefKullaniciIdleri?: string[] | null;
  panelId?: string | null;
  izoleKartId?: string | null;
  selfToken?: string | null;
  baslik?: string;
  mesaj?: string;
  acilMi?: boolean;
  kartId?: string | null;
  tip?: string;
}

interface HedefPushKaydi {
  kullanici_id?: string;
  expo_push_token?: string | null;
  platform?: string | null;
  sessiz_saat_engelli?: boolean | null;
}

function jsonYanit(durumKodu: number, govde: Record<string, unknown>): Response {
  return new Response(JSON.stringify(govde), {
    status: durumKodu,
    headers: {
      ...CORS_BASLIKLARI,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function gecerliExpoTokenMu(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const temiz = token.trim();
  return (
    temiz.startsWith('ExponentPushToken[') ||
    temiz.startsWith('ExpoPushToken[')
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_BASLIKLARI });
  }

  if (req.method !== 'POST') {
    return jsonYanit(405, {
      basarili: false,
      gonderilen: 0,
      durum: 'Yalnızca POST desteklenir',
    });
  }

  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (!authHeader || !authHeader.trim()) {
    return jsonYanit(401, {
      basarili: false,
      gonderilen: 0,
      durum: 'Yetkilendirme gerekli',
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonYanit(500, {
      basarili: false,
      gonderilen: 0,
      durum: 'Sunucu Supabase ortam değişkenleri eksik',
    });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userData, error: authHata } = await supabase.auth.getUser();
  if (authHata || !userData?.user?.id) {
    return jsonYanit(401, {
      basarili: false,
      gonderilen: 0,
      durum: 'Geçersiz veya süresi dolmuş oturum',
    });
  }

  let body: PushIstekBody;
  try {
    body = (await req.json()) as PushIstekBody;
  } catch {
    return jsonYanit(400, {
      basarili: false,
      gonderilen: 0,
      durum: 'Geçersiz JSON gövdesi',
    });
  }

  const mod = body.mod;
  if (mod !== 'olay' && mod !== 'izole' && mod !== 'test') {
    return jsonYanit(400, {
      basarili: false,
      gonderilen: 0,
      durum: 'Geçersiz push modu',
    });
  }

  const baslik = typeof body.baslik === 'string' ? body.baslik.trim() : '';
  const mesaj = typeof body.mesaj === 'string' ? body.mesaj.trim() : '';
  if (!baslik || !mesaj) {
    return jsonYanit(400, {
      basarili: false,
      gonderilen: 0,
      durum: 'Başlık ve mesaj zorunludur',
    });
  }

  const acilMi = Boolean(body.acilMi);
  let tokenListesi: string[] = [];

  if (mod === 'olay') {
    const hedefIdler =
      Array.isArray(body.hedefKullaniciIdleri) && body.hedefKullaniciIdleri.length > 0
        ? body.hedefKullaniciIdleri
        : null;

    const { data, error } = await supabase.rpc('hedef_push_tokenlarini_getir', {
      p_hedef_kullanici_idleri: hedefIdler,
      p_panel_id: body.panelId ?? null,
      p_acil_mi: acilMi,
    });

    if (error) {
      return jsonYanit(403, {
        basarili: false,
        gonderilen: 0,
        durum: `error: ${error.message}`,
      });
    }

    const kayitlar = (Array.isArray(data) ? data : []) as HedefPushKaydi[];
    tokenListesi = Array.from(
      new Set(
        kayitlar
          .filter((k) => acilMi || !Boolean(k.sessiz_saat_engelli))
          .map((k) => k.expo_push_token)
          .filter(gecerliExpoTokenMu)
          .map((t) => t.trim())
      )
    );
  } else if (mod === 'izole') {
    const izoleKartId = typeof body.izoleKartId === 'string' ? body.izoleKartId.trim() : '';
    if (!izoleKartId) {
      return jsonYanit(400, {
        basarili: false,
        gonderilen: 0,
        durum: 'izoleKartId zorunludur',
      });
    }

    const { data, error } = await supabase.rpc('izole_kart_push_tokenlarini_getir', {
      p_card_id: izoleKartId,
    });

    if (error) {
      return jsonYanit(403, {
        basarili: false,
        gonderilen: 0,
        durum: `error: ${error.message}`,
      });
    }

    const kayitlar = (Array.isArray(data) ? data : []) as HedefPushKaydi[];
    tokenListesi = Array.from(
      new Set(
        kayitlar
          .filter((k) => acilMi || !Boolean(k.sessiz_saat_engelli))
          .map((k) => k.expo_push_token)
          .filter(gecerliExpoTokenMu)
          .map((t) => t.trim())
      )
    );
  } else {
    const selfToken = typeof body.selfToken === 'string' ? body.selfToken.trim() : '';
    if (!gecerliExpoTokenMu(selfToken)) {
      return jsonYanit(400, {
        basarili: false,
        gonderilen: 0,
        durum: 'Geçersiz Expo push token formatı',
      });
    }

    // Gönderenin veritabanında kendi token kaydı varsa pasif olmadığından emin ol
    const { data: kullaniciRow } = await supabase
      .from('kullanicilar')
      .select('id')
      .eq('auth_user_id', userData.user.id)
      .maybeSingle();

    if (kullaniciRow?.id) {
      const { data: tokenRow } = await supabase
        .from('kullanici_push_tokenlari')
        .select('aktif')
        .eq('kullanici_id', kullaniciRow.id)
        .eq('expo_push_token', selfToken)
        .maybeSingle();

      if (tokenRow && tokenRow.aktif === false) {
        return jsonYanit(200, {
          basarili: false,
          gonderilen: 0,
          durum: 'error: Cihaz push tokenı pasif durumda',
        });
      }
    }

    tokenListesi = [selfToken];
  }

  if (tokenListesi.length === 0) {
    return jsonYanit(200, {
      basarili: false,
      gonderilen: 0,
      durum: 'Hedef push token bulunamadı',
    });
  }

  const kanalId = acilMi ? ACIL_KANAL_ID : GENEL_KANAL_ID;
  const veri: Record<string, unknown> = {
    acilMi,
  };
  if (body.kartId) veri.kartId = body.kartId;
  if (body.izoleKartId) veri.izoleKartId = body.izoleKartId;
  if (body.panelId) veri.panelId = body.panelId;
  if (body.tip) veri.tip = body.tip;

  const paketler = tokenListesi.map((token) => ({
    to: token,
    title: baslik,
    body: mesaj,
    sound: 'default',
    priority: 'high',
    channelId: kanalId,
    data: veri,
  }));

  let toplamGonderilen = 0;
  let ilkHata: string | null = null;

  for (let i = 0; i < paketler.length; i += 100) {
    const parca = paketler.slice(i, i + 100);
    try {
      const expoYanit = await fetch(EXPO_PUSH_ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(parca),
      });

      if (!expoYanit.ok) {
        const hataDurumu = `error: HTTP ${expoYanit.status}`;
        if (!ilkHata) ilkHata = hataDurumu;
        continue;
      }

      const expoJson = (await expoYanit.json().catch(() => null)) as {
        data?: Array<{
          status?: string;
          message?: string;
          details?: { error?: string };
        }>;
      } | null;

      if (Array.isArray(expoJson?.data)) {
        for (const bilet of expoJson.data) {
          if (bilet?.status === 'ok') {
            toplamGonderilen += 1;
          } else if (bilet?.status === 'error') {
            const detay = bilet.details?.error || bilet.message || 'Bilinmeyen bilet hatası';
            if (!ilkHata) ilkHata = `error: ${detay}`;
          }
        }
      } else {
        toplamGonderilen += parca.length;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!ilkHata) ilkHata = `error: ${msg}`;
    }
  }

  const sonDurum = ilkHata ?? 'ok';
  return jsonYanit(200, {
    basarili: !ilkHata && toplamGonderilen > 0,
    gonderilen: toplamGonderilen,
    durum: sonDurum,
  });
});
