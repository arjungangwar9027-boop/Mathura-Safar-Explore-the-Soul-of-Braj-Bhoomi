import {
  Bookmark,
  BookOpen,
  Compass,
  HelpCircle,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  RefreshCw,
  Search,
  User,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal.tsx';
import { BrajGuideDrawer } from './components/BrajGuideDrawer.tsx';
import { QuickHelpModal } from './components/QuickHelpModal.tsx';
import { BRAJ_CIRCUITS, BRAJ_ITINERARIES, BRAJ_PLACES } from './data/brajData.ts';
import { api, AuthExpiredError, NetworkOfflineError } from './services/api.ts';
import {
  clearAuthSession,
  clearSyncQueue,
  clearUserWorkspaceStorage,
  getCachedSavedPlaces,
  getCachedSuggestions,
  getCachedTripPlans,
  getStoredSession,
  getSyncQueue,
  hasPendingSync,
  saveAuthSession,
  setCachedSavedPlaces,
  setCachedSuggestions,
  setCachedTripPlans,
  setSyncQueue,
} from './services/storage.ts';
import type {
  AppView,
  Place,
  PlaceSuggestion,
  ReadyItinerary,
  TravelCircuit,
  TripPlan,
  TripPlanDay,
  UserProfile,
} from './types/braj.ts';
import { DiscoverView } from './views/DiscoverView.tsx';
import { PlaceDetailsView } from './views/PlaceDetailsView.tsx';
import { PlannerWorkspaceView } from './views/PlannerWorkspaceView.tsx';
import { ProfileView } from './views/ProfileView.tsx';
import { SuggestAndAdminView } from './views/SuggestAndAdminView.tsx';
import { YatraGuideView } from './views/YatraGuideView.tsx';

const PROTECTED_VIEWS = new Set<AppView>(['planner', 'suggest', 'profile']);

function parseHashRoute(catalog: Place[]): { view: AppView; placeId?: number; blockedProtected?: boolean } {
  if (typeof window === 'undefined') return { view: 'discover' };
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw || raw === 'discover') return { view: 'discover' };
  if (raw === 'yatra-guide') return { view: 'yatra-guide' };
  if (raw.startsWith('place-')) {
    const pid = Number(raw.slice('place-'.length));
    if (Number.isFinite(pid) && catalog.some((p) => p.id === pid)) {
      return { view: 'place-details', placeId: pid };
    }
    return { view: 'discover' };
  }
  if (raw === 'planner' || raw === 'suggest' || raw === 'profile') {
    const hasSession = Boolean(getStoredSession());
    if (hasSession) {
      return { view: raw };
    }
    return { view: 'discover', blockedProtected: true };
  }
  return { view: 'discover' };
}

function updateLocationHash(view: AppView, placeId?: number) {
  if (typeof window === 'undefined') return;
  const targetHash = view === 'place-details' && placeId ? `#place-${placeId}` : `#${view}`;
  if (window.location.hash !== targetHash) {
    window.history.replaceState(null, '', targetHash);
  }
}

export default function App() {
  const initialRoute = useMemo(() => parseHashRoute(BRAJ_PLACES), []);
  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Public Catalog Data
  const [places, setPlaces] = useState<Place[]>(BRAJ_PLACES);
  const [circuits, setCircuits] = useState<TravelCircuit[]>(BRAJ_CIRCUITS);
  const [itineraries, setItineraries] = useState<ReadyItinerary[]>(BRAJ_ITINERARIES);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [selectedPlace, setSelectedPlace] = useState<Place>(() => {
    if (initialRoute.placeId) {
      return BRAJ_PLACES.find((p) => p.id === initialRoute.placeId) || BRAJ_PLACES[0];
    }
    return BRAJ_PLACES[0];
  });
  const [globalSearch, setGlobalSearch] = useState('');

  // Connection & Sync Status
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Auth & User-Scoped Data
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<Place[]>([]);
  const [tripPlans, setTripPlans] = useState<TripPlan[]>([]);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);

  // Modals & Drawers
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);
  const [quickTripPlace, setQuickTripPlace] = useState<Place | null>(null);
  const [quickTripPlanId, setQuickTripPlanId] = useState<number | null>(null);
  const [quickTripSlot, setQuickTripSlot] = useState<'Morning' | 'Afternoon' | 'Evening'>('Morning');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [placesRes, circuitsRes, itinerariesRes] = await Promise.all([
        api.getPlaces({ limit: 200 }),
        api.getCircuits(),
        api.getItineraries(),
      ]);
      setPlaces(placesRes.places);
      setCircuits(circuitsRes.circuits);
      setItineraries(itinerariesRes.itineraries);
      setIsOnline(true);
    } catch {
      setIsOnline(false);
      // Retain embedded fallback catalog seamlessly
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const handleSessionExpired = useCallback(
    (message?: string) => {
      clearAuthSession();
      setUser((prevUser) => {
        if (prevUser) {
          clearUserWorkspaceStorage(prevUser.user_id);
        }
        return null;
      });
      setToken(null);
      setSavedPlaces([]);
      setTripPlans([]);
      setSuggestions([]);
      setQuickTripPlace(null);
      setQuickTripPlanId(null);
      setActiveView('discover');
      updateLocationHash('discover');
      setAuthModalOpen(true);
      showToast(message || 'Your session has expired. Please sign in again.');
    },
    [showToast]
  );

  const navigateTo = useCallback(
    (view: AppView) => {
      if (PROTECTED_VIEWS.has(view) && (!user || !token)) {
        setActiveView('discover');
        updateLocationHash('discover');
        setAuthModalOpen(true);
        showToast('Please sign in to access your Visit List, Suggestions, or Profile.');
        return;
      }
      setActiveView(view);
      updateLocationHash(view, view === 'place-details' ? selectedPlace.id : undefined);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user, token, selectedPlace.id, showToast]
  );

  const syncUserWorkspace = useCallback(
    async (activeUser: UserProfile, activeToken: string, quiet = false) => {
      const uid = activeUser.user_id;
      if (activeToken === 'offline-demo-session') {
        setSavedPlaces(getCachedSavedPlaces(uid));
        setTripPlans(getCachedTripPlans(uid));
        setSuggestions(getCachedSuggestions(uid));
        return;
      }

      const pending = hasPendingSync(uid);
      if (pending) {
        setIsSyncing(true);
        try {
          const queue = getSyncQueue(uid);
          const syncRes = await api.syncOffline(activeToken, queue);
          clearSyncQueue(uid);
          setSavedPlaces(syncRes.saved_places);
          setTripPlans(syncRes.trip_plans);
          setSuggestions(syncRes.suggestions);
          setCachedSavedPlaces(uid, syncRes.saved_places);
          setCachedTripPlans(uid, syncRes.trip_plans);
          setCachedSuggestions(uid, syncRes.suggestions);
          setIsOnline(true);
          if (!quiet) {
            showToast('✓ Offline changes safely synchronized with the server.');
          }
          return;
        } catch (err) {
          if (err instanceof AuthExpiredError) {
            handleSessionExpired(err.message);
            return;
          }
          if (err instanceof NetworkOfflineError) {
            setIsOnline(false);
          }
        } finally {
          setIsSyncing(false);
        }
      }

      try {
        const [savedRes, tripsRes, sugRes] = await Promise.all([
          api.getSavedPlaces(activeToken),
          api.getTripPlans(activeToken),
          api.getMySuggestions(activeToken),
        ]);
        setSavedPlaces(savedRes.saved_places);
        setTripPlans(tripsRes.trip_plans);
        setSuggestions(sugRes.suggestions);
        setCachedSavedPlaces(uid, savedRes.saved_places);
        setCachedTripPlans(uid, tripsRes.trip_plans);
        setCachedSuggestions(uid, sugRes.suggestions);
        setIsOnline(true);
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
          return;
        }
        if (err instanceof NetworkOfflineError) {
          setIsOnline(false);
          setSavedPlaces(getCachedSavedPlaces(uid));
          setTripPlans(getCachedTripPlans(uid));
          setSuggestions(getCachedSuggestions(uid));
        }
      }
    },
    [showToast, handleSessionExpired]
  );

  // Initial catalog + stored session bootstrap
  useEffect(() => {
    loadCatalog();
    if (initialRoute.blockedProtected) {
      updateLocationHash('discover');
      setAuthModalOpen(true);
      showToast('Please sign in to access your Visit List, Suggestions, or Profile.');
    }

    const stored = getStoredSession();
    if (stored) {
      setUser(stored.user);
      setToken(stored.token);
      setSavedPlaces(getCachedSavedPlaces(stored.user.user_id));
      setTripPlans(getCachedTripPlans(stored.user.user_id));
      setSuggestions(getCachedSuggestions(stored.user.user_id));

      if (stored.token !== 'offline-demo-session') {
        api
          .me(stored.token)
          .then((res) => {
            setUser(res.user);
            saveAuthSession({ user: res.user, token: stored.token });
            syncUserWorkspace(res.user, stored.token, true);
          })
          .catch((err) => {
            if (err instanceof NetworkOfflineError) {
              setIsOnline(false);
            } else {
              // Revoked, invalid, or expired session
              clearAuthSession();
              clearUserWorkspaceStorage(stored.user.user_id);
              setUser(null);
              setToken(null);
              setSavedPlaces([]);
              setTripPlans([]);
              setSuggestions([]);
              setQuickTripPlace(null);
              setQuickTripPlanId(null);
              setActiveView('discover');
              updateLocationHash('discover');
              if (err instanceof AuthExpiredError) {
                showToast(err.message);
              } else {
                showToast('Session ended. Please sign in again.');
              }
            }
          });
      }
    }
  }, [loadCatalog, syncUserWorkspace, initialRoute.blockedProtected, showToast]);

  // Enforce protected view guard on state or URL hash changes
  useEffect(() => {
    if (PROTECTED_VIEWS.has(activeView) && (!user || !token)) {
      setActiveView('discover');
      updateLocationHash('discover');
      setAuthModalOpen(true);
    }
  }, [activeView, user, token]);

  useEffect(() => {
    function onHashChange() {
      const parsed = parseHashRoute(places);
      if (parsed.blockedProtected || (PROTECTED_VIEWS.has(parsed.view) && (!user || !token))) {
        setActiveView('discover');
        updateLocationHash('discover');
        setAuthModalOpen(true);
        showToast('Please sign in to access your Visit List, Suggestions, or Profile.');
        return;
      }
      if (parsed.view === 'place-details' && parsed.placeId) {
        const match = places.find((p) => p.id === parsed.placeId);
        if (match) setSelectedPlace(match);
      }
      setActiveView(parsed.view);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [places, user, token, showToast]);

  // Automatic Re-Sync when backend reconnects
  useEffect(() => {
    async function checkReconnectAndSync() {
      try {
        await api.checkHealth();
        setIsOnline(true);
        if (user && token && token !== 'offline-demo-session' && hasPendingSync(user.user_id)) {
          await syncUserWorkspace(user, token, false);
        }
      } catch {
        setIsOnline(false);
      }
    }

    const onBrowserOnline = () => {
      checkReconnectAndSync();
    };
    window.addEventListener('online', onBrowserOnline);

    const interval = setInterval(() => {
      if (!isOnline || (user && hasPendingSync(user.user_id))) {
        checkReconnectAndSync();
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', onBrowserOnline);
      clearInterval(interval);
    };
  }, [isOnline, user, token, syncUserWorkspace]);

  const savedIds = useMemo(() => new Set(savedPlaces.map((p) => p.id)), [savedPlaces]);

  async function handleAuthSuccess(
    loggedUser: UserProfile,
    authToken: string,
    offlineDemo = false
  ) {
    // Clear any prior account's in-memory state immediately before hydrating the new account
    setSavedPlaces([]);
    setTripPlans([]);
    setSuggestions([]);
    setQuickTripPlace(null);
    setQuickTripPlanId(null);

    setUser(loggedUser);
    setToken(authToken);
    saveAuthSession({ user: loggedUser, token: authToken });
    if (offlineDemo) {
      setIsOnline(false);
      const existingCached = getCachedSavedPlaces(loggedUser.user_id);
      if (existingCached.length === 0) {
        const defaults = places.filter((p) => [1, 2, 5, 11, 19].includes(p.id));
        setCachedSavedPlaces(loggedUser.user_id, defaults);
        setSavedPlaces(defaults);
      } else {
        setSavedPlaces(existingCached);
      }
      setTripPlans(getCachedTripPlans(loggedUser.user_id));
      setSuggestions(getCachedSuggestions(loggedUser.user_id));
      showToast(`Signed in locally as ${loggedUser.name} (Offline Mode).`);
    } else {
      await syncUserWorkspace(loggedUser, authToken, true);
      showToast(`Welcome, ${loggedUser.name}!`);
    }
  }

  async function handleDemoQuickLogin() {
    try {
      const res = await api.demoLogin();
      await handleAuthSuccess(res.user, res.token, false);
    } catch (err) {
      if (err instanceof NetworkOfflineError) {
        const fallbackDemoUser: UserProfile = {
          user_id: 'user_101',
          name: 'Arjun – GLA Student',
          email: 'arjun.gla@mathurasafar.in',
          bio: 'B.Tech student at GLA University, Mathura exploring Braj Bhoomi heritage circuits on weekends.',
          preferred_home_base: 'GLA University / Chaumuhan, Mathura',
          role: 'student',
          is_demo: true,
        };
        await handleAuthSuccess(fallbackDemoUser, 'offline-demo-session', true);
      } else {
        showToast((err as Error).message);
      }
    }
  }

  async function handleLogout() {
    const activeToken = token;
    const activeUserId = user?.user_id;

    clearAuthSession();
    if (activeUserId) {
      clearUserWorkspaceStorage(activeUserId);
    }
    setUser(null);
    setToken(null);
    setSavedPlaces([]);
    setTripPlans([]);
    setSuggestions([]);
    setQuickTripPlace(null);
    setQuickTripPlanId(null);
    setAuthModalOpen(false);
    setGuideDrawerOpen(false);
    setMobileDrawerOpen(false);
    setActiveView('discover');
    updateLocationHash('discover');

    if (activeToken && activeToken !== 'offline-demo-session') {
      try {
        await api.logout(activeToken);
      } catch {
        // Session cleared locally; ignore network error during logout
      }
    }
    showToast('Signed out cleanly.');
  }

  async function handleToggleSave(place: Place) {
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }

    const uid = user.user_id;
    const currentlySaved = savedIds.has(place.id);
    const nextSaved = currentlySaved
      ? savedPlaces.filter((p) => p.id !== place.id)
      : [place, ...savedPlaces];

    setSavedPlaces(nextSaved);
    setCachedSavedPlaces(uid, nextSaved);

    if (token === 'offline-demo-session') {
      showToast(currentlySaved ? `Removed ${place.name}` : `Saved ${place.name} locally`);
      return;
    }

    try {
      if (currentlySaved) {
        await api.removeSavedPlace(token, place.id);
        showToast(`Removed ${place.name} from Visit List.`);
      } else {
        await api.savePlace(token, place.id);
        showToast(`Saved ${place.name} to Visit List.`);
      }
      setIsOnline(true);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleSessionExpired(err.message);
        return;
      }
      if (err instanceof NetworkOfflineError) {
        setIsOnline(false);
        const queue = getSyncQueue(uid);
        if (currentlySaved) {
          queue.saved_place_ids = queue.saved_place_ids.filter((id) => id !== place.id);
          if (!queue.deleted_saved_place_ids.includes(place.id)) {
            queue.deleted_saved_place_ids.push(place.id);
          }
        } else {
          queue.deleted_saved_place_ids = queue.deleted_saved_place_ids.filter(
            (id) => id !== place.id
          );
          if (!queue.saved_place_ids.includes(place.id)) {
            queue.saved_place_ids.push(place.id);
          }
        }
        setSyncQueue(uid, queue);
        showToast('Saved locally (Offline Mode – will sync automatically).');
      } else {
        showToast((err as Error).message);
      }
    }
  }

  async function handleClearSaved() {
    if (!user || !token) return;
    const uid = user.user_id;
    const removedIds = savedPlaces.map((p) => p.id);
    setSavedPlaces([]);
    setCachedSavedPlaces(uid, []);

    if (token === 'offline-demo-session') return;

    try {
      await api.clearSavedPlaces(token);
      showToast('Cleared saved visit list.');
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleSessionExpired(err.message);
        return;
      }
      if (err instanceof NetworkOfflineError) {
        setIsOnline(false);
        const queue = getSyncQueue(uid);
        queue.saved_place_ids = [];
        queue.deleted_saved_place_ids = Array.from(
          new Set([...queue.deleted_saved_place_ids, ...removedIds])
        );
        setSyncQueue(uid, queue);
      }
    }
  }

  async function handleCreateTripPlan(payload: {
    title: string;
    start_date: string | null;
    end_date: string | null;
    duration_days: number;
    days: TripPlanDay[];
  }): Promise<TripPlan | null> {
    if (!user || !token) {
      setAuthModalOpen(true);
      return null;
    }

    const uid = user.user_id;
    const clientSyncId = `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: TripPlan = {
      id: -Date.now(),
      client_sync_id: clientSyncId,
      user_id: uid,
      title: payload.title,
      start_date: payload.start_date,
      end_date: payload.end_date,
      duration_days: payload.duration_days,
      days: payload.days,
      updated_at: new Date().toISOString(),
    };

    if (token !== 'offline-demo-session') {
      try {
        const res = await api.createTripPlan(token, {
          ...payload,
          client_sync_id: clientSyncId,
        });
        const nextPlans = [res.trip_plan, ...tripPlans];
        setTripPlans(nextPlans);
        setCachedTripPlans(uid, nextPlans);
        setIsOnline(true);
        showToast(`Created "${res.trip_plan.title}".`);
        return res.trip_plan;
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
          return null;
        }
        if (!(err instanceof NetworkOfflineError)) {
          showToast((err as Error).message);
          return null;
        }
        setIsOnline(false);
      }
    }

    const nextPlans = [optimistic, ...tripPlans];
    setTripPlans(nextPlans);
    setCachedTripPlans(uid, nextPlans);
    const queue = getSyncQueue(uid);
    queue.trip_plans.push(optimistic);
    setSyncQueue(uid, queue);
    showToast('Trip created locally (Offline Mode – queued for sync).');
    return optimistic;
  }

  async function handleUpdateTripPlan(plan: TripPlan) {
    if (!user || !token) return;
    const uid = user.user_id;
    const updatedPlan: TripPlan = {
      ...plan,
      updated_at: new Date().toISOString(),
    };
    const nextPlans = tripPlans.map((p) => (p.id === plan.id ? updatedPlan : p));
    setTripPlans(nextPlans);
    setCachedTripPlans(uid, nextPlans);

    if (token !== 'offline-demo-session' && plan.id > 0) {
      try {
        const res = await api.updateTripPlan(token, plan.id, updatedPlan);
        const serverSynced = nextPlans.map((p) => (p.id === plan.id ? res.trip_plan : p));
        setTripPlans(serverSynced);
        setCachedTripPlans(uid, serverSynced);
        setIsOnline(true);
        showToast('Trip schedule saved to database.');
        return;
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
          return;
        }
        if (!(err instanceof NetworkOfflineError)) {
          showToast((err as Error).message);
          return;
        }
        setIsOnline(false);
      }
    }

    const queue = getSyncQueue(uid);
    const idx = queue.trip_plans.findIndex(
      (t) => t.id === updatedPlan.id || (t.client_sync_id && t.client_sync_id === updatedPlan.client_sync_id)
    );
    if (idx >= 0) {
      queue.trip_plans[idx] = updatedPlan;
    } else {
      queue.trip_plans.push(updatedPlan);
    }
    setSyncQueue(uid, queue);
    showToast('Trip edits saved locally (Offline Mode – queued for sync).');
  }

  async function handleDeleteTripPlan(planId: number) {
    if (!user || !token) return;
    const uid = user.user_id;
    const nextPlans = tripPlans.filter((p) => p.id !== planId);
    setTripPlans(nextPlans);
    setCachedTripPlans(uid, nextPlans);

    if (token !== 'offline-demo-session' && planId > 0) {
      try {
        await api.deleteTripPlan(token, planId);
        showToast('Trip plan deleted.');
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
        }
      }
    }
  }

  async function handleCloneItinerary(itinerary: ReadyItinerary) {
    if (!user || !token) {
      setAuthModalOpen(true);
      showToast('Sign in or use Demo Student Login to copy this itinerary.');
      return;
    }

    if (token !== 'offline-demo-session') {
      try {
        const res = await api.cloneItinerary(token, itinerary.id);
        const nextPlans = [res.trip_plan, ...tripPlans];
        setTripPlans(nextPlans);
        setCachedTripPlans(user.user_id, nextPlans);
        navigateTo('planner');
        showToast(`Copied "${itinerary.title}" into your Trip Planner.`);
        return;
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
          return;
        }
        if (!(err instanceof NetworkOfflineError)) {
          showToast((err as Error).message);
          return;
        }
        setIsOnline(false);
      }
    }

    // Offline clone fallback
    const days: TripPlanDay[] = itinerary.days.map((d, dIdx) => ({
      day: d.day || dIdx + 1,
      title: d.title,
      stops: d.stops.map((s, sIdx) => ({
        id: `stop-clone-${Date.now()}-${dIdx}-${sIdx}`,
        place_id: s.place_id,
        slot: s.slot,
        note: s.note,
      })),
    }));

    const created = await handleCreateTripPlan({
      title: `${itinerary.title} (My Plan)`,
      start_date: null,
      end_date: null,
      duration_days: itinerary.duration_days,
      days,
    });
    if (created) {
      navigateTo('planner');
    }
  }

  async function handleSubmitSuggestion(payload: {
    name: string;
    hindi_name?: string;
    area?: string;
    district?: string;
    state?: string;
    category?: string;
    description?: string;
    source_url?: string;
    note: string;
  }) {
    if (!user || !token) return;
    const uid = user.user_id;
    const syncId = `sug-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (token !== 'offline-demo-session') {
      try {
        const res = await api.createSuggestion(token, {
          ...payload,
          client_sync_id: syncId,
        });
        const next = [res.suggestion, ...suggestions];
        setSuggestions(next);
        setCachedSuggestions(uid, next);
        setIsOnline(true);
        return;
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleSessionExpired(err.message);
          return;
        }
        if (!(err instanceof NetworkOfflineError)) {
          throw err;
        }
        setIsOnline(false);
      }
    }

    const offlineSug: PlaceSuggestion = {
      id: -Date.now(),
      client_sync_id: syncId,
      user_id: uid,
      ...payload,
      status: 'pending_review',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const next = [offlineSug, ...suggestions];
    setSuggestions(next);
    setCachedSuggestions(uid, next);
    const queue = getSyncQueue(uid);
    queue.suggestions.push(offlineSug);
    setSyncQueue(uid, queue);
  }

  function handleQuickAddToTripRequest(place: Place) {
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }
    setQuickTripPlace(place);
    setQuickTripPlanId(tripPlans[0]?.id ?? null);
    setQuickTripSlot('Morning');
  }

  async function confirmQuickAddToTrip() {
    if (!quickTripPlace) return;
    const targetPlan = tripPlans.find((t) => t.id === quickTripPlanId);
    if (!targetPlan) {
      await handleCreateTripPlan({
        title: `Braj Trip – ${quickTripPlace.area}`,
        start_date: null,
        end_date: null,
        duration_days: 1,
        days: [
          {
            day: 1,
            title: `Day 1: ${quickTripPlace.area}`,
            stops: [
              {
                id: `stop-${Date.now()}`,
                place_id: quickTripPlace.id,
                slot: quickTripSlot,
                note: '',
              },
            ],
          },
        ],
      });
      setQuickTripPlace(null);
      navigateTo('planner');
      return;
    }

    const updatedDays = targetPlan.days.map((d, idx) =>
      idx === 0
        ? {
            ...d,
            stops: [
              ...d.stops,
              {
                id: `stop-${Date.now()}`,
                place_id: quickTripPlace.id,
                slot: quickTripSlot,
                note: '',
              },
            ],
          }
        : d
    );
    await handleUpdateTripPlan({
      ...targetPlan,
      days: updatedDays,
    });
    setQuickTripPlace(null);
  }

  function openPlaceDetails(place: Place) {
    setSelectedPlace(place);
    setActiveView('place-details');
    updateLocationHash('place-details', place.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const navItems: {
    id: AppView;
    label: string;
    icon: typeof Compass;
    badge?: string;
  }[] = [
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'place-details', label: 'Place Details', icon: MapPin },
    { id: 'yatra-guide', label: 'Plan Your Braj Yatra', icon: BookOpen },
    {
      id: 'planner',
      label: 'My Visit List & Planner',
      icon: Bookmark,
      badge: user ? String(savedPlaces.length) : undefined,
    },
    {
      id: 'suggest',
      label: user?.role === 'admin' ? 'Suggest & Admin' : 'Suggest a Place',
      icon: Lightbulb,
    },
    { id: 'profile', label: 'Profile & Sync', icon: User },
  ];

  const pendingSync = user ? hasPendingSync(user.user_id) : false;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FCFBF7] text-[#1F1A17]">
      {/* Left Sticky Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#EFEBE4] bg-white z-30">
        <div className="px-6 py-5 border-b border-[#EFEBE4]">
          <button
            type="button"
            onClick={() => navigateTo('discover')}
            className="text-left focus:outline-none"
          >
            <span className="font-display text-2xl font-bold tracking-tight text-[#1F1A17] block">
              Mathura Safar
            </span>
            <span className="text-[11px] font-medium text-[#B34A23] block mt-1">
              Curated for GLA Students &amp; Braj Pilgrims
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#C85A32]/10 text-[#B34A23]'
                    : 'text-[#4A3F37] hover:bg-[#F7F4EB] hover:text-[#1F1A17]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="text-[11px] font-mono tabular-nums text-[#6B5E54]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EFEBE4] space-y-2.5 bg-[#FCFBF7]">
          <button
            type="button"
            onClick={() => setGuideDrawerOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#1F1A17] hover:bg-[#362D28] text-white text-xs font-semibold py-2.5 px-3 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#E5A93C]" />
            <span>Ask Braj Guide</span>
          </button>
          <p className="text-[11px] text-[#8D7F73] text-center">
            {places.length} Braj Sites · {circuits.length} Circuits
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F1A17]/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#EFEBE4] flex flex-col z-10">
            <div className="px-5 py-4 border-b border-[#EFEBE4] flex items-center justify-between">
              <div>
                <div className="font-display text-xl font-bold text-[#1F1A17]">Mathura Safar</div>
                <div className="text-[11px] text-[#B34A23]">
                  Curated for GLA Students &amp; Braj Pilgrims
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 text-[#6B5E54]"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigateTo(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold ${
                      active ? 'bg-[#C85A32]/10 text-[#B34A23]' : 'text-[#4A3F37]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#EFEBE4] space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setGuideDrawerOpen(true);
                }}
                className="w-full rounded-lg bg-[#1F1A17] text-white text-xs font-semibold py-2.5"
              >
                Ask Braj Guide
              </button>
              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold py-2.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-68 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Global Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-[#EFEBE4] px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Search & Mobile Menu */}
            <div className="flex items-center gap-2.5 flex-1 min-w-[220px] max-w-md">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#EFEBE4] text-[#4A3F37]"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#8D7F73] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    if (activeView !== 'discover') navigateTo('discover');
                  }}
                  placeholder="Search Mathura, Vrindavan, Govardhan, Kunds..."
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] pl-8 pr-3 py-2 text-xs text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>
            </div>

            {/* Connection Status, Quick Help & Auth Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg border ${
                  isSyncing
                    ? 'border-[#DAA520] bg-[#DAA520]/10 text-[#6F4E00]'
                    : isOnline
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {isSyncing ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span className="whitespace-nowrap">Syncing Offline Changes...</span>
                  </>
                ) : isOnline ? (
                  <>
                    <Wifi className="w-3 h-3" />
                    <span className="whitespace-nowrap hidden sm:inline">
                      Online (Server Connected &amp; Synced)
                    </span>
                    <span className="whitespace-nowrap sm:hidden">Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" />
                    <span className="whitespace-nowrap">Offline / Local-Only Mode</span>
                  </>
                )}
              </div>

              {user && pendingSync && isOnline && !isSyncing && (
                <button
                  type="button"
                  onClick={() => token && syncUserWorkspace(user, token, false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#DAA520]/20 text-[#6F4E00] px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync Now</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setHelpModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] px-2.5 py-1.5 text-xs font-medium text-[#4A3F37] whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#C85A32]" />
                <span className="hidden sm:inline">Quick Help</span>
              </button>

              {user ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('profile')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] hover:border-[#C85A32] px-3 py-1.5 text-xs font-semibold text-[#1F1A17] whitespace-nowrap"
                  >
                    <User className="w-3.5 h-3.5 text-[#C85A32]" />
                    <span className="max-w-[120px] truncate">{user.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign Out"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EFEBE4] bg-white hover:bg-red-50 hover:text-red-700 px-2.5 py-1.5 text-xs font-semibold text-[#6B5E54] whitespace-nowrap"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDemoQuickLogin}
                    className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#DAA520] bg-[#DAA520]/10 hover:bg-[#DAA520]/20 px-3 py-1.5 text-xs font-semibold text-[#6F4E00] whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#B8860B]" />
                    <span>Demo Student (Arjun)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-4 sm:px-6 py-6 max-w-7xl w-full mx-auto">
          {activeView === 'discover' && (
            <DiscoverView
              places={places}
              loading={catalogLoading}
              searchQuery={globalSearch}
              onSearchChange={setGlobalSearch}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onSelectPlace={openPlaceDetails}
              onQuickAddToTrip={handleQuickAddToTripRequest}
              onOpenYatraGuide={() => navigateTo('yatra-guide')}
            />
          )}

          {activeView === 'place-details' && (
            <PlaceDetailsView
              place={selectedPlace}
              allPlaces={places}
              isSaved={savedIds.has(selectedPlace.id)}
              onToggleSave={handleToggleSave}
              onQuickAddToTrip={handleQuickAddToTripRequest}
              onSelectPlace={openPlaceDetails}
              onBack={() => navigateTo('discover')}
            />
          )}

          {activeView === 'yatra-guide' && (
            <YatraGuideView
              circuits={circuits}
              itineraries={itineraries}
              places={places}
              onSelectPlace={openPlaceDetails}
              onCloneItinerary={handleCloneItinerary}
            />
          )}

          {activeView === 'planner' && user && token && (
            <PlannerWorkspaceView
              key={user.user_id}
              user={user}
              allPlaces={places}
              savedPlaces={savedPlaces}
              tripPlans={tripPlans}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSelectPlace={openPlaceDetails}
              onRemoveSaved={async (placeId) => {
                const target = places.find((p) => p.id === placeId);
                if (target) await handleToggleSave(target);
              }}
              onClearSaved={handleClearSaved}
              onCreateTripPlan={handleCreateTripPlan}
              onUpdateTripPlan={handleUpdateTripPlan}
              onDeleteTripPlan={handleDeleteTripPlan}
              onOpenYatraGuide={() => navigateTo('yatra-guide')}
            />
          )}

          {activeView === 'suggest' && user && token && (
            <SuggestAndAdminView
              key={user.user_id}
              user={user}
              token={token}
              suggestions={suggestions}
              allPlaces={places}
              onOpenAuth={() => setAuthModalOpen(true)}
              onSubmitSuggestion={handleSubmitSuggestion}
              onPlacesRefresh={loadCatalog}
              onSessionExpired={handleSessionExpired}
            />
          )}

          {activeView === 'profile' && user && token && (
            <ProfileView
              key={user.user_id}
              user={user}
              token={token}
              savedCount={savedPlaces.length}
              tripCount={tripPlans.length}
              suggestionCount={suggestions.length}
              hasPendingOfflineSync={pendingSync}
              isSyncing={isSyncing}
              onOpenAuth={() => setAuthModalOpen(true)}
              onUserUpdated={(updated) => {
                setUser(updated);
                if (token) saveAuthSession({ user: updated, token });
              }}
              onTriggerSync={async () => {
                if (user && token) await syncUserWorkspace(user, token, false);
              }}
              onResetDemo={async () => {
                if (!token) return;
                try {
                  const res = await api.demoReset(token);
                  setUser(res.user);
                  saveAuthSession({ user: res.user, token });
                  clearSyncQueue(res.user.user_id);
                  await syncUserWorkspace(res.user, token, true);
                  showToast('Demo student account reset to default sample.');
                } catch (err) {
                  if (err instanceof AuthExpiredError) {
                    handleSessionExpired(err.message);
                  } else {
                    showToast((err as Error).message);
                  }
                }
              }}
              onSignOut={handleLogout}
              onSessionExpired={handleSessionExpired}
            />
          )}
        </main>
      </div>

      {/* Responsive Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#EFEBE4] grid grid-cols-5 px-1 py-1.5"
        aria-label="Mobile quick navigation"
      >
        {(
          [
            { id: 'discover', label: 'Discover', icon: Compass },
            { id: 'yatra-guide', label: 'Yatra', icon: BookOpen },
            { id: 'planner', label: 'Planner', icon: Bookmark },
            { id: 'suggest', label: 'Suggest', icon: Lightbulb },
            { id: 'profile', label: 'Profile', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`flex flex-col items-center justify-center py-1 text-[10px] font-semibold ${
                active ? 'text-[#C85A32]' : 'text-[#6B5E54]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Add to Trip Modal */}
      {quickTripPlace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/40 p-4">
          <div className="w-full max-w-sm rounded-[12px] bg-white border border-[#EFEBE4] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#1F1A17]">Add to Trip Plan</h3>
              <button
                type="button"
                onClick={() => setQuickTripPlace(null)}
                className="p-1 text-[#6B5E54]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4A3F37]">
              Adding <span className="font-semibold">{quickTripPlace.name}</span> ({quickTripPlace.area})
            </p>
            {tripPlans.length > 0 ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
                    Select Trip Plan
                  </label>
                  <select
                    value={quickTripPlanId ?? tripPlans[0].id}
                    onChange={(e) => setQuickTripPlanId(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17]"
                  >
                    {tripPlans.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
                    Time Slot (Day 1)
                  </label>
                  <select
                    value={quickTripSlot}
                    onChange={(e) =>
                      setQuickTripSlot(e.target.value as 'Morning' | 'Afternoon' | 'Evening')
                    }
                    className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17]"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6B5E54]">
                A new 1-day trip plan will be created automatically for this destination.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickTripPlace(null)}
                className="px-3 py-2 rounded-lg border border-[#EFEBE4] text-xs font-semibold text-[#4A3F37]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmQuickAddToTrip}
                className="px-4 py-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold"
              >
                Add Stop
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Banner */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 rounded-lg bg-[#1F1A17] text-white px-4 py-2.5 text-xs font-medium shadow-lg border border-white/10"
        >
          {toast}
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
      <QuickHelpModal isOpen={helpModalOpen} onClose={() => setHelpModalOpen(false)} />
      <BrajGuideDrawer
        isOpen={guideDrawerOpen}
        onClose={() => setGuideDrawerOpen(false)}
        onSelectPlace={openPlaceDetails}
      />
    </div>
  );
}
