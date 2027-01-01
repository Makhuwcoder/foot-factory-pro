// Parcours complet sur une vraie base Postgres locale, avec Stripe, Printful et l'e-mail simulés.
// PGURL=postgres://… node --test supabase/tests/boutique.test.mjs (base vide, jetable)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createHmac } from 'node:crypto'; import { createRequire } from 'node:module';
const pg = createRequire(process.env.PGMOD || import.meta.url)('pg'), c = new pg.Client(process.env.PGURL); await c.connect();
const F = n => import(`../functions/boutique-${n}/handler.js`).then(m => m.handle);
const H = Object.fromEntries(await Promise.all(['paiement', 'webhook', 'fournisseur', 'retractation', 'admin'].map(async n => [n, await F(n)])));
const E = { SUPABASE_URL: 'https://base', SUPABASE_SERVICE_ROLE_KEY: 'k', STRIPE_SECRET_KEY: 'sk', STRIPE_BOUTIQUE_WEBHOOK_SECRET: 'wh', RESEND_API_KEY: 'r', PRINTFUL_TOKEN: 'pf', PRINTFUL_WEBHOOK_TOKEN: 'jeton' }, env = k => E[k];
const ADMIN = '00000000-0000-0000-0000-000000000001', CLUB = '00000000-0000-0000-0000-000000000002';
await c.query(`do $$ begin create role anon; create role authenticated; create role service_role; exception when others then null; end $$; create schema auth; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated, service_role; create table profiles(id uuid primary key, role text); alter table profiles enable row level security; insert into profiles values ('${ADMIN}','superadmin'),('${CLUB}','coach')`);
await c.query(readFileSync(new URL('../migrations/20270101220000_boutique.sql', import.meta.url), 'utf8'));
let mails = [], sessions = [], pf = new Map(), panne = false, pfPost = 0;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
async function rest(u, o) { // petit équivalent de PostgREST pour les requêtes utilisées
  const t = u.pathname.split('/').pop(), v = [], w = [], body = o.body && JSON.parse(o.body); let tail = '', cf = '';
  for (const [k, x] of u.searchParams) { if (k === 'select') continue; if (k === 'order') { tail += ' order by ' + x; continue; } if (k === 'limit') { tail += ' limit ' + +x; continue; } if (k === 'on_conflict') { cf = ` on conflict (${x}) do nothing`; continue; } if (k === 'or') { const m = x.match(/neq\."(.*)"/); v.push(m[1]); w.push(`(suivi_url is null or suivi_url <> $${v.length})`); continue; } const [op, ...r] = x.split('.'), val = r.join('.'); if (op === 'in') { v.push(val.slice(1, -1).split(',')); w.push(`${k}::text = any($${v.length})`); } else { v.push(val); w.push(`${k}::text = $${v.length}`); } }
  const W = w.length ? ' where ' + w.join(' and ') : '', P = x => x !== null && typeof x === 'object' ? JSON.stringify(x) : x; let q;
  if (o.method === 'POST') { const rows = [].concat(body), ks = Object.keys(rows[0]); q = `insert into ${t}(${ks}) values ${rows.map(r => '(' + ks.map(k => (v.push(P(r[k])), '$' + v.length)) + ')')}${cf} returning *`; }
  else if (o.method === 'PATCH') q = `update ${t} set ${Object.keys(body).filter(k => body[k] !== undefined).map(k => (v.push(P(body[k])), `${k}=$${v.length}`))}${W} returning *`; else q = `select * from ${t}${W}${tail}`;
  return J((await c.query(q, v)).rows);
}
const http = async (url, o = {}) => { const u = new URL(url);
  if (u.host === 'base') return u.pathname === '/auth/v1/user' ? (o.headers.Authorization === 'Bearer admin' ? J({ id: ADMIN }) : o.headers.Authorization === 'Bearer coach' ? J({ id: CLUB }) : J({}, 401)) : rest(u, o);
  if (u.host === 'api.stripe.com') { const p = new URLSearchParams(o.body); sessions.push(p); return J({ id: 'cs_' + sessions.length, url: 'https://checkout.stripe.com/x' }); }
  if (u.host === 'api.resend.com') { mails.push(JSON.parse(o.body)); return J({}); }
  if (u.host === 'api.printful.com') { if (panne) return J({ error: { message: 'adresse refusée' } }, 400); if (o.method === 'POST') { pfPost++; const b = JSON.parse(o.body), r = { ...b, id: 900 + pfPost, status: u.searchParams.get('confirm') ? 'pending' : 'draft', shipments: [] }; pf.set('@' + b.external_id, r); return J({ result: r }); } const r = pf.get(decodeURIComponent(u.pathname.split('/').pop())); return r ? J({ result: r }) : J({ error: { message: 'Not found' } }, 404); }
  throw new Error('appel imprévu ' + url); };
const post = (n, body, h = {}, q = '') => H[n](new Request('https://f/' + n + q, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: h }), env, http);
const stripeEv = (o, type = 'checkout.session.completed', secret = 'wh', age = 0) => { const b = JSON.stringify({ type, data: { object: o } }), t = Math.floor(Date.now() / 1000) - age; return post('webhook', b, { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(t + '.' + b).digest('hex')}` }); };
const q = async (s, v) => (await c.query(s, v)).rows, un = async (s, v) => (await q(s, v))[0];
const comme = async (role, uid, s) => { await c.query('begin'); try { await c.query(`set local role ${role}`); await c.query(`select set_config('request.uid', $1, true)`, [uid || '']); return (await c.query(s)).rows; } finally { await c.query('rollback'); } };
const adr = { line1: '1 rue A', line2: null, city: 'Paris', postal_code: '75013', country: 'FR' };
const paye = id => ({ payment_status: 'paid', metadata: { boutique: id }, customer_details: { email: 'Client@Ex.fr', name: 'Ana', phone: '06' }, collected_information: { shipping_details: { name: 'Ana B', address: adr } } });
const [maillot] = await q(`insert into shop_articles(produit,nom,variante,prix_cents,cout_cents,fournisseur,fournisseur_ref,actif) values('p5','Maillot','M',5990,2800,'printful','os-maillot-m',true) returning *`);
const [ballon] = await q(`insert into shop_articles(produit,nom,prix_cents,cout_cents,actif) values('p8','Ballon <b>',2990,1200,true) returning *`);
const [cache] = await q(`insert into shop_articles(produit,nom,prix_cents) values('p3','Masqué',1290) returning *`);
let order;

test('un article sans coût ou sans référence fournisseur ne peut pas être vendu', async () => {
  await assert.rejects(c.query(`update shop_articles set actif=true where id='${cache.id}'`));
  await assert.rejects(c.query(`insert into shop_articles(produit,nom,prix_cents,cout_cents,fournisseur,actif) values('x','x',1,1,'printful',true)`));
});
test('boutique fermée : rien en vente', async () => {
  assert.equal((await post('paiement', { articles: [{ id: maillot.id, qte: 1 }], cgv: true })).status, 409);
  assert.deepEqual((await comme('anon', null, 'select shop_catalogue() c'))[0].c.articles, []);
  await c.query('update shop_settings set ouverte=true, franco_cents=10000');
});
test('le public ne voit ni les coûts, ni les commandes, ni les réglages', async () => {
  const cat = JSON.stringify((await comme('anon', null, 'select shop_catalogue() c'))[0].c); assert.match(cat, /Ma?|p5/); assert.doesNotMatch(cat, /cout|2800|os-maillot|p3/);
  for (const t of ['shop_articles', 'shop_orders', 'shop_envois', 'shop_settings', 'shop_retractations']) { await assert.rejects(comme('anon', null, 'select * from ' + t)); assert.equal((await comme('authenticated', CLUB, 'select * from ' + t)).length, 0); }
  assert.equal((await comme('authenticated', ADMIN, 'select * from shop_articles')).length, 3);
  await assert.rejects(comme('authenticated', CLUB, `insert into shop_articles(produit,nom,prix_cents) values('z','z',1)`));
});
test('paniers refusés', async () => {
  for (const b of [{}, { articles: [], cgv: true }, { articles: [{ id: maillot.id, qte: -1 }], cgv: true }, { articles: [{ id: maillot.id, qte: 1.5 }], cgv: true }, { articles: [{ id: 'x)', qte: 1 }], cgv: true }, { articles: [{ id: maillot.id, qte: 99 }], cgv: true }, { articles: [{ id: maillot.id, qte: 1 }] }]) assert.equal((await post('paiement', b)).status, 400);
  assert.equal((await post('paiement', { articles: [{ id: cache.id, qte: 1 }], cgv: true })).status, 409);
});
test('le prix vient de la base, pas du navigateur', async () => {
  const r = await post('paiement', { articles: [{ id: maillot.id, qte: 1, prix_cents: 1 }, { id: ballon.id, qte: 1 }], cgv: true, langue: 'es' }); assert.equal(r.status, 200);
  const s = sessions.at(-1); assert.deepEqual([s.get('line_items[0][price_data][unit_amount]'), s.get('line_items[1][price_data][unit_amount]')].sort(), ['2990', '5990']); assert.equal(s.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), '490'); assert.equal(s.get('locale'), 'es');
  order = await un('select * from shop_orders'); assert.equal(order.total_cents, 9470); assert.equal(order.statut, 'attente');
  await post('paiement', { articles: [{ id: maillot.id, qte: 2 }], cgv: true }); assert.equal(sessions.at(-1).get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), '0');
});
test('un faux message Stripe est refusé', async () => {
  assert.equal((await stripeEv(paye(order.id), undefined, 'faux')).status, 400); assert.equal((await stripeEv(paye(order.id), undefined, 'wh', 900)).status, 400);
  await stripeEv({ ...paye(order.id), payment_status: 'unpaid' }); await stripeEv({ payment_status: 'paid', metadata: {} }); assert.equal((await un('select statut from shop_orders where id=$1', [order.id])).statut, 'attente'); assert.equal(pfPost, 0);
});
test('paiement : une seule commande fournisseur et une seule confirmation, même si Stripe répète', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await stripeEv(paye(order.id))).status, 200);
  assert.equal(pfPost, 1); const b = pf.get('@' + order.ref); assert.equal(b.items.length, 1); assert.equal(b.items[0].external_variant_id, 'os-maillot-m'); assert.equal(b.recipient.zip, '75013'); assert.equal(b.status, 'draft');
  assert.equal(mails.filter(m => m.to[0] === 'Client@Ex.fr').length, 1); assert.equal(mails.filter(m => /à passer/.test(m.subject)).length, 2); assert.ok(mails.every(m => !m.html.includes('Ballon <b>')));
  assert.deepEqual((await q('select fournisseur,statut from shop_envois order by 1')).map(x => x.fournisseur + ':' + x.statut), ['manuel:a_valider', 'printful:a_valider']);
});
test('panne fournisseur : alerte, puis relance par le superadmin sans doublon', async () => {
  await c.query('update shop_settings set printful_auto=true'); await post('paiement', { articles: [{ id: maillot.id, qte: 1 }], cgv: true }); const o = await un('select * from shop_orders order by created_at desc limit 1');
  panne = true; await stripeEv(paye(o.id)); const e = await un('select * from shop_envois where order_id=$1', [o.id]); assert.equal(e.statut, 'erreur'); assert.match(mails.map(m => m.subject).join(), /refusé/);
  panne = false; for (const h of ['Bearer coach', 'Bearer faux']) assert.equal((await post('admin', { envoi: e.id, action: 'relancer' }, { authorization: h })).status, 403);
  assert.equal((await (await post('admin', { envoi: e.id, action: 'relancer' }, { authorization: 'Bearer admin' })).json()).statut, 'commande'); assert.equal((await post('admin', { envoi: e.id, action: 'relancer' }, { authorization: 'Bearer admin' })).status, 409); assert.equal(pfPost, 2);
});
test('expédition : suivi envoyé une seule fois, jeton obligatoire', async () => {
  const ev = { type: 'package_shipped', data: { order: { external_id: order.ref }, shipment: { tracking_url: 'https://pirate' } } }; assert.equal((await post('fournisseur', ev, {}, '?jeton=non')).status, 403);
  pf.get('@' + order.ref).shipments = [{ carrier: 'Colissimo', tracking_url: 'https://suivi/1' }]; const n = mails.length; await post('fournisseur', ev, {}, '?jeton=jeton'); await post('fournisseur', ev, {}, '?jeton=jeton');
  assert.equal(mails.length, n + 1); assert.match(mails.at(-1).html, /https:\/\/suivi\/1/); assert.equal((await un(`select statut from shop_envois where order_id=$1 and fournisseur='printful'`, [order.id])).statut, 'expedie');
  const m = await un(`select id from shop_envois where order_id=$1 and fournisseur='manuel'`, [order.id]); assert.equal((await post('admin', { envoi: m.id, action: 'suivi', transporteur: 'DHL', suivi_url: 'javascript:1' }, { authorization: 'Bearer admin' })).status, 400); assert.equal((await post('admin', { envoi: m.id, action: 'suivi', transporteur: 'DHL', suivi_url: 'https://dhl/2' }, { authorization: 'Bearer admin' })).status, 200);
});
test('rétractation : accusé daté au client, pas d’e-mail à un inconnu, pas de doublon', async () => {
  const d = { ref: order.ref.toLowerCase(), prenom: 'Ana', nom: 'B', email: 'client@ex.fr' }, n = mails.length; let r = await (await post('retractation', d)).json(); assert.equal(r.accuse, true); assert.ok(r.recue_le); assert.equal(mails.length, n + 2); assert.match(mails[n].html, /heure de Paris/);
  await post('retractation', d); assert.equal(+(await un('select count(*) n from shop_retractations')).n, 1);
  const k = mails.length; r = await (await post('retractation', { ...d, email: 'autre@ex.fr' })).json(); assert.equal(r.accuse, false); assert.ok(mails.slice(k).every(m => m.to[0] === 'contact@onesport.fr')); assert.equal((await post('retractation', { ref: 'x' })).status, 400);
});
test.after(() => c.end());
