import { NextResponse } from 'next/server';
import { getServiceSupabase } from '../../../lib/supabase';

export async function POST(req) {
  try {
    const body = await req.json();
    const supabase = getServiceSupabase();

    if (body.action === 'auth') {
      const { name, phone, ref } = body;
      const cleanPhone = String(phone || '').trim();
      if (!cleanPhone) return NextResponse.json({ error: 'Nimewo telefòn obligatwa.' }, { status: 400 });

      const { data: existing } = await supabase.from('users').select('*').eq('phone', cleanPhone).maybeSingle();
      if (existing) {
        if (existing.is_blocked) return NextResponse.json({ error: 'Kont sa a bloke.' }, { status: 403 });
        return NextResponse.json({ user: existing });
      }

      const refCode = 'PAR-' + Math.floor(1000 + Math.random() * 9000);
      const { data: created, error } = await supabase
        .from('users')
        .insert({
          name: String(name || 'Parayè').trim(),
          phone: cleanPhone,
          ref_code: refCode,
          referred_by: ref || null
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: created });
    }

    if (body.action === 'admin_data') {
      const { data: users } = await supabase.from('users').select('*').order('created_at', { ascending: false });
      const { data: payments } = await supabase.from('payments').select('*').order('created_at', { ascending: false });
      const { data: settings } = await supabase.from('app_settings').select('*').eq('id', 1).single();
      return NextResponse.json({ users: users || [], payments: payments || [], settings });
    }

    if (body.action === 'admin_update') {
      if (body.settings) {
        await supabase.from('app_settings').update(body.settings).eq('id', 1);
      }
      if (body.toggleBlockId) {
        await supabase.from('users').update({ is_blocked: body.is_blocked }).eq('id', body.toggleBlockId);
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
