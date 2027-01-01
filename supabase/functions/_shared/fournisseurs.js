// Un connecteur par fournisseur. Pour en ajouter un : même signature, puis l'ajouter à la contrainte SQL.
// commander() renvoie { statut, fournisseur_id }. La référence One Sport sert d'identifiant externe contre les doublons.
const entetes = env => ({ Authorization: 'Bearer ' + env('PRINTFUL_TOKEN'), 'Content-Type': 'application/json', ...(env('PRINTFUL_STORE_ID') ? { 'X-PF-Store-Id': env('PRINTFUL_STORE_ID') } : {}) });

export async function printfulCommande(env, http, id) {
  const r = await http('https://api.printful.com/orders/' + encodeURIComponent(id), { headers: entetes(env) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('Printful ' + r.status + ' ' + ((j.error || {}).message || '')), { status: r.status });
  return j.result;
}

export const FOURNISSEURS = {
  // Commande passée à la main chez un grossiste : l'équipe reçoit l'adresse et les articles par e-mail.
  manuel: { async commander() { return { statut: 'a_valider' }; } },
  printful: {
    async commander({ env, http, order, lignes, auto }) {
      const externe = '@' + order.ref;
      try { const deja = await printfulCommande(env, http, externe); return { statut: deja.status === 'draft' ? 'a_valider' : 'commande', fournisseur_id: String(deja.id) }; } catch (e) { if (e.status !== 404) throw e; }
      const a = order.client.adresse;
      const r = await http('https://api.printful.com/orders' + (auto ? '?confirm=1' : ''), { method: 'POST', headers: entetes(env), body: JSON.stringify({
        external_id: order.ref, shipping: 'STANDARD',
        recipient: { name: order.client.nom, address1: a.line1, address2: a.line2 || undefined, city: a.city, zip: a.postal_code, country_code: a.country, email: order.email, phone: order.client.tel || undefined },
        items: lignes.map(l => ({ external_variant_id: l.fournisseur_ref, quantity: l.qte, retail_price: (l.prix_cents / 100).toFixed(2) })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error('Printful ' + r.status + ' ' + ((j.error || {}).message || ''));
      return { statut: auto ? 'commande' : 'a_valider', fournisseur_id: String(j.result.id) };
    }
  }
};
