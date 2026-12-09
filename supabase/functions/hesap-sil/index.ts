import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_BASLIKLARI: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonYanit(durumKodu: number, govde: Record<string, unknown>): Response {
  return new Response(JSON.stringify(govde), {
    status: durumKodu,
    headers: {
      ...CORS_BASLIKLARI,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_BASLIKLARI });
  }

  if (req.method !== 'POST') {
    return jsonYanit(405, {
      ok: false,
      hata: 'Yalnızca POST isteği desteklenir.',
    });
  }

  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (!authHeader || !authHeader.trim()) {
    return jsonYanit(401, {
      ok: false,
      hata: 'Yetkilendirme bilgisi bulunamadı.',
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonYanit(500, {
      ok: false,
      hata: 'Sunucu yapılandırması eksik.',
    });
  }

  let body: { onayMetni?: unknown };
  try {
    body = (await req.json()) as { onayMetni?: unknown };
  } catch {
    return jsonYanit(400, {
      ok: false,
      hata: 'Geçersiz istek gövdesi.',
    });
  }

  const hamOnay = typeof body?.onayMetni === 'string' ? body.onayMetni.trim() : '';
  const temizOnay = hamOnay.toLocaleUpperCase('tr-TR');
  if (temizOnay !== 'SİL' && temizOnay !== 'SIL') {
    return jsonYanit(400, {
      ok: false,
      hata: 'Hesap silme onayı için SİL yazmalısınız.',
    });
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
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

  const { data: userData, error: authHata } = await userClient.auth.getUser();
  if (authHata || !userData?.user?.id) {
    return jsonYanit(401, {
      ok: false,
      hata: 'Oturum doğrulanamadı veya süresi dolmuş.',
    });
  }

  const { data: rpcData, error: rpcHata } = await userClient.rpc('hesabimi_sil', {
    p_onay_metni: hamOnay,
  });

  if (rpcHata) {
    return jsonYanit(400, {
      ok: false,
      hata: rpcHata.message || 'Profil anonimleştirme adımı tamamlanamadı.',
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { error: deleteHata } = await adminClient.auth.admin.deleteUser(userData.user.id);
  if (deleteHata) {
    return jsonYanit(500, {
      ok: false,
      hata: 'Profil anonimleştirildi ancak kimlik kaydı silinemedi: ' + deleteHata.message,
    });
  }

  const silinenKullaniciId =
    rpcData && typeof rpcData === 'object' && 'silinen_kullanici_id' in rpcData
      ? (rpcData as { silinen_kullanici_id?: string }).silinen_kullanici_id ?? null
      : null;

  return jsonYanit(200, {
    ok: true,
    silinen_auth_user_id: userData.user.id,
    silinen_kullanici_id: silinenKullaniciId,
    mesaj: 'Hesabınız ve kimlik kaydınız kalıcı olarak silindi.',
  });
});
