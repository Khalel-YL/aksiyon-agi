import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json; charset=utf-8",
};

function jsonYanit(durum: number, govde: Record<string, unknown>) {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: CORS_HEADERS,
  });
}

function telefonKanonik(ham: unknown): string {
  const rakamlar = String(ham ?? "").replace(/\D/g, "");
  if (rakamlar.length === 10 && rakamlar.startsWith("5")) {
    return "90" + rakamlar;
  }
  if (rakamlar.length === 11 && rakamlar.startsWith("0")) {
    return "9" + rakamlar;
  }
  if (rakamlar.length < 10) return "";
  return rakamlar;
}

const TR_HARF_HARITASI: Record<string, string> = {
  "İ": "i",
  "I": "i",
  "ı": "i",
  "Ş": "s",
  "ş": "s",
  "Ğ": "g",
  "ğ": "g",
  "Ü": "u",
  "ü": "u",
  "Ö": "o",
  "ö": "o",
  "Ç": "c",
  "ç": "c",
};

function etiketKanonik(ham: unknown): string {
  const metin = String(ham ?? "");
  let donusmus = "";
  for (const ch of metin) {
    donusmus += TR_HARF_HARITASI[ch] ?? ch;
  }
  return donusmus.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function portalHashHesapla(
  portalKodu: string,
  tel: string,
  etiket: string,
): Promise<string> {
  const girdi = `${portalKodu.toUpperCase()}|${tel}|${etiket}`;
  const bytes = new TextEncoder().encode(girdi);
  const ozet = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(ozet))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function istemciIpAl(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const ilk = xff.split(",")[0]?.trim();
    if (ilk) return ilk;
  }
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "bilinmeyen-ip";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonYanit(500, { error: "Sunucu yapılandırması eksik." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === "GET") {
    const url = new URL(req.url);
    const portalKodu = (url.searchParams.get("p") ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8,24}$/.test(portalKodu)) {
      return jsonYanit(400, { error: "Geçersiz portal kodu." });
    }

    const { data: panel, error } = await admin
      .from("paneller")
      .select("ad, etiket_basligi, tip")
      .eq("portal_kodu", portalKodu)
      .eq("aktif_mi", true)
      .maybeSingle();

    if (error || !panel) {
      return jsonYanit(404, { error: "Portal bulunamadı veya aktif değil." });
    }

    return jsonYanit(200, {
      panel: {
        ad: panel.ad,
        etiket_basligi: panel.etiket_basligi ?? null,
        tip: panel.tip,
      },
    });
  }

  if (req.method === "POST") {
    let govde: Record<string, unknown>;
    try {
      govde = await req.json();
    } catch {
      return jsonYanit(400, { error: "Geçersiz istek gövdesi." });
    }

    const portalKodu = String(govde.portal_kodu ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8,24}$/.test(portalKodu)) {
      return jsonYanit(400, { error: "Geçersiz portal kodu." });
    }

    const ip = istemciIpAl(req);
    const rateAnahtar = `${ip}:${portalKodu}`;
    const onBesDkOnce = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const { count: hataliSayisi, error: sayacErr } = await admin
      .from("portal_deneme_gunlugu")
      .select("id", { count: "exact", head: true })
      .eq("anahtar", rateAnahtar)
      .eq("basarili", false)
      .gte("olusturulma_tarihi", onBesDkOnce);

    if (!sayacErr && (hataliSayisi ?? 0) >= 5) {
      return jsonYanit(429, {
        error: "Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin.",
      });
    }

    const tel = telefonKanonik(govde.telefon);
    const etiket = etiketKanonik(govde.etiket);

    if (!tel || !etiket) {
      await admin
        .from("portal_deneme_gunlugu")
        .insert({ anahtar: rateAnahtar, basarili: false });
      return jsonYanit(404, {
        error: "Girilen bilgilerle eşleşen aktif kayıt bulunamadı.",
      });
    }

    const { data: panel } = await admin
      .from("paneller")
      .select("id, ad, etiket_basligi, tip")
      .eq("portal_kodu", portalKodu)
      .eq("aktif_mi", true)
      .maybeSingle();

    if (!panel) {
      await admin
        .from("portal_deneme_gunlugu")
        .insert({ anahtar: rateAnahtar, basarili: false });
      return jsonYanit(404, {
        error: "Girilen bilgilerle eşleşen aktif kayıt bulunamadı.",
      });
    }

    const portalHash = await portalHashHesapla(portalKodu, tel, etiket);

    const { data: kartlar, error: kartErr } = await admin
      .from("kartlar")
      .select(
        "baslik, tutar, para_birimi, vade_tarihi, durum, misafir_durum, misafir_erisim_kodu, olusturulma_tarihi",
      )
      .eq("panel_id", panel.id)
      .eq("misafir_portal_aktif", true)
      .eq("misafir_portal_hash", portalHash)
      .not("durum", "in", "(gecersiz_kilindi,arsivlendi)")
      .order("olusturulma_tarihi", { ascending: false })
      .limit(20);

    if (kartErr || !kartlar || kartlar.length === 0) {
      await admin
        .from("portal_deneme_gunlugu")
        .insert({ anahtar: rateAnahtar, basarili: false });
      return jsonYanit(404, {
        error: "Girilen bilgilerle eşleşen aktif kayıt bulunamadı.",
      });
    }

    await admin
      .from("portal_deneme_gunlugu")
      .insert({ anahtar: rateAnahtar, basarili: true });

    // 24 saatten eski deneme kayıtlarını sessizce temizle
    const yirmiDortSaatOnce = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    admin
      .from("portal_deneme_gunlugu")
      .delete()
      .lt("olusturulma_tarihi", yirmiDortSaatOnce)
      .then(() => {})
      .catch(() => {});

    return jsonYanit(200, {
      panel: {
        ad: panel.ad,
        etiket_basligi: panel.etiket_basligi ?? null,
        tip: panel.tip,
      },
      kartlar,
    });
  }

  return jsonYanit(405, { error: "Yalnızca GET ve POST desteklenir." });
});
