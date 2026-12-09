import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  Info,
  MapPin,
  Plus,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { HeritageImage } from '../components/HeritageImage.tsx';
import { LeafletMap } from '../components/LeafletMap.tsx';
import { api } from '../services/api.ts';
import type { Place } from '../types/braj.ts';
import { haversineKm } from '../utils/haversine.ts';

interface PlaceDetailsViewProps {
  place: Place;
  allPlaces: Place[];
  isSaved: boolean;
  onToggleSave: (place: Place) => void;
  onQuickAddToTrip: (place: Place) => void;
  onSelectPlace: (place: Place) => void;
  onBack: () => void;
}

export function PlaceDetailsView({
  place,
  allPlaces,
  isSaved,
  onToggleSave,
  onQuickAddToTrip,
  onSelectPlace,
  onBack,
}: PlaceDetailsViewProps) {
  const [serverPlace, setServerPlace] = useState<Place>(place);
  const [nearbyPlaces, setNearbyPlaces] = useState<Place[]>([]);

  useEffect(() => {
    setServerPlace(place);
    const localNearby = allPlaces
      .filter((p) => p.id !== place.id)
      .map((p) => ({
        ...p,
        distance_km: haversineKm(place.latitude, place.longitude, p.latitude, p.longitude),
      }))
      .sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999))
      .slice(0, 6);
    setNearbyPlaces(localNearby);

    let cancelled = false;
    api
      .getPlaceById(place.id)
      .then((res) => {
        if (!cancelled) {
          setServerPlace(res.place);
          if (res.nearby_places?.length) {
            setNearbyPlaces(res.nearby_places);
          }
        }
      })
      .catch(() => {
        // Keep local Haversine computation seamlessly when offline
      });

    return () => {
      cancelled = true;
    };
  }, [place, allPlaces]);

  const mapMarkers = useMemo(
    () => [serverPlace, ...nearbyPlaces],
    [serverPlace, nearbyPlaces]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] px-3.5 py-2 text-xs font-semibold text-[#1F1A17] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Discover</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSave(serverPlace)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
              isSaved
                ? 'border-[#C85A32] bg-[#C85A32]/10 text-[#B34A23]'
                : 'border-[#EFEBE4] bg-white text-[#1F1A17] hover:bg-[#F7F4EB]'
            }`}
          >
            {isSaved ? (
              <BookmarkCheck className="w-4 h-4" />
            ) : (
              <Bookmark className="w-4 h-4" />
            )}
            <span>{isSaved ? 'Saved to Visit List' : 'Save to Visit List'}</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickAddToTrip(serverPlace)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-4 py-2 text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add to Trip Plan</span>
          </button>
        </div>
      </div>

      {/* Editorial Hero Split */}
      <section className="rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 bg-[#F7F4EB]">
            <HeritageImage
              src={serverPlace.image_url}
              alt={serverPlace.name}
              title={serverPlace.name}
              category={serverPlace.category}
              imageType={serverPlace.image_type}
              className="w-full h-64 lg:h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5E54]">
                <span className="font-semibold text-[#B34A23]">{serverPlace.area}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {serverPlace.district}, {serverPlace.state}
                </span>
                <span aria-hidden="true">·</span>
                <span>{serverPlace.category}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F1A17] leading-tight">
                {serverPlace.name}
              </h1>
              {serverPlace.hindi_name && (
                <p className="text-base text-[#8D7F73]">{serverPlace.hindi_name}</p>
              )}

              <p className="text-sm text-[#4A3F37] leading-relaxed max-w-2xl pt-1">
                {serverPlace.description}
              </p>
            </div>

            {/* Three-Tier Truth Verification Notice */}
            <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {serverPlace.verification_status === 'Verified' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      <span className="text-emerald-800">Verified Record</span>
                    </>
                  ) : serverPlace.verification_status === 'Partially Verified' ? (
                    <>
                      <Info className="w-4 h-4 text-amber-700" />
                      <span className="text-amber-800">
                        Partially Verified (Local Details Unconfirmed)
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-stone-600" />
                      <span className="text-stone-700">Information Not Verified Online</span>
                    </>
                  )}
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#8D7F73]">
                  Checked: {serverPlace.checked_on}
                </span>
              </div>

              <p className="text-xs text-[#4A3F37] leading-relaxed">
                {serverPlace.verification_note}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <a
                  href={serverPlace.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#C85A32] hover:underline"
                >
                  <span>Reference Source</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={serverPlace.map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#4A3F37] hover:text-[#C85A32]"
                >
                  <MapPin className="w-3 h-3" />
                  <span>OpenStreetMap ({serverPlace.coordinate_accuracy})</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Practical Information Table + Interactive Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFEBE4] bg-[#FCFBF7]">
            <h2 className="text-lg font-semibold text-[#1F1A17]">
              Visitor Logistics, Timings &amp; Local Guidelines
            </h2>
          </div>

          <dl className="divide-y divide-[#EFEBE4] text-sm">
            <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-xs font-semibold text-[#6B5E54]">Darshan / Visiting Hours</dt>
              <dd className="sm:col-span-2 text-xs text-[#1F1A17] leading-relaxed">
                {serverPlace.timings_info}
              </dd>
            </div>

            <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-xs font-semibold text-[#6B5E54]">Entry Fee &amp; Bookings</dt>
              <dd className="sm:col-span-2 text-xs text-[#1F1A17] leading-relaxed">
                {serverPlace.entry_fee_info}
              </dd>
            </div>

            <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-xs font-semibold text-[#6B5E54]">Access &amp; Route Notes</dt>
              <dd className="sm:col-span-2 text-xs text-[#1F1A17] leading-relaxed">
                {serverPlace.access_note}
              </dd>
            </div>

            {serverPlace.visitor_guidelines && (
              <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <dt className="text-xs font-semibold text-[#6B5E54]">Etiquette &amp; Cautions</dt>
                <dd className="sm:col-span-2 text-xs text-[#1F1A17] leading-relaxed">
                  {serverPlace.visitor_guidelines}
                </dd>
              </div>
            )}

            {serverPlace.food_hotel_info && (
              <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <dt className="text-xs font-semibold text-[#6B5E54]">Food &amp; Nearby Stays</dt>
                <dd className="sm:col-span-2 text-xs text-[#1F1A17] leading-relaxed">
                  {serverPlace.food_hotel_info}
                </dd>
              </div>
            )}

            <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <dt className="text-xs font-semibold text-[#6B5E54]">Coordinates</dt>
              <dd className="sm:col-span-2 text-xs font-mono tabular-nums text-[#4A3F37]">
                {serverPlace.latitude.toFixed(4)}, {serverPlace.longitude.toFixed(4)} (
                {serverPlace.coordinate_accuracy})
              </dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-5 space-y-3">
          <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-4 space-y-3">
            <h2 className="text-base font-semibold text-[#1F1A17]">
              Location &amp; Nearby Landmarks Map
            </h2>
            <LeafletMap
              places={mapMarkers}
              centerPlace={serverPlace}
              heightClass="h-[310px]"
              onSelectPlace={onSelectPlace}
            />
            <p className="text-[11px] text-[#6B5E54]">
              Primary pin marks {serverPlace.name}; surrounding pins show the 6 closest Braj sites.
            </p>
          </div>
        </section>
      </div>

      {/* Nearby Attractions Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F1A17]">
            Closest Nearby Attractions (Haversine Distance)
          </h2>
          <p className="text-xs text-[#6B5E54] mt-0.5">
            Straight-line geographic distances from {serverPlace.name}; allow extra local lane travel time.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {nearbyPlaces.map((np) => (
            <button
              key={np.id}
              type="button"
              onClick={() => onSelectPlace(np)}
              className="text-left rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden hover:border-[#C85A32] transition-colors flex flex-col"
            >
              <HeritageImage
                src={np.image_url}
                alt={np.name}
                title={np.name}
                category={np.category}
                imageType={np.image_type}
                className="w-full h-32 object-cover"
              />
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#6B5E54]">
                  <span className="font-semibold text-[#B34A23]">{np.area}</span>
                  <span className="font-mono tabular-nums">
                    {np.distance_km !== undefined ? `${np.distance_km} km away` : ''}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#1F1A17] leading-snug">{np.name}</h3>
                <p className="text-xs text-[#6B5E54] truncate">{np.category}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
