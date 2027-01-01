// Panier → page de paiement Stripe. Les prix viennent toujours de la base, jamais du navigateur.
import { outils, json, cors, SITE } from '../_shared/outils.js';
const LANGUES = { fr: 'fr', en: 'en', es: 'es', it: 'it', zh: 'zh', ar: 'auto' };
export async function handle(req, env, http) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'methode' });
  const { db, stripe } = outils(env, http);
  let b; try { b = await req.json(); } catch { return json(req, 400, { error: 'panier' }); }
  const qte = new Map();
  for (const i of Array.isArray(b.articles) ? b.articles.slice(0, 40) : []) { const q = Number(i && i.qte); if (!i || !/^[0-9a-f-]{36}$/i.test(i.id) || !Number.isInteger(q) || q < 1) return json(req, 400, { error: 'panier' }); qte.set(i.id, (qte.get(i.id) || 0) + q); }
  if (!qte.size || qte.size > 20 || [...qte.values()].some(q => q > 20)) return json(req, 400, { error: 'panier' });
  if (b.cgv !== true) return json(req, 400, { error: 'cgv' });
  try {
    const [s] = await db('shop_settings?select=*&id=eq.1');
    if (!s.ouverte) return json(req, 409, { error: 'fermee' });
    const art = await db('shop_articles?actif=eq.true&id=in.(' + [...qte.keys()].join(',') + ')');
    if (art.length !== qte.size) return json(req, 409, { error: 'indisponible' });
    const lignes = art.map(a => ({ id: a.id, nom: a.nom, variante: a.variante, qte: qte.get(a.id), prix_cents: a.prix_cents, cout_cents: a.cout_cents, port_cents: a.port_cents, fournisseur: a.fournisseur, fournisseur_ref: a.fournisseur_ref, personnalise: a.personnalise }));
    const sous = lignes.reduce((t, l) => t + l.prix_cents * l.qte, 0), port = s.franco_cents && sous >= s.franco_cents ? 0 : s.port_cents;
    const ref = 'OS-' + [...crypto.getRandomValues(new Uint8Array(8))].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
    const [o] = await db('shop_orders', { method: 'POST', body: { ref, lignes, port_cents: port, total_cents: sous + port, langue: LANGUES[b.langue] ? b.langue : 'fr' } });
    const p = await stripe('checkout/sessions', {
      mode: 'payment', locale: LANGUES[o.langue], client_reference_id: o.id, metadata: { boutique: o.id, ref }, payment_intent_data: { metadata: { boutique: o.id, ref }, description: 'One Sport Shop ' + ref },
      line_items: lignes.map(l => ({ quantity: l.qte, price_data: { currency: 'eur', unit_amount: l.prix_cents, product_data: { name: l.nom + (l.variante ? ', ' + l.variante : '') } } })),
      shipping_address_collection: { allowed_countries: ['FR'] }, phone_number_collection: { enabled: true },
      shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', display_name: 'Livraison en France', fixed_amount: { amount: port, currency: 'eur' } } }],
      success_url: SITE + '/shop/?commande=' + ref, cancel_url: SITE + '/shop/?panier=1' }, 'boutique-' + o.id);
    await db('shop_orders?id=eq.' + o.id, { method: 'PATCH', body: { stripe_session: p.id } });
    return json(req, 200, { url: p.url });
  } catch (e) { console.error(e); return json(req, 502, { error: 'service' }); }
}
