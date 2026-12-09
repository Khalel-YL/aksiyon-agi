// Paket 20B: WhatsApp ve paylasimlarda tiklanabilir HTTPS -> aksiyonagi:// davet yonlendiricisi
Deno.serve((req: Request) => {
  const url = new URL(req.url);
  const hamTip = (url.searchParams.get('tip') ?? 'kisi').trim().toLowerCase();
  const hamKod = (url.searchParams.get('kod') ?? '').trim().toUpperCase();

  if (!/^[A-Z0-9-]{4,32}$/.test(hamKod)) {
    return new Response('Gecersiz davet kodu.', {
      status: 400,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  const yol = hamTip === 'panel' ? 'panel-davet' : 'kisi-davet';
  const hedef = `aksiyonagi://${yol}/${encodeURIComponent(hamKod)}`;

  return new Response(null, {
    status: 302,
    headers: {
      Location: hedef,
      'Cache-Control': 'no-store',
    },
  });
});
