import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Calendar,
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HeritageImage } from '../components/HeritageImage.tsx';
import type { Place, TripPlan, TripPlanDay, UserProfile } from '../types/braj.ts';
import { downloadTextFile, formatTripPlanAsText } from '../utils/exporters.ts';

interface PlannerWorkspaceViewProps {
  user: UserProfile | null;
  allPlaces: Place[];
  savedPlaces: Place[];
  tripPlans: TripPlan[];
  onOpenAuth: () => void;
  onSelectPlace: (place: Place) => void;
  onRemoveSaved: (placeId: number) => Promise<void>;
  onClearSaved: () => Promise<void>;
  onCreateTripPlan: (payload: {
    title: string;
    start_date: string | null;
    end_date: string | null;
    duration_days: number;
    days: TripPlanDay[];
  }) => Promise<TripPlan | null>;
  onUpdateTripPlan: (plan: TripPlan) => Promise<void>;
  onDeleteTripPlan: (planId: number) => Promise<void>;
  onOpenYatraGuide: () => void;
}

export function PlannerWorkspaceView({
  user,
  allPlaces,
  savedPlaces,
  tripPlans,
  onOpenAuth,
  onSelectPlace,
  onRemoveSaved,
  onClearSaved,
  onCreateTripPlan,
  onUpdateTripPlan,
  onDeleteTripPlan,
  onOpenYatraGuide,
}: PlannerWorkspaceViewProps) {
  const [subTab, setSubTab] = useState<'saved' | 'planner'>('planner');
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [draftPlan, setDraftPlan] = useState<TripPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [addPlaceDay, setAddPlaceDay] = useState<number>(1);
  const [addPlaceId, setAddPlaceId] = useState<number>(allPlaces[0]?.id || 1);
  const [addPlaceSlot, setAddPlaceSlot] = useState<'Morning' | 'Afternoon' | 'Evening'>('Morning');

  const placeMap = useMemo(() => {
    const m = new Map<number, Place>();
    for (const p of allPlaces) m.set(p.id, p);
    return m;
  }, [allPlaces]);

  useEffect(() => {
    if (tripPlans.length === 0) {
      setSelectedPlanId(null);
      setDraftPlan(null);
      return;
    }
    const found = tripPlans.find((t) => t.id === selectedPlanId) || tripPlans[0];
    setSelectedPlanId(found.id);
    setDraftPlan(structuredClone(found));
  }, [tripPlans, selectedPlanId]);

  if (!user) {
    return (
      <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#F7F4EB] flex items-center justify-center text-[#C85A32]">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-semibold text-[#1F1A17]">
          Personal Visit List &amp; Trip Planner
        </h1>
        <p className="text-sm text-[#6B5E54] max-w-md mx-auto leading-relaxed">
          Sign in or try the instant Public Demo Student Login (Arjun) to save Braj destinations, clone multi-day itineraries, reorder stops, and sync offline changes.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-5 py-2.5 transition-colors"
          >
            Sign In / Demo Student Login
          </button>
          <button
            type="button"
            onClick={onOpenYatraGuide}
            className="rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] text-[#1F1A17] text-xs font-semibold px-4 py-2.5 transition-colors"
          >
            Browse Ready-Made Itineraries
          </button>
        </div>
      </div>
    );
  }

  async function handleCreateBlankTrip() {
    const created = await onCreateTripPlan({
      title: `My Braj Yatra (${tripPlans.length + 1})`,
      start_date: null,
      end_date: null,
      duration_days: 1,
      days: [{ day: 1, title: 'Day 1: Mathura & Vrindavan', stops: [] }],
    });
    if (created) {
      setSelectedPlanId(created.id);
      setSubTab('planner');
    }
  }

  function updateDraftDay(dayNumber: number, updater: (day: TripPlanDay) => TripPlanDay) {
    if (!draftPlan) return;
    setDraftPlan({
      ...draftPlan,
      days: draftPlan.days.map((d) => (d.day === dayNumber ? updater(d) : d)),
    });
  }

  function moveStop(dayNumber: number, idx: number, direction: -1 | 1) {
    updateDraftDay(dayNumber, (d) => {
      const target = idx + direction;
      if (target < 0 || target >= d.stops.length) return d;
      const copy = [...d.stops];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...d, stops: copy };
    });
  }

  function removeStop(dayNumber: number, stopId: string) {
    updateDraftDay(dayNumber, (d) => ({
      ...d,
      stops: d.stops.filter((s) => s.id !== stopId),
    }));
  }

  function addStopToDay() {
    if (!draftPlan) return;
    const targetDay =
      draftPlan.days.find((d) => d.day === addPlaceDay)?.day ?? draftPlan.days[0]?.day ?? 1;
    updateDraftDay(targetDay, (d) => ({
      ...d,
      stops: [
        ...d.stops,
        {
          id: `stop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          place_id: addPlaceId,
          slot: addPlaceSlot,
          note: '',
        },
      ],
    }));
  }

  function addNewDay() {
    if (!draftPlan) return;
    const nextNum = draftPlan.days.length + 1;
    setDraftPlan({
      ...draftPlan,
      duration_days: nextNum,
      days: [
        ...draftPlan.days,
        { day: nextNum, title: `Day ${nextNum}`, stops: [] },
      ],
    });
  }

  async function handleSaveDraft() {
    if (!draftPlan) return;
    setSaving(true);
    try {
      await onUpdateTripPlan({
        ...draftPlan,
        duration_days: draftPlan.days.length,
        updated_at: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPlanText() {
    if (!draftPlan) return;
    const text = formatTripPlanAsText(draftPlan, placeMap);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      downloadTextFile(`trip-${draftPlan.id}.txt`, text);
    }
  }

  return (
    <div className="space-y-6">
      <header className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F1A17]">
            My Visit List &amp; Trip Planner
          </h1>
          <p className="text-xs sm:text-sm text-[#6B5E54] mt-1">
            Signed in as <span className="font-semibold text-[#1F1A17]">{user.name}</span> · Saved Places &amp; Multi-Day Schedules
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F7F4EB] border border-[#EFEBE4] shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('planner')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'planner'
                ? 'bg-white text-[#1F1A17] shadow-sm'
                : 'text-[#6B5E54] hover:text-[#1F1A17]'
            }`}
          >
            Trip Planner ({tripPlans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('saved')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'saved'
                ? 'bg-white text-[#1F1A17] shadow-sm'
                : 'text-[#6B5E54] hover:text-[#1F1A17]'
            }`}
          >
            Saved Places ({savedPlaces.length})
          </button>
        </div>
      </header>

      {subTab === 'saved' ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#6B5E54] tabular-nums">
              {savedPlaces.length} saved Braj destination(s) in your visit list
            </p>
            {savedPlaces.length > 0 && (
              <button
                type="button"
                onClick={() => onClearSaved()}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Clear All Saved
              </button>
            )}
          </div>

          {savedPlaces.length === 0 ? (
            <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-2">
              <Bookmark className="w-6 h-6 text-[#8D7F73] mx-auto" />
              <h2 className="text-lg font-semibold text-[#1F1A17]">No saved places yet</h2>
              <p className="text-xs text-[#6B5E54]">
                Bookmark destinations from Discover or Place Details to build your personal visit list.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedPlaces.map((p) => (
                <article
                  key={p.id}
                  className="rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlace(p)}
                    className="text-left"
                  >
                    <HeritageImage
                      src={p.image_url}
                      alt={p.name}
                      title={p.name}
                      category={p.category}
                      imageType={p.image_type}
                      className="w-full h-36 object-cover"
                    />
                  </button>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-[#6B5E54]">
                        <span className="font-semibold text-[#B34A23]">{p.area}</span> · {p.category}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectPlace(p)}
                        className="text-left text-base font-semibold text-[#1F1A17] hover:text-[#C85A32] mt-1"
                      >
                        {p.name}
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EFEBE4]">
                      <button
                        type="button"
                        onClick={() => {
                          if (draftPlan) {
                            setAddPlaceId(p.id);
                            setSubTab('planner');
                          }
                        }}
                        className="text-xs font-semibold text-[#C85A32] hover:underline"
                      >
                        Use in Trip Planner →
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSaved(p.id)}
                        className="inline-flex items-center gap-1 text-xs text-[#6B5E54] hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Trip Plan Selector */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1F1A17]">Your Trip Plans</h2>
                <button
                  type="button"
                  onClick={handleCreateBlankTrip}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-3 py-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Trip</span>
                </button>
              </div>

              {tripPlans.length === 0 ? (
                <div className="text-xs text-[#6B5E54] py-4 space-y-2">
                  <p>No personal trips yet. Create one or copy a ready-made Braj itinerary.</p>
                  <button
                    type="button"
                    onClick={onOpenYatraGuide}
                    className="font-semibold text-[#C85A32] hover:underline"
                  >
                    Browse 8 Ready-Made Itineraries →
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {tripPlans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedPlanId === plan.id
                          ? 'border-[#C85A32] bg-[#FCFBF7]'
                          : 'border-[#EFEBE4] hover:bg-[#FCFBF7]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1F1A17] line-clamp-1">
                        {plan.title}
                      </div>
                      <div className="text-[11px] text-[#6B5E54] mt-1 tabular-nums">
                        {plan.duration_days} Day{plan.duration_days > 1 ? 's' : ''}
                        {plan.start_date ? ` · Starts ${plan.start_date}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>

          {/* Right Active Trip Editor */}
          <section className="lg:col-span-8">
            {!draftPlan ? (
              <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-3">
                <Calendar className="w-6 h-6 text-[#8D7F73] mx-auto" />
                <h2 className="text-lg font-semibold text-[#1F1A17]">
                  Select or Create a Trip Plan
                </h2>
                <p className="text-xs text-[#6B5E54]">
                  You can also copy any of our 8 Ready-Made Itineraries from Plan Your Braj Yatra.
                </p>
              </div>
            ) : (
              <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-5 sm:p-6 space-y-6">
                {/* Metadata & Action Toolbar */}
                <div className="space-y-4 pb-5 border-b border-[#EFEBE4]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-semibold text-[#1F1A17]">Edit Trip Schedule</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyPlanText}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] px-3 py-2 text-xs font-semibold text-[#1F1A17] hover:bg-[#F7F4EB]"
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copied ? 'Copied' : 'Share Text'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${draftPlan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
                            JSON.stringify(draftPlan, null, 2),
                            'application/json'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] px-3 py-2 text-xs font-semibold text-[#1F1A17] hover:bg-[#F7F4EB]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>JSON</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteTripPlan(draftPlan.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
                        Trip Title
                      </label>
                      <input
                        type="text"
                        value={draftPlan.title}
                        onChange={(e) => setDraftPlan({ ...draftPlan, title: e.target.value })}
                        className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={draftPlan.start_date || ''}
                        onChange={(e) =>
                          setDraftPlan({ ...draftPlan, start_date: e.target.value || null })
                        }
                        className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={draftPlan.end_date || ''}
                        onChange={(e) =>
                          setDraftPlan({ ...draftPlan, end_date: e.target.value || null })
                        }
                        className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                      />
                    </div>
                  </div>
                </div>

                {/* Add Place to Day Bar */}
                <div className="rounded-lg bg-[#FCFBF7] border border-[#EFEBE4] p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#1F1A17]">Add Destination Stop</p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <select
                      value={addPlaceId}
                      onChange={(e) => setAddPlaceId(Number(e.target.value))}
                      className="sm:col-span-5 rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                    >
                      {allPlaces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.area})
                        </option>
                      ))}
                    </select>
                    <select
                      value={addPlaceDay}
                      onChange={(e) => setAddPlaceDay(Number(e.target.value))}
                      className="sm:col-span-3 rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                    >
                      {draftPlan.days.map((d) => (
                        <option key={d.day} value={d.day}>
                          Day {d.day}
                        </option>
                      ))}
                    </select>
                    <select
                      value={addPlaceSlot}
                      onChange={(e) =>
                        setAddPlaceSlot(e.target.value as 'Morning' | 'Afternoon' | 'Evening')
                      }
                      className="sm:col-span-2 rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Evening">Evening</option>
                    </select>
                    <button
                      type="button"
                      onClick={addStopToDay}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-3 py-2 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Days & Reorderable Stops */}
                <div className="space-y-4">
                  {draftPlan.days.map((d) => (
                    <div
                      key={d.day}
                      className="rounded-lg border border-[#EFEBE4] overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-[#F7F4EB] border-b border-[#EFEBE4] flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={d.title}
                          onChange={(e) =>
                            updateDraftDay(d.day, (curr) => ({ ...curr, title: e.target.value }))
                          }
                          className="bg-transparent text-xs font-semibold text-[#1F1A17] focus:outline-none flex-1"
                        />
                        <span className="text-[11px] text-[#6B5E54] tabular-nums">
                          {d.stops.length} stop(s)
                        </span>
                      </div>

                      {d.stops.length === 0 ? (
                        <div className="p-4 text-xs text-[#8D7F73]">
                          No stops scheduled for Day {d.day} yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#EFEBE4]">
                          {d.stops.map((stop, idx) => {
                            const placeObj = placeMap.get(stop.place_id);
                            return (
                              <div key={stop.id} className="p-3.5 space-y-2 bg-white">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {placeObj && (
                                      <button
                                        type="button"
                                        onClick={() => onSelectPlace(placeObj)}
                                        className="w-12 h-10 rounded overflow-hidden shrink-0 border border-[#EFEBE4]"
                                      >
                                        <HeritageImage
                                          src={placeObj.image_url}
                                          alt={placeObj.name}
                                          title={placeObj.name}
                                          category={placeObj.category}
                                          imageType={placeObj.image_type}
                                          compact
                                          className="w-full h-full object-cover"
                                        />
                                      </button>
                                    )}
                                    <select
                                      value={stop.slot}
                                      onChange={(e) =>
                                        updateDraftDay(d.day, (curr) => ({
                                          ...curr,
                                          stops: curr.stops.map((s) =>
                                            s.id === stop.id
                                              ? {
                                                  ...s,
                                                  slot: e.target.value as
                                                    | 'Morning'
                                                    | 'Afternoon'
                                                    | 'Evening',
                                                }
                                              : s
                                          ),
                                        }))
                                      }
                                      className="rounded border border-[#EFEBE4] bg-[#FCFBF7] px-2 py-1 text-[11px] font-mono font-semibold text-[#B34A23]"
                                    >
                                      <option value="Morning">Morning</option>
                                      <option value="Afternoon">Afternoon</option>
                                      <option value="Evening">Evening</option>
                                    </select>

                                    {placeObj ? (
                                      <button
                                        type="button"
                                        onClick={() => onSelectPlace(placeObj)}
                                        className="text-xs font-semibold text-[#1F1A17] hover:text-[#C85A32] truncate text-left"
                                      >
                                        {placeObj.name} ({placeObj.area})
                                      </button>
                                    ) : (
                                      <span className="text-xs font-semibold">
                                        Place #{stop.place_id}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => moveStop(d.day, idx, -1)}
                                      disabled={idx === 0}
                                      className="px-2 py-1 rounded border border-[#EFEBE4] text-[11px] text-[#4A3F37] hover:bg-[#F7F4EB] disabled:opacity-40 inline-flex items-center gap-1"
                                      title="Move Up"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                      <span>Up</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveStop(d.day, idx, 1)}
                                      disabled={idx === d.stops.length - 1}
                                      className="px-2 py-1 rounded border border-[#EFEBE4] text-[11px] text-[#4A3F37] hover:bg-[#F7F4EB] disabled:opacity-40 inline-flex items-center gap-1"
                                      title="Move Down"
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                      <span>Down</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeStop(d.day, stop.id)}
                                      className="p-1.5 rounded border border-[#EFEBE4] text-[#6B5E54] hover:text-red-700 hover:bg-red-50"
                                      aria-label="Remove stop"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  value={stop.note}
                                  onChange={(e) =>
                                    updateDraftDay(d.day, (curr) => ({
                                      ...curr,
                                      stops: curr.stops.map((s) =>
                                        s.id === stop.id ? { ...s, note: e.target.value } : s
                                      ),
                                    }))
                                  }
                                  placeholder="Add personal transport, prasad, or timing reminder..."
                                  className="w-full rounded border border-[#EFEBE4] bg-[#FCFBF7] px-2.5 py-1.5 text-xs text-[#4A3F37] focus:outline-none focus:border-[#C85A32]"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addNewDay}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#D9CFC2] hover:border-[#C85A32] px-4 py-2 text-xs font-semibold text-[#4A3F37] hover:text-[#C85A32] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Day {draftPlan.days.length + 1}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
