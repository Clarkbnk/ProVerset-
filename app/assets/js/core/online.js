/* Comptes, invitations et lecture synchronisée. */
(function (PV) {
  'use strict';
  // Les sessions de l'ancien serveur mobile et celles du Web ne sont jamais interchangeables.
  const mobile=window.PV_NATIVE?.apiEndpoint;
  const cloud='https://jdqresncfotjhupvpiud.supabase.co/functions/v1/proversets';
  const dual=mobile==='https://jyo.mars-hitech.com/pv-api/';
  const original='pv.online.account';
  let legacy=false;
  if(dual)try{
    const space=localStorage.getItem('pv.space');
    legacy=space==='mobile'||(!space&&!!localStorage.getItem(original));
  }catch{}
  const endpoint=dual&&!legacy?cloud:mobile||cloud;
  const key=dual&&!legacy?'pv.online.web':original;
  function switchSpace(space){
    if(!dual)return;
    localStorage.setItem('pv.space',space);
    location.reload();
  }
  let account = null;
  try { account = JSON.parse(localStorage.getItem(key)); } catch {}

  function setAccount(value) {
    account = value;
    try {
      if (value) {
        localStorage.setItem(key, JSON.stringify(value));
        if(value.pseudo)localStorage.setItem('pv.lastPseudo',value.pseudo);
        localStorage.removeItem('pv.guest');
      }
      else localStorage.removeItem(key);
    } catch {}
  }

  async function api(action, input = {}) {
    let response;
    const token = account?.token;
    try {
      response = await fetch(endpoint, { method: 'POST', signal: AbortSignal.timeout(14000), headers: {
        'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {})
      }, body: JSON.stringify({ action, input }) });
    } catch { throw Error('Connexion indisponible. Réessayez.'); }
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 && result.code === 'AUTH' && token === account?.token) setAccount(null);
    if (!response.ok || result.error) throw Error(result.error || 'Service indisponible.');
    return result;
  }

  function premium() { return account && Date.parse(account.premiumUntil) > Date.now(); }

  async function authenticate(action, input) {
    return accept(await api(action,input));
  }
  async function accept({recovery,...identity}) {
    if(!identity.token||!identity.id)throw Error('Connexion non validée.');
    setAccount(identity);
    await PV.passes?.refresh().catch(()=>{});
    return recovery;
  }

  async function refresh() {
    if (!account) return;
    const token = account.token;
    const identity = await api('me');
    if (account?.token === token) setAccount({ ...identity, token });
  }

  function boot() {
    PV.passes?.refresh().catch(()=>{});
    refresh().catch(() => {});
    PV.store.subscribe((state, reason) => {
      if (!account || PV.store.isDemo()) return;
      let event;
      if (reason === 'learning') {
        const item = state.events.at(-1);
        if (item?.type === 'learning') event = { id: item.id, kind: 'practice', reference: item.passageId };
      } else if (reason === 'session') {
        const item = state.sessions.at(-1);
        if (item) event = { id: item.id, kind: 'session' };
      } else if (reason === 'activity') {
        const item = state.activities.at(-1);
        if (item?.kind === 'apprentissage') event = { id: item.id, kind: 'session' };
      } else if (reason === 'attempt') {
        const item = state.attempts.at(-1);
        if (item) event = { id: item.id, kind: 'practice', reference: item.passageId };
      } else if (reason === 'evidence') {
        const item = state.evidences?.at(-1);
        if (item?.id && PV.mastery.isMastered(item.passageId)) event = { id: item.id + ':mastered', kind: 'mastered', reference: item.passageId };
      }
      if (event?.id) activity(event);
    });
    window.addEventListener('online', flushActivity);
    flushActivity();
  }

  let flushing = false;
  function pendingKey(id) { return 'pv.online.pending.' + id; }
  function pending(id) {
    try { return JSON.parse(localStorage.getItem(pendingKey(id)) || '[]'); } catch { return []; }
  }
  function activity(event) {
    if (!account) return;
    try {
      localStorage.setItem(pendingKey(account.id), JSON.stringify(pending(account.id).concat(event).slice(-250)));
    } catch { return; }
    flushActivity();
  }
  async function flushActivity() {
    if (flushing || !account) return;
    const { id } = account;
    flushing = true;
    try {
      let events;
      while (account?.id === id && (events = pending(id).slice(0, 50)).length) {
        await api('activity', { events });
        const sent = new Set(events.map(event => event.id));
        localStorage.setItem(pendingKey(id), JSON.stringify(pending(id).filter(event => !sent.has(event.id))));
      }
    } catch {} finally { flushing = false; }
  }

  PV.online = { dual,legacy,switchSpace,api, authenticate, accept, refresh, premium, boot, activity, flushActivity,
    get account() { return account; },
    async signout() { await api('signout'); setAccount(null); },
    async deleteAccount(password) {
      const id = account?.id;
      await api('delete_account', { password });
      try { localStorage.removeItem('pv.lastPseudo'); if (id) localStorage.removeItem(pendingKey(id)); localStorage.removeItem('pv.subscription.'+id); localStorage.removeItem('pv.daily.'+id); } catch {}
      setAccount(null);
    }
  };
})(window.PV);
