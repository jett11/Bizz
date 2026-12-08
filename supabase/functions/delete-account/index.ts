// Deletes the calling user's account.
//
// - Businesses where this user holds the 'owner' role are deleted entirely
//   (cascades to every child table via the existing `on delete cascade`
//   foreign keys set up in every migration since 0001 — no manual cleanup
//   needed per table).
// - Membership in any other business (invited as admin/manager/staff) is
//   just removed — that business and its data are untouched for its owner
//   and remaining members.
// - The profile row and the auth user itself are deleted last.
//
// Needs service-role access (to call auth.admin.deleteUser), so this can't
// run as a plain RLS-bound client call — it has to be an Edge Function.

import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Missing authorization' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: userError } = await callerClient.auth.getUser()
  if (userError || !userData.user) return json({ error: 'Invalid session' }, 401)
  const userId = userData.user.id

  const admin = createClient(supabaseUrl, serviceKey)

  const { data: ownedMemberships, error: ownedError } = await admin
    .from('business_memberships')
    .select('business_id')
    .eq('user_id', userId)
    .eq('role', 'owner')
  if (ownedError) return json({ error: ownedError.message }, 500)

  const ownedBusinessIds = (ownedMemberships ?? []).map((m) => m.business_id)
  if (ownedBusinessIds.length > 0) {
    const { error: deleteBusinessesError } = await admin
      .from('businesses')
      .delete()
      .in('id', ownedBusinessIds)
    if (deleteBusinessesError) return json({ error: deleteBusinessesError.message }, 500)
  }

  const { error: membershipError } = await admin
    .from('business_memberships')
    .delete()
    .eq('user_id', userId)
  if (membershipError) return json({ error: membershipError.message }, 500)

  await admin.from('profiles').delete().eq('id', userId)

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId)
  if (deleteUserError) return json({ error: deleteUserError.message }, 500)

  return json({ success: true })
})
