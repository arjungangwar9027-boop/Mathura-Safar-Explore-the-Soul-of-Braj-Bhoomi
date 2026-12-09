export type VerificationStatus =
  | 'Verified'
  | 'Partially Verified'
  | 'Information Not Verified';

export type CoordinateAccuracy =
  | 'Exact Landmark'
  | 'Approximate Village/Area Center';

export type PlaceCategory =
  | 'Temples & Ashrams'
  | 'Cultural Heritage'
  | 'Historical Ghats'
  | 'Sacred Kunds & Sarovars'
  | 'Dwadash Van & Sacred Groves'
  | 'Food, Sweets & Street Eats'
  | 'Hotels, Guest Houses & Dharamshalas'
  | 'Nature, Vans & Parikrama';

export interface Place {
  id: number;
  slug: string;
  name: string;
  hindi_name: string | null;
  area: string;
  district: string;
  state: string;
  category: PlaceCategory;
  description: string;
  access_note: string;
  source_url: string;
  checked_on: string;
  is_verified: boolean;
  verification_status: VerificationStatus;
  verification_note: string;
  timings_info: string;
  entry_fee_info: string;
  visitor_guidelines: string | null;
  food_hotel_info: string | null;
  circuit_tag: string | null;
  is_hidden_gem: boolean;
  latitude: number;
  longitude: number;
  coordinate_accuracy: CoordinateAccuracy;
  map_url: string;
  image_url: string;
  image_type?: 'photograph' | 'ai_illustration';
  distance_km?: number;
}

export interface TravelCircuit {
  id: string;
  title: string;
  areas_covered: string;
  description: string;
  place_ids: number[];
  travel_tips: string;
  places?: Place[];
}

export interface ItineraryStop {
  place_id: number;
  slot: 'Morning' | 'Afternoon' | 'Evening';
  note: string;
  place?: Place;
}

export interface ItineraryDay {
  day: number;
  title: string;
  stops: ItineraryStop[];
}

export interface ReadyItinerary {
  id: number;
  slug: string;
  title: string;
  duration_days: number;
  route_type: 'Suggested Tourist Itinerary' | 'Traditional Parikrama Guide';
  summary: string;
  transport_guidance: string;
  visitor_cautions: string;
  days: ItineraryDay[];
}

export interface TripPlanStop {
  id: string;
  place_id: number;
  slot: 'Morning' | 'Afternoon' | 'Evening';
  note: string;
}

export interface TripPlanDay {
  day: number;
  title: string;
  stops: TripPlanStop[];
}

export interface TripPlan {
  id: number;
  client_sync_id?: string | null;
  user_id: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  duration_days: number;
  days: TripPlanDay[];
  updated_at: string;
}

export interface UserProfile {
  user_id: string;
  name: string;
  email: string;
  bio: string;
  preferred_home_base: string;
  role: 'student' | 'admin';
  is_demo: boolean;
  created_at?: string;
  saved_places_count?: number;
  trip_plans_count?: number;
  suggestions_count?: number;
}

export interface PlaceSuggestion {
  id: number;
  client_sync_id?: string | null;
  user_id: string;
  user_name?: string;
  user_email?: string;
  name: string;
  hindi_name?: string | null;
  area?: string | null;
  district?: string | null;
  state?: string | null;
  category?: string | null;
  description?: string | null;
  source_url?: string | null;
  note: string;
  status: 'pending_review' | 'approved' | 'rejected';
  admin_feedback?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAuditLog {
  log_id: number;
  admin_id: string;
  admin_name?: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string | null;
  timestamp: string;
}

export type AppView =
  | 'discover'
  | 'place-details'
  | 'yatra-guide'
  | 'planner'
  | 'suggest'
  | 'profile';
