import { GoogleGenAI } from '@google/genai';
import type { Request, Response } from 'express';
import { db } from '../config/db.ts';
import { serializePlaceRow } from '../utils/serializers.ts';

function searchGroundedContext(question: string) {
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'from', 'what', 'when', 'how', 'can', 'you', 'mathura', 'braj'].includes(w));

  const allPlaces = (
    db.prepare('SELECT * FROM places ORDER BY id ASC').all() as Record<string, unknown>[]
  ).map(serializePlaceRow);

  const scoredPlaces = allPlaces
    .map((p) => {
      const hay =
        `${p.name} ${p.area} ${p.category} ${p.district} ${p.state} ${p.description} ${p.verification_note} ${p.visitor_guidelines || ''}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += 2;
        if (p.name.toLowerCase().includes(t) || p.area.toLowerCase().includes(t)) score += 3;
      }
      if (question.toLowerCase().includes('parikrama') && p.circuit_tag === 'circuit_govardhan_parikrama') {
        score += 2;
      }
      if (question.toLowerCase().includes('dwadash') && p.category === 'Dwadash Van & Sacred Groves') {
        score += 4;
      }
      return { place: p, score };
    })
    .sort((a, b) => b.score - a.score);

  const matchedPlaces =
    scoredPlaces[0]?.score > 0
      ? scoredPlaces.filter((x) => x.score > 0).slice(0, 8).map((x) => x.place)
      : allPlaces.slice(0, 6);

  const circuits = db
    .prepare('SELECT id, title, areas_covered, travel_tips FROM travel_circuits ORDER BY id ASC')
    .all() as { id: string; title: string; areas_covered: string; travel_tips: string }[];

  const itineraries = db
    .prepare(
      'SELECT id, title, duration_days, route_type, summary, transport_guidance, visitor_cautions FROM ready_itineraries ORDER BY id ASC'
    )
    .all() as {
    id: number;
    title: string;
    duration_days: number;
    route_type: string;
    summary: string;
    transport_guidance: string;
    visitor_cautions: string;
  }[];

  return { matchedPlaces, circuits, itineraries };
}

function buildDeterministicFallback(
  question: string,
  context: ReturnType<typeof searchGroundedContext>
): string {
  const q = question.toLowerCase();
  const lines: string[] = [];

  if (context.matchedPlaces.length > 0) {
    lines.push('Based on the Mathura Safar verified database:');
    lines.push('');
    for (const p of context.matchedPlaces.slice(0, 5)) {
      lines.push(
        `• **${p.name}** (${p.area}, ${p.state} · ${p.verification_status}): ${p.description} Timings: ${p.timings_info}. Entry/Fee: ${p.entry_fee_info}.${p.visitor_guidelines ? ` Note: ${p.visitor_guidelines}` : ''}`
      );
    }
  }

  if (q.includes('itinerary') || q.includes('plan') || q.includes('day') || q.includes('weekend') || q.includes('gla')) {
    const matchedIt = context.itineraries.slice(0, 3);
    lines.push('');
    lines.push('Relevant Ready-Made Itineraries in Plan Your Braj Yatra:');
    for (const it of matchedIt) {
      lines.push(`• **${it.title}** (${it.duration_days} day(s) · ${it.route_type}): ${it.summary}`);
    }
  } else if (q.includes('circuit') || q.includes('84 kos') || q.includes('parikrama')) {
    lines.push('');
    lines.push('Relevant Braj Circuits & Guidance:');
    for (const c of context.circuits.slice(0, 2)) {
      lines.push(`• **${c.title}** (${c.areas_covered}): ${c.travel_tips}`);
    }
  }

  lines.push('');
  lines.push(
    'Where exact daily priest timings, seasonal closures, or local tariffs are marked "Not confirmed – check locally", please confirm on-site before travelling.'
  );

  return lines.join('\n');
}

export async function askBrajGuide(req: Request, res: Response): Promise<void> {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 800) {
    res.status(400).json({ error: 'Please provide a question (1–800 characters).' });
    return;
  }

  const context = searchGroundedContext(question);
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const contextPayload = {
        matched_places: context.matchedPlaces.map((p) => ({
          id: p.id,
          name: p.name,
          area: p.area,
          district: p.district,
          state: p.state,
          category: p.category,
          verification_status: p.verification_status,
          timings_info: p.timings_info,
          entry_fee_info: p.entry_fee_info,
          access_note: p.access_note,
          visitor_guidelines: p.visitor_guidelines,
          verification_note: p.verification_note,
          source_url: p.source_url,
        })),
        circuits: context.circuits,
        ready_itineraries: context.itineraries,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User question: "${question}"\n\nAuthoritative SQLite Context:\n${JSON.stringify(contextPayload)}`,
        config: {
          systemInstruction:
            'You are Braj Guide for Mathura Safar, helping GLA University students, families, and pilgrims explore Braj Bhoomi safely and honestly. Answer strictly using the provided SQLite context. NEVER invent temple opening hours, entry fees, coordinates, phone numbers, or hotel availability. Whenever a record states "Not confirmed – check locally" or is Partially Verified / Information Not Verified, explicitly tell the user to check locally. Keep responses concise, warm, well-structured, and factual.',
        },
      });

      const answerText = response.text?.trim();
      if (answerText) {
        res.json({
          answer: answerText,
          mode: 'gemini-grounded',
          referenced_places: context.matchedPlaces.slice(0, 5),
        });
        return;
      }
    } catch (err) {
      console.warn('[Ask Braj Guide] Falling back to SQLite synthesis:', (err as Error).message);
    }
  }

  const fallbackAnswer = buildDeterministicFallback(question, context);
  res.json({
    answer: fallbackAnswer,
    mode: 'database-synthesis',
    referenced_places: context.matchedPlaces.slice(0, 5),
  });
}
