// Printful prévient : colis expédié ou commande en échec. Le message n'est pas signé :
// l'adresse contient un jeton secret, et la commande est relue chez Printful avant toute mise à jour.
import { outils, egal, esc } from '../_shared/outils.js';
import { printfulCommande } from '../_shared/fournisseurs.js';
export async function handle(req, env, http) {
  const jeton = env('PRINTFUL_WEBHOOK_TOKEN');
  if (!jeton || !egal(new URL(req.url).searchParams.get('jeton'), jeton)) return new Response('refus', { status: 403 });
  const ev = await req.json().catch(() => null), ref = ev && ev.data && ev.data.order && ev.data.order.external_id;
  if (!/^OS-[A-Z2-9]{8}$/.test(ref || '')) return new Response('ok');
  const { db, mail, alerte } = outils(env, http);
  const [order] = await db('shop_orders?ref=eq.' + ref); if (!order) return new Response('ok');
  const envoi = `shop_envois?order_id=eq.${order.id}&fournisseur=eq.printful`;
  const vrai = await printfulCommande(env, http, '@' + ref);
  if (ev.type === 'package_shipped') {
    const c = (vrai.shipments || []).filter(x => !x.reshipment).pop() || (vrai.shipments || []).pop(); if (!c) return new Response('ok');
    const url = /^https:\/\//.test(c.tracking_url || '') ? c.tracking_url : null;
    const maj = await db(envoi + '&or=(suivi_url.is.null,suivi_url.neq.' + encodeURIComponent('"' + (url || '') + '"') + ')', { method: 'PATCH', body: { statut: 'expedie', transporteur: c.carrier, suivi_url: url, maj: new Date().toISOString() } });
    if (maj.length && order.email) await mail(order.email, `Votre commande ${ref} est expédiée`, `<p>Votre colis est en route avec ${esc(c.carrier)}.</p>${url ? `<p><a href="${esc(url)}">Suivre mon colis</a></p>` : ''}`);
  } else if (['order_failed', 'order_canceled', 'order_put_hold', 'package_returned'].includes(ev.type)) {
    if (ev.type !== 'package_returned') await db(envoi, { method: 'PATCH', body: { statut: 'erreur', erreur: ev.type + ' ' + String(ev.data.reason || '').slice(0, 250), maj: new Date().toISOString() } });
    await alerte(`Commande ${ref} : ${ev.type}`, `<p>Printful signale un problème : ${esc(ev.data.reason || ev.type)}. État actuel : ${esc(vrai.status)}.</p>`);
  }
  return new Response('ok');
}
