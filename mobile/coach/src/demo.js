// Données fictives, visibles seulement avec ?demo=1. Aucun appel au serveur, aucun paiement.
const at = (d, h, m = 0) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x.toISOString(); };
const plus = (iso, min) => new Date(new Date(iso).getTime() + min * 6e4).toISOString();
const S = (id, coach_id, title, discipline, location_label, lat, lng, price, max = 1) => ({ id, coach_id, title, discipline, location_label, location_lat: lat, location_lng: lng, duration_minutes: 60, min_participants: 1, max_participants: max, price_per_person_cents: price, pricing_tiers: max > 1 ? [{ min: 1, max: 2, price }, { min: 3, max, price: Math.round(price * .7) }] : [] });
const C = [
  { id: 'c1', display_name: 'Coach Exemple A', disciplines: ['Football'], average_rating: 4.8, total_reviews: 12, bio: 'Travail technique, conduite de balle et finition. Séances construites avec le joueur à partir d’un premier bilan.', sport_cv: 'Profil fictif servant à présenter l’application.', academy_academies: { academy_name: 'Academy Exemple' },
    sessions: [S('s1', 'c1', 'Technique individuelle', 'Football', 'Paris 13e', 48.829, 2.362, 4500), S('s2', 'c1', 'Petit groupe', 'Football', 'Paris 13e', 48.823, 2.355, 3000, 6)] },
  { id: 'c2', display_name: 'Coach Exemple B', disciplines: ['Football', 'Préparation physique'], average_rating: 4.6, total_reviews: 7, bio: 'Vitesse, appuis et prévention des blessures pour les jeunes joueurs.', sport_cv: 'Profil fictif servant à présenter l’application.', academy_academies: { academy_name: 'Academy Exemple' },
    sessions: [S('s3', 'c2', 'Vitesse et appuis', 'Préparation physique', 'Paris 19e', 48.888, 2.383, 4000, 4)] },
  { id: 'c3', display_name: 'Coach Exemple C', disciplines: ['Basketball'], average_rating: null, total_reviews: 0, bio: 'Tir, dribble et lecture du jeu, du débutant au joueur de club.', sport_cv: 'Profil fictif servant à présenter l’application.', academy_academies: { academy_name: 'Academy Exemple' },
    sessions: [S('s4', 'c3', 'Atelier tir', 'Basketball', 'Paris 15e', 48.841, 2.3, 3500, 3)] },
  ...[['d', 'Football', 'Gardien de but', 'Vincennes', 48.847, 2.437, 5000, 4.9, 21], ['e', 'Tennis', 'Technique et service', 'Boulogne-Billancourt', 48.836, 2.241, 6000, 4.4, 9], ['f', 'Natation', 'Perfectionnement crawl', 'Paris 12e', 48.838, 2.413, 3800, 4.7, 15], ['g', 'Football', 'Finition', 'Saint-Denis', 48.933, 2.357, 2800, 3.9, 5], ['h', 'Basketball', 'Dribble et appuis', 'Montreuil', 48.862, 2.443, 3200, 4.5, 8], ['i', 'Rugby', 'Plaquage et placement', 'Versailles', 48.804, 2.126, 5500, null, 0]].map(([k, d, ti, l, la, ln, p, n, r]) => ({ id: 'c' + k, display_name: 'Coach Exemple ' + k.toUpperCase(), disciplines: [d], average_rating: n, total_reviews: r, bio: 'Séances adaptées au niveau et à l’objectif du joueur.', sport_cv: 'Profil fictif servant à présenter l’application.', academy_academies: { academy_name: 'Academy Exemple' }, sessions: [S('s' + k, 'c' + k, ti, d, l, la, ln, p)] }))
];
const R = [{ rating: 5, comment: 'Avis fictif : séance claire, bon contact avec les enfants.', created_at: at(-9, 12) }, { rating: 4, comment: 'Avis fictif : exercices adaptés au niveau.', created_at: at(-20, 12) }];
const slots = {}; C.flatMap(c => c.sessions).forEach((s, i) => slots[s.id] = [1, 1, 3, 4, 6, 8].map((d, k) => { const a = at(d, 10 + (k * 3 + i) % 9); return { id: s.id + '-' + k, session_id: s.id, start_time: a, end_time: plus(a, 60), is_booked: k === 2 }; }).sort((a, b) => a.start_time < b.start_time ? -1 : 1));
const mk = (id, s, d, h, st, names, extra) => { const c = C.find(c => c.id === s.coach_id), a = at(d, h); return { id, booked_by: 'u2', participants_count: names.length, participant_names: names, amount_total_cents: s.price_per_person_cents * names.length, coach_payout_cents: Math.round(s.price_per_person_cents * names.length * .88), payment_status: 'paid', booking_status: st, created_at: at(d - 5, 9), academy_availabilities: { start_time: a, end_time: plus(a, 60) }, academy_sessions: s, academy_coaches: c, ...extra }; };
let P = [mk('b1', C[0].sessions[0], 2, 17, 'confirmed', ['Enfant A']), mk('b2', C[1].sessions[0], -6, 10, 'completed', ['Enfant A']), mk('b3', C[0].sessions[0], -21, 17, 'completed', ['Enfant A'], { review: R[0] })];
let K = [mk('k1', C[0].sessions[0], 1, 16, 'confirmed', ['Enfant A']), mk('k2', C[0].sessions[1], 3, 14, 'confirmed', ['Enfant B', 'Enfant C', 'Enfant D']), mk('k3', C[0].sessions[0], -2, 17, 'completed', ['Enfant E'])];
let N = [{ id: 'n1', message: 'Votre séance avec Coach Exemple A est confirmée.', is_read: false, created_at: at(0, 8) }];
let user = null;
// Quelques créneaux le jour même, pour montrer le filtre « Aujourd’hui ».
['s1', 'sd', 'sh'].forEach((id, i) => { const n = new Date(); if (n.getHours() < 21 - i) { const a = at(0, n.getHours() + 2 + i); if (new Date(a).getDate() === n.getDate()) slots[id].unshift({ id: id + '-j', session_id: id, start_time: a, end_time: plus(a, 60), is_booked: false }); } });
const wait = v => new Promise(r => setTimeout(() => r(v), 150));
export const demo = {
  session: () => wait(user), signIn: e => wait(user = { user: { id: 'u1', email: e || 'demo@exemple.fr' } }), signUp: (p, n, e) => demo.signIn(e), forgot: () => wait(), setPassword: () => wait(), signOut: () => wait(user = null),
  sessions: () => wait(C.flatMap(c => c.sessions.map(s => ({ ...s, academy_coaches: c })))), coach: id => wait({ ...C.find(c => c.id === id), reviews: id === 'c3' ? [] : R }),
  search: () => wait({ rows: C.flatMap(c => c.sessions.map(s => ({ ...s, academy_coaches: c }))), slots: Object.values(slots).flat().filter(s => !s.is_booked) }),
  slots: (id, all) => wait(slots[id].filter(s => all || !s.is_booked)),
  pay: (aid, n, names) => { const s = C.flatMap(c => c.sessions).find(s => aid.startsWith(s.id + '-')), sl = slots[s.id].find(x => x.id === aid); sl.is_booked = true; const b = mk('b' + Date.now(), s, 0, 0, 'confirmed', names); b.participants_count = n; b.academy_availabilities = sl; b.amount_total_cents = tier(s, n) * n; P.unshift(b); return wait({ demo: true }); },
  cancel: id => { [...P, ...K].forEach(b => { if (b.id === id) { b.booking_status = 'cancelled_by_parent'; b.payment_status = 'refunded'; } }); return wait({ message: 'Séance annulée (démonstration).' }); },
  stripeLink: () => Promise.reject(new Error('Indisponible dans la démonstration.')),
  myBookings: () => wait(P), review: (u, b, rating, comment) => { b.review = { rating, comment }; return wait(); },
  notifs: () => wait(N), readNotifs: () => { N = N.map(n => ({ ...n, is_read: true })); return wait(); }, waitlist: () => wait(),
  myCoach: () => wait({ ...C[0], role_in_academy: 'owner', is_active: true, documents_status: 'approved', academy_academies: { academy_name: 'Academy Exemple', stripe_onboarding_complete: true, verification_status: 'verified' } }),
  coachBookings: () => wait(K), coachSessions: () => wait(C[0].sessions),
  addSlots: rows => { rows.forEach((r, i) => slots[r.session_id].push({ ...r, id: r.session_id + '-n' + Date.now() + i })); Object.values(slots).forEach(l => l.sort((a, b) => a.start_time < b.start_time ? -1 : 1)); return wait(); },
  deleteSlot: id => { Object.keys(slots).forEach(k => slots[k] = slots[k].filter(s => s.id !== id)); return wait(); }
};
const tier = (s, n) => (s.pricing_tiers.find(t => n >= t.min && n <= t.max) || { price: s.price_per_person_cents }).price;
