import type { Place, PlaceSuggestion, TripPlan, UserProfile } from '../types/braj.ts';

const AUTH_SESSION_KEY = 'mathura_safar_auth_session';

export interface AuthSession {
  user: UserProfile;
  token: string;
}

export interface SyncQueuePayload {
  saved_place_ids: number[];
  deleted_saved_place_ids: number[];
  trip_plans: TripPlan[];
  suggestions: PlaceSuggestion[];
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.user?.user_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession): void {
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_SESSION_KEY);
}

export function clearUserWorkspaceStorage(userId: string): void {
  if (!userId) return;
  localStorage.removeItem(savedKey(userId));
  localStorage.removeItem(tripsKey(userId));
  localStorage.removeItem(suggestionsKey(userId));
  localStorage.removeItem(syncQueueKey(userId));
}

function savedKey(userId: string) {
  return `mathura_safar_saved_places_${userId}`;
}

function tripsKey(userId: string) {
  return `mathura_safar_trip_plans_${userId}`;
}

function suggestionsKey(userId: string) {
  return `mathura_safar_suggestions_${userId}`;
}

function syncQueueKey(userId: string) {
  return `mathura_safar_sync_queue_${userId}`;
}

export function getCachedSavedPlaces(userId: string): Place[] {
  try {
    const raw = localStorage.getItem(savedKey(userId));
    return raw ? (JSON.parse(raw) as Place[]) : [];
  } catch {
    return [];
  }
}

export function setCachedSavedPlaces(userId: string, places: Place[]): void {
  localStorage.setItem(savedKey(userId), JSON.stringify(places));
}

export function getCachedTripPlans(userId: string): TripPlan[] {
  try {
    const raw = localStorage.getItem(tripsKey(userId));
    return raw ? (JSON.parse(raw) as TripPlan[]) : [];
  } catch {
    return [];
  }
}

export function setCachedTripPlans(userId: string, plans: TripPlan[]): void {
  localStorage.setItem(tripsKey(userId), JSON.stringify(plans));
}

export function getCachedSuggestions(userId: string): PlaceSuggestion[] {
  try {
    const raw = localStorage.getItem(suggestionsKey(userId));
    return raw ? (JSON.parse(raw) as PlaceSuggestion[]) : [];
  } catch {
    return [];
  }
}

export function setCachedSuggestions(userId: string, list: PlaceSuggestion[]): void {
  localStorage.setItem(suggestionsKey(userId), JSON.stringify(list));
}

export function getSyncQueue(userId: string): SyncQueuePayload {
  try {
    const raw = localStorage.getItem(syncQueueKey(userId));
    if (!raw) {
      return {
        saved_place_ids: [],
        deleted_saved_place_ids: [],
        trip_plans: [],
        suggestions: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<SyncQueuePayload>;
    return {
      saved_place_ids: Array.isArray(parsed.saved_place_ids) ? parsed.saved_place_ids : [],
      deleted_saved_place_ids: Array.isArray(parsed.deleted_saved_place_ids)
        ? parsed.deleted_saved_place_ids
        : [],
      trip_plans: Array.isArray(parsed.trip_plans) ? parsed.trip_plans : [],
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
    };
  } catch {
    return {
      saved_place_ids: [],
      deleted_saved_place_ids: [],
      trip_plans: [],
      suggestions: [],
    };
  }
}

export function setSyncQueue(userId: string, queue: SyncQueuePayload): void {
  localStorage.setItem(syncQueueKey(userId), JSON.stringify(queue));
}

export function clearSyncQueue(userId: string): void {
  localStorage.removeItem(syncQueueKey(userId));
}

export function hasPendingSync(userId: string): boolean {
  const q = getSyncQueue(userId);
  return (
    q.saved_place_ids.length > 0 ||
    q.deleted_saved_place_ids.length > 0 ||
    q.trip_plans.length > 0 ||
    q.suggestions.length > 0
  );
}
