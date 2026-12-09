import {
  AlertCircle,
  Check,
  Compass,
  Copy,
  Download,
  MapPin,
  Route,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HeritageImage } from '../components/HeritageImage.tsx';
import type { Place, ReadyItinerary, TravelCircuit } from '../types/braj.ts';
import { downloadTextFile, formatReadyItineraryAsText } from '../utils/exporters.ts';

interface YatraGuideViewProps {
  circuits: TravelCircuit[];
  itineraries: ReadyItinerary[];
  places: Place[];
  onSelectPlace: (place: Place) => void;
  onCloneItinerary: (itinerary: ReadyItinerary) => Promise<void>;
}

export function YatraGuideView({
  circuits,
  itineraries,
  places,
  onSelectPlace,
  onCloneItinerary,
}: YatraGuideViewProps) {
  const [activeTab, setActiveTab] = useState<'itineraries' | 'circuits' | 'parikrama'>('itineraries');
  const [cloningId, setCloningId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const placeMap = useMemo(() => {
    const m = new Map<number, Place>();
    for (const p of places) m.set(p.id, p);
    return m;
  }, [places]);

  const touristItineraries = useMemo(
    () => itineraries.filter((it) => it.route_type !== 'Traditional Parikrama Guide'),
    [itineraries]
  );

  const parikramaGuides = useMemo(
    () => itineraries.filter((it) => it.route_type === 'Traditional Parikrama Guide'),
    [itineraries]
  );

  async function handleClone(it: ReadyItinerary) {
    setCloningId(it.id);
    try {
      await onCloneItinerary(it);
    } finally {
      setCloningId(null);
    }
  }

  async function handleCopyText(it: ReadyItinerary) {
    const text = formatReadyItineraryAsText(it, placeMap);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(it.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      downloadTextFile(`${it.slug}.txt`, text);
    }
  }

  function renderItineraryCard(it: ReadyItinerary) {
    return (
      <article
        key={it.id}
        className="rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-[#EFEBE4] bg-[#FCFBF7] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5E54]">
              <span className="font-semibold text-[#B34A23] tabular-nums">
                {it.duration_days} Day{it.duration_days > 1 ? 's' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{it.route_type}</span>
            </div>
            <h3 className="text-xl font-semibold text-[#1F1A17]">{it.title}</h3>
            <p className="text-xs sm:text-sm text-[#4A3F37] max-w-3xl leading-relaxed">
              {it.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleClone(it)}
              disabled={cloningId === it.id}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {cloningId === it.id ? 'Copying...' : 'Copy into My Trip Planner'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyText(it)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] text-[#1F1A17] px-3 py-2 text-xs font-semibold transition-colors"
            >
              {copiedId === it.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === it.id ? 'Copied' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${it.slug}.txt`,
                  formatReadyItineraryAsText(it, placeMap)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] text-[#1F1A17] px-3 py-2 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg bg-[#FCFBF7] border border-[#EFEBE4] p-3.5 space-y-1">
              <span className="font-semibold text-[#1F1A17] block">Transport &amp; Pacing</span>
              <span className="text-[#4A3F37] leading-relaxed">{it.transport_guidance}</span>
            </div>
            <div className="rounded-lg bg-[#FCFBF7] border border-[#EFEBE4] p-3.5 space-y-1">
              <span className="font-semibold text-[#1F1A17] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                <span>Visitor Cautions</span>
              </span>
              <span className="text-[#4A3F37] leading-relaxed">{it.visitor_cautions}</span>
            </div>
          </div>

          <div className="space-y-3">
            {it.days.map((d) => (
              <div
                key={d.day}
                className="rounded-lg border border-[#EFEBE4] overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[#F7F4EB] border-b border-[#EFEBE4] text-xs font-semibold text-[#1F1A17]">
                  Day {d.day}: {d.title}
                </div>
                <div className="divide-y divide-[#EFEBE4] bg-white">
                  {d.stops.map((stop, idx) => {
                    const p = stop.place || placeMap.get(stop.place_id);
                    return (
                      <div
                        key={`${d.day}-${idx}`}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {p && (
                            <button
                              type="button"
                              onClick={() => onSelectPlace(p)}
                              className="w-16 h-12 rounded-md overflow-hidden shrink-0 border border-[#EFEBE4] focus:outline-none"
                            >
                              <HeritageImage
                                src={p.image_url}
                                alt={p.name}
                                title={p.name}
                                category={p.category}
                                imageType={p.image_type}
                                compact
                                className="w-full h-full object-cover"
                              />
                            </button>
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-semibold text-[#B34A23] shrink-0">
                                {stop.slot}
                              </span>
                              {p ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectPlace(p)}
                                  className="font-semibold text-[#1F1A17] hover:text-[#C85A32] text-left transition-colors truncate"
                                >
                                  {p.name}
                                </button>
                              ) : (
                                <span className="font-semibold">Place #{stop.place_id}</span>
                              )}
                            </div>
                            {stop.note && (
                              <p className="text-xs text-[#6B5E54]">{stop.note}</p>
                            )}
                          </div>
                        </div>
                        {p && (
                          <span className="text-[11px] text-[#8D7F73] shrink-0">
                            {p.area} · {p.verification_status}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <header className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F1A17]">
            Plan Your Braj Yatra
          </h1>
          <p className="text-sm text-[#6B5E54] max-w-2xl">
            Browse all 5 structured Braj Travel Circuits and 8 ready-made day-wise itineraries, or copy any schedule directly into your editable Personal Trip Planner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F7F4EB] border border-[#EFEBE4] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('itineraries')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'itineraries'
                ? 'bg-white text-[#1F1A17] shadow-sm'
                : 'text-[#6B5E54] hover:text-[#1F1A17]'
            }`}
          >
            Ready-Made Itineraries ({touristItineraries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('circuits')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'circuits'
                ? 'bg-white text-[#1F1A17] shadow-sm'
                : 'text-[#6B5E54] hover:text-[#1F1A17]'
            }`}
          >
            5 Braj Circuits ({circuits.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('parikrama')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'parikrama'
                ? 'bg-white text-[#1F1A17] shadow-sm'
                : 'text-[#6B5E54] hover:text-[#1F1A17]'
            }`}
          >
            84 Kos &amp; Parikrama Guide
          </button>
        </div>
      </header>

      {activeTab === 'itineraries' && (
        <div className="space-y-5">
          {touristItineraries.map(renderItineraryCard)}
        </div>
      )}

      {activeTab === 'circuits' && (
        <div className="space-y-5">
          {circuits.map((circuit) => {
            const circuitPlaces =
              circuit.places && circuit.places.length > 0
                ? circuit.places
                : circuit.place_ids
                    .map((id) => placeMap.get(id))
                    .filter((p): p is Place => Boolean(p));

            return (
              <article
                key={circuit.id}
                className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#B34A23] font-semibold">
                    <Route className="w-4 h-4" />
                    <span>{circuit.areas_covered}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-[#1F1A17]">{circuit.title}</h2>
                  <p className="text-sm text-[#4A3F37] leading-relaxed max-w-3xl">
                    {circuit.description}
                  </p>
                </div>

                <div className="rounded-lg bg-[#FCFBF7] border border-[#EFEBE4] p-3.5 text-xs text-[#4A3F37]">
                  <span className="font-semibold text-[#1F1A17]">Travel Tips: </span>
                  {circuit.travel_tips}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#6B5E54] tabular-nums">
                    Ordered Landmarks in This Circuit ({circuitPlaces.length}):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {circuitPlaces.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSelectPlace(p)}
                        className="text-left flex items-center gap-2.5 p-2.5 rounded-lg border border-[#EFEBE4] hover:border-[#C85A32] bg-white transition-colors"
                      >
                        <div className="w-14 h-11 rounded overflow-hidden shrink-0 border border-[#EFEBE4]">
                          <HeritageImage
                            src={p.image_url}
                            alt={p.name}
                            title={p.name}
                            category={p.category}
                            imageType={p.image_type}
                            compact
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-mono font-semibold text-[#B34A23] tabular-nums">
                            #{String(idx + 1).padStart(2, '0')} · {p.area}
                          </div>
                          <div className="text-xs font-semibold text-[#1F1A17] truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] text-[#6B5E54] truncate">
                            {p.category}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeTab === 'parikrama' && (
        <div className="space-y-5">
          <div className="rounded-[12px] bg-[#F7F4EB] border border-[#EFEBE4] p-5 flex items-start gap-3">
            <Compass className="w-5 h-5 text-[#C85A32] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-[#4A3F37] leading-relaxed">
              <p className="font-semibold text-[#1F1A17] text-sm">
                Traditional Pilgrimage Parikrama vs. Standard Road Itineraries
              </p>
              <p>
                The 21 km (7 Kos) Govardhan Parikrama and the multi-week 84 Kos (~252 km) Chaurasi Kos Braj Mandal Parikrama follow traditional walking circuits linking the Dwadash Vans and bordering Rajasthan/Haryana kunds. We deliberately avoid inventing rigid highway transit clocks or temporary pandal schedules—verify local parikrama dates and Yamuna crossings on-site.
              </p>
            </div>
          </div>

          {parikramaGuides.map(renderItineraryCard)}

          <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-3">
            <h3 className="text-lg font-semibold text-[#1F1A17] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#C85A32]" />
              <span>All Dwadash Van (12 Sacred Forests) Entries in Catalog</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {places
                .filter((p) => p.category === 'Dwadash Van & Sacred Groves')
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPlace(p)}
                    className="text-left flex items-center gap-2.5 p-2.5 rounded-lg border border-[#EFEBE4] hover:border-[#C85A32] transition-colors"
                  >
                    <div className="w-14 h-11 rounded overflow-hidden shrink-0 border border-[#EFEBE4]">
                      <HeritageImage
                        src={p.image_url}
                        alt={p.name}
                        title={p.name}
                        category={p.category}
                        imageType={p.image_type}
                        compact
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1F1A17] truncate">{p.name}</div>
                      <div className="text-[11px] text-[#6B5E54] mt-0.5 truncate">
                        {p.area}, {p.state}
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
