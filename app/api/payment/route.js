import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getServiceSupabase } from '../../../lib/supabase';

function getMidnightExpiry() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(23, 59, 59, 999);
  return midnight.toISOString();
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('receipt');
    const phone = formData.get('phone');
    const supabase = getServiceSupabase();

    if (!file || !phone) {
      return NextResponse.json({ error: 'Foto resi ak nimewo telefòn obligatwa.' }, { status: 400 });
    }

    const { data: user } = await supabase.from('users').select('*').eq('phone', phone).single();
    if (!user || user.is_blocked) {
      return NextResponse.json({ error: 'Kont sa a pa jwenn oswa li bloke.' }, { status: 403 });
    }

    const { data: settings } = await supabase.from('app_settings').select('*').eq('id', 1).single();
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString('base64');

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const prompt = `Analize resi peman MonCash oswa Natcash sa a. Soti JSON sèlman: {"valid": true/false, "amount": 25 oswa 50 oswa 0, "tx_id": "string", "provider": "MonCash" oswa "Natcash", "recipient_matches": true/false}. Verifye si nimewo benefisyè a koresponn ak ${settings?.moncash_number || ''} oswa ${settings?.natcash_number || ''}.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { inlineData: { data: base64, mimeType: file.type || 'image/jpeg' } },
        prompt
      ],
      config: { responseMimeType: 'application/json' }
    });

    const parsed = JSON.parse(response.text || '{}');
    if (!parsed.valid || !parsed.recipient_matches || (parsed.amount !== 25 && parsed.amount !== 50) || !parsed.tx_id) {
      return NextResponse.json({ error: 'Resi pa valid, montan pa 25/50 HTG, oswa nimewo benefisyè pa koresponn.' }, { status: 400 });
    }

    const { data: existingTx } = await supabase.from('payments').select('id').eq('tx_id', parsed.tx_id).maybeSingle();
    if (existingTx) {
      return NextResponse.json({ error: 'ID tranzaksyon sa a te deja itilize anvan!' }, { status: 400 });
    }

    await supabase.from('payments').insert({
      user_id: user.id,
      tx_id: parsed.tx_id,
      provider: parsed.provider || 'MonCash',
      amount_htg: parsed.amount
    });

    const isFirstPayment = user.active_plan === 'NONE' && user.plan_50_count === 0;
    const newPlan = parsed.amount === 50 ? 'PLAN_50' : 'PLAN_25';
    const newPlan50Count = parsed.amount === 50 ? (user.plan_50_count + 1) : user.plan_50_count;

    await supabase.from('users').update({
      active_plan: newPlan,
      plan_expires_at: getMidnightExpiry(),
      plan_50_count: newPlan50Count
    }).eq('id', user.id);

    if (isFirstPayment && user.referred_by) {
      const { data: referrer } = await supabase.from('users').select('*').eq('ref_code', user.referred_by).maybeSingle();
      if (referrer) {
        const nextCount = (referrer.paid_referrals_count || 0) + 1;
        const updates = { paid_referrals_count: nextCount };
        if (nextCount % 5 === 0) {
          const baseDate = referrer.plan_expires_at && new Date(referrer.plan_expires_at) > new Date()
            ? new Date(referrer.plan_expires_at)
            : new Date();
          baseDate.setHours(baseDate.getHours() + 48);
          updates.active_plan = 'TRIAL_2D';
          updates.plan_expires_at = baseDate.toISOString();
        }
        await supabase.from('users').update(updates).eq('id', referrer.id);
      }
    }

    return NextResponse.json({ success: true, plan: newPlan, amount: parsed.amount });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
