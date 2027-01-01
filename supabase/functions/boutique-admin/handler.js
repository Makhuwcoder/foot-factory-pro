// Réservé au superadmin : relancer un fournisseur, ou saisir le suivi d'un colis commandé à la main.
import { outils, json, cors, esc } from '../_shared/outils.js';
import { envoyer } from '../_shared/envoi.js';
export async function handle(req, env, http) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  const { db, mail } = outils(env, http);
  try {
    const u = await http(env('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: req.headers.get('authorization') || '' } });
    const moi = u.ok ? await u.json() : null;
    const [p] = moi && moi.id ? await db('profiles?select=role&id=eq.' + moi.id) : [];
    if (!p || p.role !== 'superadmin') return json(req, 403, { error: 'acces' });
    const b = await req.json(); if (!/^[0-9a-f-]{36}$/i.test(b.envoi || '')) return json(req, 400, { error: 'envoi' });
    const [e] = await db('shop_envois?id=eq.' + b.envoi), [o] = e ? await db('shop_orders?id=eq.' + e.order_id) : [];
    if (!o || o.statut !== 'payee') return json(req, 409, { error: 'commande' });
    if (b.action === 'relancer') {
      if (e.statut !== 'erreur') return json(req, 409, { error: 'statut' });
      await db('shop_envois?id=eq.' + e.id, { method: 'PATCH', body: { statut: 'a_envoyer', erreur: null } });
      await envoyer(o, env, http);
    } else if (b.action === 'suivi') {
      if (!/^https:\/\/\S+$/.test(b.suivi_url || '') || !b.transporteur) return json(req, 400, { error: 'suivi' });
      await db('shop_envois?id=eq.' + e.id, { method: 'PATCH', body: { statut: 'expedie', erreur: null, transporteur: String(b.transporteur).slice(0, 60), suivi_url: b.suivi_url, maj: new Date().toISOString() } });
      if (o.email) await mail(o.email, `Votre commande ${o.ref} est expédiée`, `<p>Votre colis est en route avec ${esc(b.transporteur)}.</p><p><a href="${esc(b.suivi_url)}">Suivre mon colis</a></p>`);
    } else return json(req, 400, { error: 'action' });
    return json(req, 200, (await db('shop_envois?id=eq.' + e.id))[0]);
  } catch (x) { console.error(x); return json(req, 502, { error: 'service' }); }
}
