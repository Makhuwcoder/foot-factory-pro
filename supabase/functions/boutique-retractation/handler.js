// Rétractation en ligne (Code de la consommation, L. 221-21 et D. 221-5) : enregistre la déclaration et en accuse réception.
import { outils, json, cors, esc } from '../_shared/outils.js';
export async function handle(req, env, http) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'methode' });
  const b = await req.json().catch(() => ({})), t = (v, n) => String(v || '').trim().slice(0, n);
  const d = { ref: t(b.ref, 20).toUpperCase(), prenom: t(b.prenom, 80), nom: t(b.nom, 80), email: t(b.email, 200).toLowerCase(), articles: t(b.articles, 500) || null };
  if (!d.ref || !d.prenom || !d.nom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return json(req, 400, { error: 'champs' });
  const { db, mail, alerte } = outils(env, http);
  try {
    const [o] = /^OS-[A-Z2-9]{8}$/.test(d.ref) ? await db('shop_orders?select=id,email&statut=eq.payee&ref=eq.' + d.ref) : [];
    const connu = !!o && (o.email || '').toLowerCase() === d.email;
    const deja = connu ? await db('shop_retractations?order_id=eq.' + o.id + '&order=recue_le&limit=1') : [];
    const r = deja[0] || (await db('shop_retractations', { method: 'POST', body: { ...d, order_id: connu ? o.id : null, statut: connu ? 'recue' : 'a_verifier' } }))[0];
    const quand = new Date(r.recue_le).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' });
    const texte = `<p>Déclaration reçue le <b>${quand}</b> (heure de Paris).</p><p>${esc(r.prenom)} ${esc(r.nom)}, ${esc(r.email)}<br>Commande : ${esc(r.ref)}<br>Articles : ${esc(r.articles || 'toute la commande')}</p><p>« Je vous notifie par la présente ma rétractation du contrat portant sur la vente de ces biens. »</p>`;
    // L'accusé ne part qu'à l'adresse de la commande : ce formulaire ne peut pas servir à écrire à des inconnus.
    const envoye = connu ? await mail(d.email, `Votre rétractation pour la commande ${r.ref}`, `<h1 style="font-size:22px">Accusé de réception</h1>${texte}<p>Nous vous écrivons rapidement pour le retour et le remboursement.</p>`) : false;
    if (!deja.length) await alerte(`Rétractation ${r.ref}${connu ? '' : ' (commande à vérifier)'}`, texte);
    return json(req, 200, { recue_le: r.recue_le, accuse: envoye });
  } catch (e) { console.error(e); return json(req, 502, { error: 'service' }); }
}
