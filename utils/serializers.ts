import type { Place, TripPlan, TripPlanDay, UserProfile } from '../src/types/braj.ts';

export function serializePlaceRow(row: Record<string, unknown>): Place {
  const status = String(row.verification_status || 'Partially Verified') as Place['verification_status'];
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    hindi_name: row.hindi_name ? String(row.hindi_name) : null,
    area: String(row.area),
    district: String(row.district || 'Mathura'),
    state: String(row.state || 'Uttar Pradesh'),
    category: String(row.category) as Place['category'],
    description: String(row.description),
    access_note: String(row.access_note),
    source_url: String(row.source_url),
    checked_on: String(row.checked_on),
    is_verified: status === 'Verified',
    verification_status: status,
    verification_note: String(row.verification_note),
    timings_info: String(row.timings_info),
    entry_fee_info: String(row.entry_fee_info || 'Not confirmed – check locally'),
    visitor_guidelines: row.visitor_guidelines ? String(row.visitor_guidelines) : null,
    food_hotel_info: row.food_hotel_info ? String(row.food_hotel_info) : null,
    circuit_tag: row.circuit_tag ? String(row.circuit_tag) : null,
    is_hidden_gem: Boolean(Number(row.is_hidden_gem)),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    coordinate_accuracy: String(row.coordinate_accuracy || 'Exact Landmark') as Place['coordinate_accuracy'],
    map_url: String(row.map_url),
    image_url: String(row.image_url),
    image_type: row.image_type === 'photograph' ? 'photograph' : 'ai_illustration',
  };
}

export function serializeTripPlanRow(row: Record<string, unknown>): TripPlan {
  let days: TripPlanDay[] = [];
  try {
    const parsed = JSON.parse(String(row.days_json || '[]'));
    if (Array.isArray(parsed)) {
      days = parsed;
    }
  } catch {
    days = [];
  }
  return {
    id: Number(row.id),
    client_sync_id: row.client_sync_id ? String(row.client_sync_id) : null,
    user_id: String(row.user_id),
    title: String(row.title),
    start_date: row.start_date ? String(row.start_date) : null,
    end_date: row.end_date ? String(row.end_date) : null,
    duration_days: Number(row.duration_days || days.length || 1),
    days,
    updated_at: String(row.updated_at),
  };
}

export function serializeUserRow(row: Record<string, unknown>): UserProfile {
  return {
    user_id: String(row.user_id),
    name: String(row.name),
    email: String(row.email),
    bio: String(row.bio || ''),
    preferred_home_base: String(row.preferred_home_base || 'GLA University / Mathura'),
    role: row.role === 'admin' ? 'admin' : 'student',
    is_demo: Boolean(Number(row.is_demo)),
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}
