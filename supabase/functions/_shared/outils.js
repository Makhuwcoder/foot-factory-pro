// Outils communs aux fonctions de la boutique. Aucune clé ici : tout vient des secrets Supabase.
export const SITE = 'https://www.onesport.fr';
const ORIGINES = [SITE, 'https://onesport.fr'];
export const cors = req => ({ 'Access-Control-Allow-Origin': ORIGINES.includes(req.headers.get('origin')) ? req.headers.get('origin') : SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
export const json = (req, status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const eur = c => (c / 100).toFixed(2).replace('.', ',') + ' €';

export function outils(env, http) {
  const cle = env('SUPABASE_SERVICE_ROLE_KEY');
  async function db(path, { method = 'GET', body, prefer } = {}) {
    const r = await http(env('SUPABASE_URL') + '/rest/v1/' + path, { method, headers: { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json', Prefer: prefer || 'return=representation' }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    if (!r.ok) throw new Error('base ' + r.status + ' ' + t.slice(0, 200));
    return t ? JSON.parse(t) : null;
  }
  async function stripe(path, params, idem) {
    const form = new URLSearchParams();
    const plat = (o, p) => Object.entries(o).forEach(([k, v]) => { const n = p ? `${p}[${k}]` : k; if (v == null) return; if (typeof v === 'object') plat(v, n); else form.append(n, String(v)); });
    plat(params, '');
    const r = await http('https://api.stripe.com/v1/' + path, { method: 'POST', headers: { Authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'Content-Type': 'application/x-www-form-urlencoded', ...(idem ? { 'Idempotency-Key': idem } : {}) }, body: form.toString() });
    const j = await r.json();
    if (!r.ok) throw new Error('stripe ' + r.status + ' ' + ((j.error || {}).message || ''));
    return j;
  }
  // Un e-mail qui échoue ne doit jamais bloquer une commande payée.
  async function mail(to, subject, html) {
    try {
      const r = await http('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env('BOUTIQUE_FROM') || 'One Sport <contact@onesport.fr>', to: [to], reply_to: 'contact@onesport.fr', subject, html: `<div style="font:16px/1.5 Arial,sans-serif;color:#0B1929;max-width:560px">${html}<p style="color:#4B5B6C;font-size:14px">One Sport, Flandre Tech. Une question : contact@onesport.fr</p></div>` }) });
      if (!r.ok) console.error('mail', r.status, (await r.text()).slice(0, 200));
      return r.ok;
    } catch (e) { console.error('mail', e.message); return false; }
  }
  return { db, stripe, mail, alerte: (s, h) => mail(env('BOUTIQUE_ALERTE') || 'contact@onesport.fr', s, h) };
}

// Signature Stripe : HMAC SHA-256 de « horodatage.corps », comparaison à temps constant, 5 minutes de tolérance.
export async function signatureValide(corps, entete, secret, maintenant = Date.now()) {
  const p = (entete || '').split(',').map(x => x.split('=')), t = (p.find(x => x[0] === 't') || [])[1];
  if (!t || !secret || Math.abs(maintenant / 1000 - Number(t)) > 300) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const attendu = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(t + '.' + corps)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return p.filter(x => x[0] === 'v1').some(x => egal(x[1], attendu));
}
export function egal(a, b) { a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
