import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// @deno-types="npm:@types/web-push"
import webpush from 'npm:web-push';

const VAPID_PUBLIC  = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')!;
const SUPABASE_URL  = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

webpush.setVapidDetails('mailto:admin@rg2027.app', VAPID_PUBLIC, VAPID_PRIVATE);

serve(async (req) => {
  const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  try {
    const sb = createClient(SUPABASE_URL, SERVICE_KEY);
    // Alleen ingelogde teamleden mogen meldingen versturen
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authError } = await sb.auth.getUser(token);
    if (authError || !auth?.user) {
      return new Response(JSON.stringify({ error: 'Niet ingelogd' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { title, body, sender } = await req.json();
    if (typeof title !== 'string' || typeof body !== 'string' || title.length > 120 || body.length > 300) {
      return new Response(JSON.stringify({ error: 'Ongeldige melding' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { data: subs } = await sb.from('push_subscriptions').select('id, user_name, subscription');
    if (!subs?.length) return new Response(JSON.stringify({ sent: 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    const payload = JSON.stringify({ title, body });
    const toSend = subs.filter(s => s.user_name !== sender);
    const results = await Promise.allSettled(toSend.map(s => webpush.sendNotification(s.subscription, payload)));

    // Verwijder alleen abonnementen die niet meer bestaan (niet bij een tijdelijke fout)
    const expiredIds = results.map((r, i) => r.status === 'rejected' && [404, 410].includes((r.reason as any)?.statusCode) ? toSend[i].id : null).filter(Boolean);
    if (expiredIds.length) await sb.from('push_subscriptions').delete().in('id', expiredIds);

    const sent = results.filter(r => r.status === 'fulfilled').length;
    return new Response(JSON.stringify({ sent }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
