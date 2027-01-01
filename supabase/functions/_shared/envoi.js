// Transmet aux fournisseurs tout ce qui est encore « a_envoyer » pour une commande payée.
import { outils, esc, eur } from './outils.js';
import { FOURNISSEURS } from './fournisseurs.js';
export async function envoyer(order, env, http) {
  const { db, alerte } = outils(env, http);
  const [reg] = await db('shop_settings?select=printful_auto&id=eq.1');
  for (const e of await db(`shop_envois?order_id=eq.${order.id}&statut=eq.a_envoyer`)) {
    const lignes = order.lignes.filter(l => l.fournisseur === e.fournisseur);
    const detail = `<ul>${lignes.map(l => `<li>${l.qte} × ${esc(l.nom)} ${esc(l.variante)} ${l.fournisseur_ref ? '(réf. ' + esc(l.fournisseur_ref) + ')' : ''}</li>`).join('')}</ul>`;
    try {
      if (!order.client.adresse) throw new Error('adresse de livraison absente');
      const r = await FOURNISSEURS[e.fournisseur].commander({ env, http, order, lignes, auto: reg.printful_auto });
      await db('shop_envois?id=eq.' + e.id, { method: 'PATCH', body: { ...r, maj: new Date().toISOString() } });
      if (r.statut === 'a_valider') { const a = order.client.adresse; await alerte(`Commande ${order.ref} à passer (${e.fournisseur})`, `<p>Paiement reçu : ${eur(order.total_cents)}.</p>${detail}<p>${esc(order.client.nom)}<br>${esc(a.line1)} ${esc(a.line2)}<br>${esc(a.postal_code)} ${esc(a.city)}<br>${esc(order.client.tel)}</p>`); }
    } catch (x) {
      console.error(x);
      await db('shop_envois?id=eq.' + e.id, { method: 'PATCH', body: { statut: 'erreur', erreur: String(x.message).slice(0, 300), maj: new Date().toISOString() } });
      await alerte(`Commande ${order.ref} : le fournisseur a refusé`, `<p>Le client a payé ${eur(order.total_cents)}, mais ${esc(e.fournisseur)} a répondu : ${esc(x.message)}</p>${detail}<p>À reprendre dans l'administration de la boutique.</p>`);
    }
  }
}
