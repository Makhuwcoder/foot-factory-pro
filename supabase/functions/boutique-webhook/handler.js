// Stripe confirme le paiement → la commande part chez le fournisseur → le client reçoit sa confirmation.
import { outils, signatureValide, esc, eur, SITE } from '../_shared/outils.js';
import { envoyer } from '../_shared/envoi.js';
const ok = () => new Response('ok');
export async function handle(req, env, http) {
  const corps = await req.text();
  if (!await signatureValide(corps, req.headers.get('stripe-signature'), env('STRIPE_BOUTIQUE_WEBHOOK_SECRET'))) return new Response('signature', { status: 400 });
  const ev = JSON.parse(corps), s = ev.data.object, id = (s.metadata || {}).boutique;
  if (!id) return ok(); // paiement d'un club ou d'une séance : traité ailleurs
  const { db, mail } = outils(env, http);
  if (ev.type === 'checkout.session.expired') { await db(`shop_orders?id=eq.${id}&statut=eq.attente`, { method: 'PATCH', body: { statut: 'annulee' } }); return ok(); }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) || s.payment_status !== 'paid') return ok();
  const liv = (s.collected_information || {}).shipping_details || s.shipping_details || {}, cd = s.customer_details || {};
  const client = { nom: liv.name || cd.name, tel: cd.phone || null, adresse: liv.address || null };
  // Passage attente → payée une seule fois, même si Stripe répète le message.
  const maj = await db(`shop_orders?id=eq.${id}&statut=eq.attente`, { method: 'PATCH', body: { statut: 'payee', paye_le: new Date().toISOString(), email: cd.email, client } });
  const order = maj[0] || (await db(`shop_orders?id=eq.${id}`))[0];
  if (!order || order.statut !== 'payee') return ok();
  const noms = [...new Set(order.lignes.map(l => l.fournisseur))];
  await db('shop_envois?on_conflict=order_id,fournisseur', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: noms.map(f => ({ order_id: id, fournisseur: f })) });
  await envoyer(order, env, http);
  if (maj.length && order.email) await mail(order.email, `Votre commande ${order.ref} est confirmée`, `<h1 style="font-size:22px">Merci pour votre commande</h1><p>Référence : <b>${order.ref}</b></p><ul>${order.lignes.map(l => `<li>${l.qte} × ${esc(l.nom)} ${esc(l.variante)} : ${eur(l.prix_cents * l.qte)}</li>`).join('')}</ul><p>Livraison : ${eur(order.port_cents)}<br><b>Total payé : ${eur(order.total_cents)}</b></p><p>Vous recevrez le lien de suivi dès l'expédition.</p><p>Vous avez 14 jours après réception pour changer d'avis, sauf pour un article personnalisé : <a href="${SITE}/shop/retractation.html?ref=${order.ref}">renoncer au contrat ici</a>.</p><p><a href="${SITE}/ffp-legal.html">Conditions générales de vente</a></p>`);
  return ok();
}
