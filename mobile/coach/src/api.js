// Accès aux données : mêmes tables et mêmes fonctions que www.onesport.fr/academy/
import { createClient } from '@supabase/supabase-js';
import { Capacitor, CapacitorHttp } from '@capacitor/core';

const URL_DB = 'https://qpabgwskavglvojhuzeq.supabase.co';
const KEY = 'sb_publishable_n814zGkCNq7wnSoro8w1Zg_ln31penJ';
export const db = createClient(URL_DB, KEY);

function ok({ data, error }) { if (error) throw error; return data; }

async function fn(name, body) {
  const { data } = await db.auth.getSession();
  if (!data.session) throw new Error('Votre session a expiré. Reconnectez-vous.');
  const headers = { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json', apikey: KEY };
  const url = URL_DB + '/functions/v1/' + name;
  let status, out;
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.post({ url, headers, data: body || {} });
    status = r.status; out = typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data;
  } else {
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body || {}) });
    status = r.status; out = await r.json().catch(() => ({}));
  }
  if (status >= 400) throw new Error((out && out.error) || 'Le service ne répond pas. Réessayez dans un instant.');
  return out;
}

export const live = {
  async session() { return (await db.auth.getSession()).data.session; },
  async signIn(email, password) { return ok(await db.auth.signInWithPassword({ email, password })).session; },
  async signUp(prenom, nom, email, password) { return ok(await db.auth.signUp({ email, password, options: { data: { prenom, nom, role: 'parent' } } })).session; },
  async forgot(email) { ok(await db.auth.resetPasswordForEmail(email, { redirectTo: 'https://www.onesport.fr/coach-app/' })); },
  async setPassword(password) { ok(await db.auth.updateUser({ password })); },
  async signOut() { await db.auth.signOut(); },

  async sessions() {
    return ok(await db.from('academy_sessions')
      .select('*, academy_coaches(id, display_name, photo_url, bio, disciplines, average_rating, total_reviews, academy_academies(academy_name))')
      .eq('is_active', true).limit(200)) || [];
  },
  // Séances ouvertes et créneaux libres des 30 prochains jours, pour la carte et les filtres.
  async search() {
    const now = new Date(), [rows, free] = await Promise.all([this.sessions(), db.from('academy_availabilities').select('id, session_id, start_time').eq('is_booked', false).gte('start_time', now.toISOString()).lte('start_time', new Date(+now + 30 * 864e5).toISOString()).order('start_time').limit(1000)]);
    return { rows, slots: free.data || [] };
  },
  async coach(id) {
    const c = ok(await db.from('academy_coaches')
      .select('id, display_name, bio, sport_cv, photo_url, disciplines, average_rating, total_reviews, is_active, documents_status, academy_academies(id, academy_name, verification_status, is_active)')
      .eq('id', id).maybeSingle());
    const a = c && c.academy_academies;
    if (!c || !c.is_active || c.documents_status !== 'approved' || !a || a.verification_status !== 'verified' || !a.is_active) return null;
    const [s, r] = await Promise.all([
      db.from('academy_sessions').select('*').eq('coach_id', id).eq('is_active', true),
      db.from('academy_reviews').select('rating, comment, created_at').eq('target_coach_id', id).order('created_at', { ascending: false }).limit(10)]);
    return { ...c, sessions: ok(s) || [], reviews: r.data || [] };
  },
  async slots(sessionId, all) {
    let q = db.from('academy_availabilities').select('id, start_time, end_time, is_booked').eq('session_id', sessionId).gte('start_time', new Date().toISOString());
    if (!all) q = q.eq('is_booked', false);
    return ok(await q.order('start_time')) || [];
  },
  pay(availability_id, participants_count, participant_names) { return fn('create-academy-payment-intent', { availability_id, participants_count, participant_names }); },
  cancel(booking_id) { return fn('cancel-academy-booking', { booking_id }); },
  stripeLink(done) { return fn(done ? 'stripe-express-dashboard-link' : 'stripe-connect-onboarding'); },

  async myBookings(uid) {
    const rows = ok(await db.from('academy_bookings')
      .select('id, participants_count, participant_names, amount_total_cents, payment_status, booking_status, created_at, academy_availabilities(start_time, end_time), academy_sessions(id, title, discipline, location_label, duration_minutes), academy_coaches(id, display_name, photo_url)')
      .eq('booked_by', uid).order('created_at', { ascending: false })) || [];
    const mine = (await db.from('academy_reviews').select('booking_id, rating, comment').eq('reviewer_id', uid).eq('reviewer_type', 'parent')).data || [];
    return rows.map(b => ({ ...b, review: mine.find(r => r.booking_id === b.id) }));
  },
  async review(uid, b, rating, comment, asCoach) {
    const row = { booking_id: b.id, reviewer_id: uid, reviewer_type: asCoach ? 'coach' : 'parent', rating, comment: comment || null };
    if (asCoach) row.target_profile_id = b.booked_by; else row.target_coach_id = b.academy_coaches.id;
    const { error } = await db.from('academy_reviews').insert(row); if (error) throw error;
  },
  async notifs() { return ok(await db.from('academy_notifications').select('id, message, is_read, created_at').order('created_at', { ascending: false }).limit(30)) || []; },
  async readNotifs(ids) { await db.from('academy_notifications').update({ is_read: true }).in('id', ids); },
  async waitlist(email) { const { error } = await db.from('academy_waitlist').insert({ email, interest: 'parent' }); if (error && error.code !== '23505') throw error; },

  async myCoach(uid) {
    return ok(await db.from('academy_coaches')
      .select('id, role_in_academy, display_name, photo_url, average_rating, total_reviews, is_active, documents_status, academy_academies(id, academy_name, stripe_onboarding_complete, verification_status)')
      .eq('profile_id', uid).maybeSingle());
  },
  async coachBookings(coachId, uid) {
    const rows = ok(await db.from('academy_bookings')
      .select('id, booked_by, participants_count, participant_names, amount_total_cents, coach_payout_cents, payment_status, booking_status, created_at, academy_availabilities(start_time, end_time), academy_sessions(title, location_label)')
      .eq('coach_id', coachId).order('created_at', { ascending: false })) || [];
    const mine = (await db.from('academy_reviews').select('booking_id, rating, comment').eq('reviewer_id', uid).eq('reviewer_type', 'coach')).data || [];
    return rows.map(b => ({ ...b, review: mine.find(r => r.booking_id === b.id) }));
  },
  async coachSessions(coachId) { return ok(await db.from('academy_sessions').select('id, title, discipline, duration_minutes, location_label').eq('coach_id', coachId).eq('is_active', true).order('created_at')) || []; },
  async addSlots(rows) { const { error } = await db.from('academy_availabilities').insert(rows); if (error) throw error; },
  async deleteSlot(id) { const { error } = await db.from('academy_availabilities').delete().eq('id', id).eq('is_booked', false); if (error) throw error; }
};
