const site = 'https://pro-versets-plus-chi.vercel.app';
const api = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_dispatch_v2';
const accessApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_access';
const kidsApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_kids';
const moderationApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_moderation';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const actions = new Set(['signup','signin','recover','me','signout','create','list','preview','join','close','revoke',
  'thanks','leave','remove','activity','personal','group','goal','reader_get','reader_save','challenge','answer','reschedule']);
const accessActions = new Set(['access_manager','access_issue','access_preview','access_redeem']);
const kidsActions = new Set(['kids_create','kids_view','kids_join','kids_answer']);
const moderationActions = new Set(['delete_account','report','reports_list','report_resolve']);

Deno.serve(async request => {
  const origin = request.headers.get('origin') || '';
  const allowed = origin === site || /^http:\/\/(127\.0\.0\.1|localhost):\d{4,5}$/.test(origin);
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Origin' });
  if (allowed) headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  const response = (data: object, status = 200) => new Response(JSON.stringify(data), { headers, status });
  if (origin && !allowed) return response({ error: 'Origine non autorisée.' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
  if (request.method !== 'POST') return response({ error: 'Utilisez POST.' }, 405);
  try {
    const token = request.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1] || '';
    const text = await request.text();
    if (text.length > 260000) return response({ error: 'Requête trop volumineuse.' }, 413);
    const { action, input = {} } = JSON.parse(text);
    const isAccess = accessActions.has(action);
    const isKids = kidsActions.has(action);
    const isModeration = moderationActions.has(action);
    if ((!actions.has(action) && !isAccess && !isKids && !isModeration) || !input || typeof input !== 'object' || Array.isArray(input)) return response({ error: 'Action inconnue.' }, 400);
    const address = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    const rpc = await fetch(isModeration ? moderationApi : isKids ? kidsApi : isAccess ? accessApi : api, { method: 'POST', signal: AbortSignal.timeout(10000), headers: {
      'Content-Type': 'application/json', apikey: serviceKey, Authorization: 'Bearer ' + serviceKey
    }, body: JSON.stringify(isAccess || isKids ? { action, input, session_token: token } :
      { action, input, session_token: token, request_source: address.slice(0, 64) }) });
    if (!rpc.ok) {
      const problem = await rpc.json().catch(() => ({}));
      console.error('PV database response', rpc.status, problem.code || '-', action);
      return response({ error: 'Le service est temporairement indisponible.' }, 503);
    }
    const result = await rpc.json();
    return response(result, result.code === 'AUTH' ? 401 : result.code === 'FULL' ? 409 : 200);
  } catch (error) {
    console.error('PV request failure', error instanceof Error ? error.name : 'Error');
    return response({ error: 'Impossible de traiter la demande.' }, error instanceof SyntaxError ? 400 : 503);
  }
});
