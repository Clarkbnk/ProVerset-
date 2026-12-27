const origins = new Set(["https://pro-versets-plus-chi.vercel.app","https://pro-versets-plus.vercel.app","https://pro-versets-plus-bnk.vercel.app","https://bnk-five.vercel.app"]);
const reception = /^#\/(?:cadeau|activation|pass)\/[a-f0-9]{64}$/i;

// Le secret reste dans le fragment et ne figure ni dans les requêtes HTTP ni dans les journaux Vercel.
export function hashFromLink(url: string | null | undefined): string | null {
  if (!url) return null;
  const scheme = url.match(/^proversets:\/\/\/?(.*)$/i);
  if (scheme) {
    const hash = '#/' + scheme[1].replace(/^#?\/?/, '');
    return reception.test(hash) || /^#\/lien\/[a-z0-9_-]+$/i.test(hash) ? hash : null;
  }
  try {
    const link = new URL(url);
    if (!origins.has(link.origin) || link.username || link.password) return null;
    if (link.pathname === '/recevoir') return reception.test(link.hash) ? link.hash : null;
    if (link.pathname === '/' || link.pathname === '/index.html') return link.hash || null;
  } catch { return null; }
  return null;
}
