import { NextResponse } from 'next/server';
import { getServiceSupabase } from '../../../lib/supabase';

export async function POST(req) {
  try {
    const { action } = await req.json();
    const supabase = getServiceSupabase();
    const apiKey = process.env.API_FOOTBALL_KEY;
    const today = new Date().toISOString().split('T')[0];

    if (action === 'generate') {
      const url = 'https://api-sports.io' + today;
      const res = await fetch(url, {
        headers: { 'x-apisports-key': apiKey },
        cache: 'no-store'
      });
      const data = await res.json();
      const fixtures = (data.response || []).filter(f => f.fixture.status.short === 'NS');

      if (fixtures.length < 10) {
        return NextResponse.json({ error: 'Pa gen ase match NS jodi a sou API-Football.' }, { status: 400 });
      }

      const picksPool = fixtures.slice(0, 60).map((f, idx) => {
        const homeFav = (f.fixture.id + idx) % 3 === 0;
        const pick = homeFav ? '1X' : ((f.fixture.id % 2 === 0) ? '> 1.5' : '1');
        const odds = pick === '> 1.5' ? 1.28 : (pick === '1X' ? 1.32 : 1.55);
        return {
          fixture_id: f.fixture.id,
          match_code: String(f.fixture.id).slice(-4),
          league_name: f.league.name,
          home_team: f.teams.home.name,
          away_team: f.teams.away.name,
          pick_label: pick,
          odds
        };
      });

      await supabase.from('tickets').delete().eq('play_date', today);

      const sizes = new Array(10, 12, 15, 18, 20);
      for (let i = 0; i < 5; i++) {
        const count = Math.min(sizes[i], picksPool.length);
        const shuffled = [...picksPool].sort(() => 0.5 - Math.random()).slice(0, count);
        const totalOdds = shuffled.reduce((acc, m) => acc * m.odds, 1).toFixed(2);

        const { data: ticket } = await supabase
          .from('tickets')
          .insert({ ticket_number: i + 1, play_date: today, total_odds: totalOdds, status: 'PENDING' })
          .select()
          .single();

        if (ticket) {
          await supabase.from('ticket_matches').insert(
            shuffled.map(m => ({ ...m, ticket_id: ticket.id, status: 'PENDING' }))
          );
        }
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'verify') {
      const { data: tickets } = await supabase
        .from('tickets')
        .select('*, ticket_matches(*)')
        .eq('play_date', today);

      for (const t of (tickets || [])) {
        let allFinished = true;
        let allWon = true;

        for (const m of t.ticket_matches) {
          if (m.status !== 'PENDING') {
            if (m.status === 'LOST') allWon = false;
            continue;
          }
          const fixUrl = 'https://api-sports.io' + m.fixture_id;
          const res = await fetch(fixUrl, {
            headers: { 'x-apisports-key': apiKey },
            cache: 'no-store'
          });
          const fData = await res.json();
          const fix = fData.response?.[0];
          if (!fix || !['FT', 'AET', 'PEN'].includes(fix.fixture.status.short)) {
            allFinished = false;
            continue;
          }
          const h = fix.goals.home ?? 0;
          const a = fix.goals.away ?? 0;
          let won = false;
          if (m.pick_label === '1') won = h > a;
          else if (m.pick_label === '2') won = a > h;
          else if (m.pick_label === '1X') won = h >= a;
          else if (m.pick_label === 'X2') won = a >= h;
          else if (m.pick_label === '> 1.5') won = (h + a) >= 2;
          else if (m.pick_label === '> 2.5') won = (h + a) >= 3;

          if (!won) allWon = false;
          await supabase
            .from('ticket_matches')
            .update({ final_score: `${h} - ${a}`, status: won ? 'WIN' : 'LOST' })
            .eq('id', m.id);
        }

        if (allFinished) {
          await supabase
            .from('tickets')
            .update({ status: allWon ? 'WIN' : 'LOST' })
            .eq('id', t.id);
        }
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
