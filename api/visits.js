const noCache = { 'Cache-Control': 'no-store' };
const visitorId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const visitorKey = 'aarsh-event-horizon:visitors';
// Correct the inflated production total while keeping all browser IDs for deduplication.
const productionCountOffset = 23_870;

async function countVisitors(id) {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!endpoint || !token) throw new Error('Visitor storage is unconfigured');

  const commands = [['SCARD', visitorKey]];
  if (id) commands.unshift(['SADD', visitorKey, id]);
  const response = await fetch(endpoint.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4500)
  });
  if (!response.ok) throw new Error('Visitor storage returned an error');
  const results = await response.json();
  const total = results.at(-1)?.result;
  if (results.length !== commands.length || results.some(item => item.error)
      || !Number.isSafeInteger(total) || total < 0) {
    throw new Error('Visitor storage returned an invalid result');
  }
  return process.env.VERCEL_ENV === 'production' ? Math.max(0, total - productionCountOffset) : total;
}

export default {
  async fetch(request) {
    let id;
    if (request.method === 'POST') {
      if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
        return new Response(null, { status: 415, headers: noCache });
      }
      const body = await request.text();
      if (body.length > 100) return new Response(null, { status: 413, headers: noCache });
      try { id = JSON.parse(body)?.id; } catch {
        return new Response(null, { status: 400, headers: noCache });
      }
      if (typeof id !== 'string' || !visitorId.test(id)) {
        return new Response(null, { status: 400, headers: noCache });
      }
      id = id.toLowerCase();
    } else if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { ...noCache, Allow: 'GET, POST' } });
    }

    try {
      return Response.json({ total: await countVisitors(id) }, { headers: noCache });
    } catch {
      return Response.json({ error: 'Visitor count unavailable' }, { status: 503, headers: noCache });
    }
  }
};
