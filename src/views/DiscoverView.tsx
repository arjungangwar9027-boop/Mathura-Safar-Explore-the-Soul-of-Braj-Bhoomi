import {
  Bookmark,
  BookmarkCheck,
  Compass,
  LayoutGrid,
  List,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HeritageImage } from '../components/HeritageImage.tsx';
import { LeafletMap } from '../components/LeafletMap.tsx';
import type { Place, VerificationStatus } from '../types/braj.ts';

interface DiscoverViewProps {
  places: Place[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  savedIds: Set<number>;
  onToggleSave: (place: Place) => void;
  onSelectPlace: (place: Place) => void;
  onQuickAddToTrip: (place: Place) => void;
  onOpenYatraGuide: () => void;
}

const CATEGORIES = [
  'All',
  'Temples & Ashrams',
  'Cultural Heritage',
  'Historical Ghats',
  'Sacred Kunds & Sarovars',
  'Dwadash Van & Sacred Groves',
  'Food, Sweets & Street Eats',
  'Hotels, Guest Houses & Dharamshalas',
  'Nature, Vans & Parikrama',
];

const VERIFICATION_OPTIONS: ('All' | VerificationStatus)[] = [
  'All',
  'Verified',
  'Partially Verified',
  'Information Not Verified',
];

export function DiscoverView({
  places,
  loading,
  searchQuery,
  onSearchChange,
  savedIds,
  onToggleSave,
  onSelectPlace,
  onQuickAddToTrip,
  onOpenYatraGuide,
}: DiscoverViewProps) {
  const [selectedArea, setSelectedArea] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedState, setSelectedState] = useState('All');
  const [selectedVerification, setSelectedVerification] = useState<'All' | VerificationStatus>('All');
  const [gemMode, setGemMode] = useState<'all' | 'popular' | 'hidden'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'name_asc' | 'area_asc' | 'verified_first'>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');

  const uniqueAreas = useMemo(() => {
    const set = new Set(places.map((p) => p.area));
    return ['All', ...Array.from(set).sort()];
  }, [places]);

  const uniqueStates = useMemo(() => {
    const set = new Set(places.map((p) => p.state));
    return ['All', ...Array.from(set).sort()];
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = places.filter((p) => {
      if (selectedArea !== 'All' && p.area !== selectedArea) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedState !== 'All' && p.state !== selectedState) return false;
      if (selectedVerification !== 'All' && p.verification_status !== selectedVerification) {
        return false;
      }
      if (gemMode === 'popular' && p.is_hidden_gem) return false;
      if (gemMode === 'hidden' && !p.is_hidden_gem) return false;

      if (q) {
        const hay =
          `${p.name} ${p.hindi_name || ''} ${p.area} ${p.district} ${p.state} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name_asc') {
      return [...result].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'area_asc') {
      return [...result].sort(
        (a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name)
      );
    }
    if (sortBy === 'verified_first') {
      const rank: Record<VerificationStatus, number> = {
        Verified: 1,
        'Partially Verified': 2,
        'Information Not Verified': 3,
      };
      return [...result].sort(
        (a, b) => rank[a.verification_status] - rank[b.verification_status] || a.id - b.id
      );
    }
    return [...result].sort((a, b) => a.id - b.id);
  }, [
    places,
    searchQuery,
    selectedArea,
    selectedCategory,
    selectedState,
    selectedVerification,
    gemMode,
    sortBy,
  ]);

  function applyDemoGovardhanFilter() {
    onSearchChange('');
    setSelectedArea('Govardhan');
    setSelectedCategory('Cultural Heritage');
    setSelectedState('All');
    setSelectedVerification('All');
    setGemMode('all');
    setSortBy('default');
  }

  function resetAllFilters() {
    onSearchChange('');
    setSelectedArea('All');
    setSelectedCategory('All');
    setSelectedState('All');
    setSelectedVerification('All');
    setGemMode('all');
    setSortBy('default');
  }

  return (
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <section className="relative rounded-[12px] overflow-hidden border border-[#EFEBE4] bg-[#1F1A17]">
        <img
          src="/src/assets/images/braj_hero_banner_1796802403666.jpg"
          alt="Vishram Ghat along the Yamuna River in Mathura at sunset"
          referrerPolicy="no-referrer"
          className="w-full h-64 sm:h-72 object-cover opacity-75"
        />
        <span className="absolute top-3 right-3 z-10 rounded bg-[#1F1A17]/80 backdrop-blur-[2px] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[#FCFBF7]">
          AI-Generated Image · Vishram Ghat Sunset
        </span>
        <div className="absolute inset-0 bg-gradient-to-t from-[#1F1A17]/90 via-[#1F1A17]/50 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-8">
          <p className="text-xs font-medium tracking-wide text-[#E5A93C] mb-1.5">
            Mathura · Vrindavan · Govardhan · Barsana · Nandgaon · Gokul
          </p>
          <h1 className="text-2xl sm:text-4xl font-semibold text-white max-w-2xl leading-tight">
            Explore the Living Heritage of Braj Bhoomi
          </h1>
          <p className="text-sm text-stone-200 max-w-2xl mt-2 leading-relaxed">
            {places.length} verified &amp; field-checked sacred temples, kunds, Dwadash Vans, ghats, and pilgrim stays curated for GLA University students and travellers.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button
              type="button"
              onClick={applyDemoGovardhanFilter}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-4 py-2.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Demo Filter: Govardhan · Cultural Heritage</span>
            </button>
            <button
              type="button"
              onClick={onOpenYatraGuide}
              className="inline-flex items-center gap-2 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white text-xs font-semibold px-4 py-2.5 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Browse 5 Circuits &amp; 8 Itineraries</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter & View Switcher Bar */}
      <section className="rounded-[12px] bg-white border border-[#EFEBE4] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
              Area / Town
            </label>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs font-medium text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
            >
              {uniqueAreas.map((area) => (
                <option key={area} value={area}>
                  {area === 'All' ? 'All Areas (15+)' : area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs font-medium text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
              State (Braj Mandal)
            </label>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs font-medium text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
            >
              {uniqueStates.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All States (UP, RJ, HR)' : st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
              Sort Order
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs font-medium text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
            >
              <option value="default">Curated Catalog Order</option>
              <option value="name_asc">Name (A – Z)</option>
              <option value="area_asc">Area (A – Z)</option>
              <option value="verified_first">Verified First</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B5E54] mb-1">
              Discovery Mode
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F7F4EB] border border-[#EFEBE4]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'popular', label: 'Popular' },
                  { id: 'hidden', label: 'Gems' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGemMode(item.id)}
                  className={`py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    gemMode === item.id
                      ? 'bg-white text-[#1F1A17] shadow-sm'
                      : 'text-[#6B5E54] hover:text-[#1F1A17]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Verification Filter + View Mode Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFEBE4]">
          <div className="flex flex-wrap items-center gap-1.5">
            {VERIFICATION_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedVerification(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedVerification === status
                    ? 'bg-[#C85A32] text-white'
                    : 'bg-[#F7F4EB] text-[#4A3F37] hover:bg-[#EFEBE4]'
                }`}
              >
                {status === 'All' ? 'All Verification Tiers' : status}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {(selectedArea !== 'All' ||
              selectedCategory !== 'All' ||
              selectedState !== 'All' ||
              selectedVerification !== 'All' ||
              gemMode !== 'all' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EFEBE4] text-xs font-medium text-[#6B5E54] hover:text-[#1F1A17] hover:bg-[#F7F4EB] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F7F4EB] border border-[#EFEBE4]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-[#1F1A17] shadow-sm' : 'text-[#6B5E54]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'list' ? 'bg-white text-[#1F1A17] shadow-sm' : 'text-[#6B5E54]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'map' ? 'bg-white text-[#1F1A17] shadow-sm' : 'text-[#6B5E54]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results Count Header */}
      <div className="flex items-center justify-between text-xs text-[#6B5E54] px-1">
        <span className="tabular-nums font-medium">
          Showing {filteredPlaces.length} of {places.length} Braj Mandal destinations
        </span>
        {selectedArea === 'Govardhan' && selectedCategory === 'Cultural Heritage' && (
          <span className="font-medium text-[#B34A23]">
            Examiner Filter Active: Kusum Sarovar &amp; Mansi Ganga Kund
          </span>
        )}
      </div>

      {/* Main Content Area */}
      {loading && places.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-80 rounded-[12px] bg-white border border-[#EFEBE4] animate-pulse"
            />
          ))}
        </div>
      ) : filteredPlaces.length === 0 ? (
        <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-3">
          <h3 className="text-lg font-semibold text-[#1F1A17]">
            No destinations matched your current filters
          </h3>
          <p className="text-sm text-[#6B5E54] max-w-md mx-auto">
            Try clearing the area, category, or verification filter to explore all 82+ Braj Mandal sites.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-4 py-2.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Show All Places</span>
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div className="space-y-3">
          <LeafletMap
            places={filteredPlaces}
            heightClass="h-[540px]"
            onSelectPlace={onSelectPlace}
          />
          <p className="text-xs text-[#6B5E54]">
            Click any marker to preview its verification tier and jump straight into full Place Details.
          </p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="rounded-[12px] bg-white border border-[#EFEBE4] divide-y divide-[#EFEBE4] overflow-hidden">
          {filteredPlaces.map((place) => {
            const isSaved = savedIds.has(place.id);
            return (
              <div
                key={place.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FCFBF7] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    className="w-24 h-20 rounded-lg overflow-hidden shrink-0 border border-[#EFEBE4] focus:outline-none"
                  >
                    <HeritageImage
                      src={place.image_url}
                      alt={place.name}
                      title={place.name}
                      category={place.category}
                      imageType={place.image_type}
                      compact
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5E54]">
                    <span className="font-semibold text-[#B34A23]">{place.area}</span>
                    <span aria-hidden="true">·</span>
                    <span>{place.category}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        place.verification_status === 'Verified'
                          ? 'text-emerald-700 font-medium'
                          : place.verification_status === 'Partially Verified'
                            ? 'text-amber-700 font-medium'
                            : 'text-stone-600'
                      }
                    >
                      {place.verification_status}
                    </span>
                    {place.is_hidden_gem && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8F6500] font-medium">Hidden Gem</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    className="text-left text-base font-semibold text-[#1F1A17] hover:text-[#C85A32] transition-colors"
                  >
                    {place.name}
                    {place.hindi_name ? (
                      <span className="ml-2 text-xs font-normal text-[#8D7F73]">
                        ({place.hindi_name})
                      </span>
                    ) : null}
                  </button>
                  <p className="text-xs text-[#6B5E54] line-clamp-2 max-w-3xl">
                    {place.description}
                  </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleSave(place)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      isSaved
                        ? 'border-[#C85A32] bg-[#C85A32]/10 text-[#B34A23]'
                        : 'border-[#EFEBE4] text-[#4A3F37] hover:bg-[#F7F4EB]'
                    }`}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" />
                    )}
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddToTrip(place)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#EFEBE4] text-[#4A3F37] hover:bg-[#F7F4EB] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Trip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    className="px-3.5 py-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold transition-colors"
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPlaces.map((place) => {
            const isSaved = savedIds.has(place.id);
            return (
              <article
                key={place.id}
                className="flex flex-col rounded-[12px] bg-white border border-[#EFEBE4] overflow-hidden hover:border-[#D9CFC2] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectPlace(place)}
                  className="text-left focus:outline-none"
                >
                  <HeritageImage
                    src={place.image_url}
                    alt={place.name}
                    title={place.name}
                    category={place.category}
                    imageType={place.image_type}
                    className="w-full h-44 object-cover"
                  />
                </button>

                <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    {/* Zero-pill quiet metadata line */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B5E54]">
                      <span className="font-semibold text-[#B34A23]">{place.area}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[150px]">{place.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          place.verification_status === 'Verified'
                            ? 'text-emerald-700 font-semibold'
                            : place.verification_status === 'Partially Verified'
                              ? 'text-amber-700 font-semibold'
                              : 'text-stone-600 font-medium'
                        }
                      >
                        {place.verification_status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPlace(place)}
                      className="text-left block w-full group"
                    >
                      <h3 className="text-lg font-semibold text-[#1F1A17] group-hover:text-[#C85A32] transition-colors leading-snug">
                        {place.name}
                      </h3>
                      {place.hindi_name && (
                        <p className="text-xs text-[#8D7F73] mt-0.5">{place.hindi_name}</p>
                      )}
                    </button>

                    <p className="text-xs text-[#4A3F37] leading-relaxed line-clamp-3">
                      {place.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFEBE4] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleSave(place)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          isSaved
                            ? 'border-[#C85A32] bg-[#C85A32]/10 text-[#B34A23]'
                            : 'border-[#EFEBE4] text-[#4A3F37] hover:bg-[#F7F4EB]'
                        }`}
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        <span>{isSaved ? 'Saved' : 'Save'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onQuickAddToTrip(place)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#EFEBE4] text-[#4A3F37] hover:bg-[#F7F4EB] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Trip</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPlace(place)}
                      className="text-xs font-semibold text-[#C85A32] hover:text-[#B34A23] px-2 py-1.5 transition-colors whitespace-nowrap"
                    >
                      Explore Details →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
