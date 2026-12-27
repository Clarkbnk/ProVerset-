const site = 'https://pro-versets-plus-chi.vercel.app';
const api = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_dispatch_v2';
const accessApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_access';
const passApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_subscription';
const passActions = new Set(['pass_status','pass_order','pass_lookup','pass_confirm','pass_preview','pass_redeem','pass_plan','pass_plan_save']);
const giftApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_gifts';
const giftActions = new Set(['gift_order','gift_grant','gift_list','gift_preview','gift_lookup','gift_confirm','gift_cancel','gift_replace','gift_sent','gift_redeem','gift_thanks']);
const identityApi = Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/pv_identity';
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
  const allowed = [site,'https://pro-versets-plus.vercel.app','https://pro-versets-plus-bnk.vercel.app','https://bnk-five.vercel.app'].includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost):\d{4,5}$/.test(origin);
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
    // L’identité provient uniquement de l’échange PKCE auprès du projet, jamais du navigateur.
    if (action==='oauth_exchange' || action==='oauth_finish') {
      const finish=action==='oauth_finish';
      let data: Record<string, unknown> = {ticket: input?.ticket,pseudo: input?.pseudo};
      if(!finish) {
        if(!/^[A-Za-z0-9._~-]{43,128}$/.test(input?.verifier||'') || !/^[a-zA-Z0-9._-]{12,512}$/.test(input?.code||''))return response({error:'Code de connexion incorrect.'},400);
        const auth = Deno.env.get('SUPABASE_URL')+'/auth/v1';
        const authKey=Deno.env.get('SUPABASE_ANON_KEY')||serviceKey;
        const exchange=await fetch(auth+'/token?grant_type=pkce',{method:'POST',signal:AbortSignal.timeout(12000),
          headers:{apikey:authKey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:input.code,code_verifier:input.verifier})});
        if(!exchange.ok)return response({error:'Connexion expirée ou annulée. Réessaie.'},400);
        const {user,access_token}=await exchange.json();
        const provider=input.provider;
        if(!['google','apple'].includes(provider)||!user?.id||!user.identities?.some((v:{provider:string})=>v.provider===provider)){
          return response({error:'Identité non confirmée.'},403);
        }
        data={subject:user.id,link:input.link===true};
        // Seule la session ProVersets+ est conservée.
        await fetch(auth+'/logout?scope=local',{method:'POST',signal:AbortSignal.timeout(3500),
          headers:{apikey:authKey,Authorization:'Bearer '+access_token}}).catch(()=>{});
      }
      const result=await fetch(identityApi,{method:'POST',signal:AbortSignal.timeout(12000),
        headers:{'Content-Type':'application/json',apikey:serviceKey,Authorization:'Bearer '+serviceKey},
        body:JSON.stringify({action:finish?'finish':'exchange',input:data,session_token:token})});
      if(!result.ok)return response({error:'Service de connexion indisponible.'},503);
      return response(await result.json());
    }
    const isGift = giftActions.has(action);
    const isPass = passActions.has(action);
    const isAccess = accessActions.has(action) || isPass || isGift;
    const isKids = kidsActions.has(action);
    const isModeration = moderationActions.has(action);
    if ((!actions.has(action) && !isAccess && !isKids && !isModeration) || !input || typeof input !== 'object' || Array.isArray(input)) return response({ error: 'Action inconnue.' }, 400);
    const address = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    const level = action==='create' && input.kind==='challenge' ? 1 :
      (action==='create' && input.kind==='group') || ['goal','group','kids_create'].includes(action) ? 2 : 0;
    if (level) {
      const check = await fetch(passApi, {method:'POST',signal:AbortSignal.timeout(10000),
        headers:{'Content-Type':'application/json',apikey:serviceKey,Authorization:'Bearer '+serviceKey},
        body:JSON.stringify({action:'pass_guard',input:{level,operation:action,id:input.id},session_token:token})});
      if (!check.ok) return response({error:'Vérification du pass indisponible.'},503);
      const permission=await check.json();
      if(!permission.ok) return response(permission,permission.code==='AUTH'?401:403);
    }
    const rpc = await fetch(isModeration ? moderationApi : isKids ? kidsApi : isGift ? giftApi : isPass ? passApi : isAccess ? accessApi : api, { method: 'POST', signal: AbortSignal.timeout(10000), headers: {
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
