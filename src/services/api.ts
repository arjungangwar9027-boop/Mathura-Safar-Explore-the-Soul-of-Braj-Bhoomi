import type {
  AdminAuditLog,
  Place,
  PlaceSuggestion,
  ReadyItinerary,
  TravelCircuit,
  TripPlan,
  UserProfile,
} from '../types/braj.ts';
import type { SyncQueuePayload } from './storage.ts';

export class NetworkOfflineError extends Error {
  constructor(message = 'Backend server is currently unreachable.') {
    super(message);
    this.name = 'NetworkOfflineError';
  }
}

export class AuthExpiredError extends Error {
  constructor(message = 'Your session has expired or was signed out. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: finalHeaders,
    });
  } catch {
    throw new NetworkOfflineError();
  }

  // If Vite or gateway returns 502/503/504 when backend is offline
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw new NetworkOfflineError();
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new NetworkOfflineError('Unexpected non-JSON response from server.');
    }
    return {} as T;
  }

  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token && !url.includes('/api/users/password')) {
      throw new AuthExpiredError(data?.error || 'Session expired or revoked.');
    }
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  checkHealth: () => apiRequest<{ status: string }>('/api/health'),

  // Auth
  signup: (payload: { name: string; email: string; password: string; preferred_home_base?: string }) =>
    apiRequest<{ user: UserProfile; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    apiRequest<{ user: UserProfile; token: string }>('/api/auth/demo-login', {
      method: 'POST',
    }),

  demoReset: (token: string) =>
    apiRequest<{ message: string; user: UserProfile }>('/api/auth/demo-reset', {
      method: 'POST',
      token,
    }),

  logout: (token: string) =>
    apiRequest<{ logged_out: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    }),

  me: (token: string) =>
    apiRequest<{ user: UserProfile }>('/api/auth/me', { token }),

  // User Profile
  getProfile: (token: string) =>
    apiRequest<{ user: UserProfile }>('/api/users/profile', { token }),

  updateProfile: (
    token: string,
    payload: { name?: string; email?: string; bio?: string; preferred_home_base?: string }
  ) =>
    apiRequest<{ message: string; user: UserProfile }>('/api/users/profile', {
      method: 'PUT',
      token,
      body: JSON.stringify(payload),
    }),

  updatePassword: (
    token: string,
    payload: { current_password: string; new_password: string }
  ) =>
    apiRequest<{ message: string }>('/api/users/password', {
      method: 'PUT',
      token,
      body: JSON.stringify(payload),
    }),

  // Places, Circuits & Itineraries
  getPlaces: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'All') {
        qs.set(k, String(v));
      }
    }
    const queryStr = qs.toString();
    return apiRequest<{ places: Place[]; total: number }>(
      `/api/places${queryStr ? `?${queryStr}` : ''}`
    );
  },

  getPlaceById: (id: number) =>
    apiRequest<{ place: Place; nearby_places: Place[] }>(`/api/places/${id}`),

  getCircuits: () => apiRequest<{ circuits: TravelCircuit[] }>('/api/circuits'),

  getItineraries: () => apiRequest<{ itineraries: ReadyItinerary[] }>('/api/itineraries'),

  cloneItinerary: (
    token: string,
    itineraryId: number,
    payload?: { custom_title?: string; start_date?: string; end_date?: string }
  ) =>
    apiRequest<{ message: string; trip_plan: TripPlan }>(
      `/api/itineraries/${itineraryId}/clone`,
      {
        method: 'POST',
        token,
        body: JSON.stringify(payload || {}),
      }
    ),

  // Saved Places
  getSavedPlaces: (token: string) =>
    apiRequest<{ saved_places: Place[] }>('/api/saved-places', { token }),

  savePlace: (token: string, place_id: number) =>
    apiRequest<{ saved: boolean; place_id: number }>('/api/saved-places', {
      method: 'POST',
      token,
      body: JSON.stringify({ place_id }),
    }),

  removeSavedPlace: (token: string, placeId: number) =>
    apiRequest<{ removed: boolean; place_id: number }>(`/api/saved-places/${placeId}`, {
      method: 'DELETE',
      token,
    }),

  clearSavedPlaces: (token: string) =>
    apiRequest<{ cleared: boolean }>('/api/saved-places', {
      method: 'DELETE',
      token,
    }),

  // Trip Plans
  getTripPlans: (token: string) =>
    apiRequest<{ trip_plans: TripPlan[] }>('/api/trip-plans', { token }),

  createTripPlan: (token: string, payload: Partial<TripPlan>) =>
    apiRequest<{ trip_plan: TripPlan }>('/api/trip-plans', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  updateTripPlan: (token: string, id: number, payload: Partial<TripPlan>) =>
    apiRequest<{ trip_plan: TripPlan }>(`/api/trip-plans/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(payload),
    }),

  deleteTripPlan: (token: string, id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/trip-plans/${id}`, {
      method: 'DELETE',
      token,
    }),

  // Suggestions
  createSuggestion: (token: string, payload: Partial<PlaceSuggestion>) =>
    apiRequest<{ message: string; suggestion: PlaceSuggestion }>('/api/suggestions', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  getMySuggestions: (token: string) =>
    apiRequest<{ suggestions: PlaceSuggestion[] }>('/api/suggestions', { token }),

  // Admin
  adminGetSuggestions: (token: string) =>
    apiRequest<{ suggestions: PlaceSuggestion[] }>('/api/admin/suggestions', { token }),

  adminUpdateSuggestionStatus: (
    token: string,
    id: number,
    payload: { status: 'pending_review' | 'approved' | 'rejected'; admin_feedback?: string }
  ) =>
    apiRequest<{ suggestion: PlaceSuggestion }>(`/api/admin/suggestions/${id}/status`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminApproveSuggestionToPlace: (
    token: string,
    id: number,
    payload: Record<string, unknown>
  ) =>
    apiRequest<{ message: string; place: Place }>(`/api/admin/suggestions/${id}/approve`, {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminCreatePlace: (token: string, payload: Record<string, unknown>) =>
    apiRequest<{ place: Place }>('/api/admin/places', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminUpdatePlace: (token: string, id: number, payload: Record<string, unknown>) =>
    apiRequest<{ place: Place }>(`/api/admin/places/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(payload),
    }),

  adminGetAuditLogs: (token: string) =>
    apiRequest<{ logs: AdminAuditLog[] }>('/api/admin/audit-logs', { token }),

  // Sync
  syncOffline: (token: string, payload: SyncQueuePayload) =>
    apiRequest<{
      synced: boolean;
      timestamp: string;
      saved_places: Place[];
      trip_plans: TripPlan[];
      suggestions: PlaceSuggestion[];
    }>('/api/sync', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  // Grounded Ask Braj Guide
  askBrajGuide: (question: string) =>
    apiRequest<{ answer: string; mode: string; referenced_places: Place[] }>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
};
