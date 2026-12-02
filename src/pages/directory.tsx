import { useMemo, useState } from 'react';
import { useListDirectory, type DirectoryMember } from '../api-client';
import { BadgeCheck, Check, ChevronDown, Compass, Filter, Layers3, List, LocateFixed, MapPin, Minus, Plus, Search, SlidersHorizontal, UsersRound, X } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { useDebounce } from '../hooks/use-debounce';

const HOME_BASE = { latitude: 41.8781, longitude: -87.6298 };
const accentColors: Record<string, string> = {
  coral: '#d96c47',
  violet: '#8064c5',
  gold: '#d9a441',
  blue: '#3975c6',
  green: '#4a9b68',
};

type DirectoryCardMember = DirectoryMember & {
  cohort: string;
  accent: string;
  initials: string;
};

function distanceInMiles(
  latitude: number | null = HOME_BASE.latitude,
  longitude: number | null = HOME_BASE.longitude,
): number | null {
  if (latitude === null || longitude === null) return null;
  const earthRadius = 3958.8;
  const latDelta = ((latitude - HOME_BASE.latitude) * Math.PI) / 180;
  const lonDelta = ((longitude - HOME_BASE.longitude) * Math.PI) / 180;
  const homeLat = (HOME_BASE.latitude * Math.PI) / 180;
  const memberLat = (latitude * Math.PI) / 180;
  const haversine = Math.sin(latDelta / 2) ** 2 + Math.sin(lonDelta / 2) ** 2 * Math.cos(homeLat) * Math.cos(memberLat);
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)));
}

function projectPoint(latitude = HOME_BASE.latitude, longitude = HOME_BASE.longitude) {
  return { left: ((longitude + 130) / 65) * 100, top: ((50 - latitude) / 25) * 100 };
}

function MemberAvatar({ member, large = false }: { member: DirectoryCardMember; large?: boolean }) {
  const color = accentColors[member.accent] || '#3975c6';
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-[#f8fbff] font-display font-semibold text-[#17344a] shadow-sm ${large ? 'h-12 w-12 text-sm' : 'h-10 w-10 text-xs'}`}
      style={{ backgroundColor: `${color}42` }}
      aria-hidden="true"
    >
      {member.initials}
    </span>
  );
}

function MapArtwork({ members, selectedMember, onSelect, zoom, setZoom }: { members: DirectoryCardMember[]; selectedMember: DirectoryCardMember | undefined; onSelect: (member: DirectoryCardMember) => void; zoom: number; setZoom: (value: number) => void }) {
  const homePoint = projectPoint(HOME_BASE.latitude, HOME_BASE.longitude);
  const mappableMembers = members.filter(
    (member): member is DirectoryCardMember & { latitude: number; longitude: number } =>
      member.latitude !== null && member.longitude !== null,
  );
  const selectedPoint = selectedMember && selectedMember.latitude !== null && selectedMember.longitude !== null
    ? projectPoint(selectedMember.latitude, selectedMember.longitude)
    : null;
  return (
    <div className="relative min-h-[430px] flex-1 overflow-hidden rounded-[1.75rem] border border-[#cbd9e7] bg-[#f4f7fb] sm:min-h-[520px]">
      <div className="absolute inset-0 transition-transform duration-300" style={{ transform: `scale(${zoom})` }}>
        <iframe
          title="Google map of the JKCF community"
          src="https://www.google.com/maps?q=39.8283,-98.5795&z=4&output=embed"
          className="pointer-events-auto absolute inset-0 h-full w-full border-0 grayscale contrast-[0.92] brightness-[1.04]"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 bg-[#f4f7fb]/35" aria-hidden="true" />
        <svg className="hidden" viewBox="0 0 1000 620" preserveAspectRatio="none" role="img" aria-label="Map showing nearby JKCF community members across North America">
          <defs>
            <pattern id="directory-map-grid" width="74" height="62" patternUnits="userSpaceOnUse">
              <path d="M 74 0 L 0 0 0 62" fill="none" stroke="#abc3d8" strokeWidth="1" opacity="0.55" />
              <circle cx="4" cy="4" r="1.5" fill="#9bb5cc" opacity="0.7" />
            </pattern>
            <pattern id="directory-map-dots" width="11" height="11" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.4" fill="#8eabc3" opacity="0.42" />
            </pattern>
          </defs>
          <rect width="1000" height="620" fill="#dce9f7" />
          <rect width="1000" height="620" fill="url(#directory-map-grid)" opacity="0.7" />
          <path d="M79 169C134 151 183 124 238 135C280 143 318 119 366 128C420 137 478 145 533 161C587 177 639 194 686 217C722 235 754 260 788 286C759 311 721 322 692 348C658 354 630 376 606 405C578 430 564 469 527 487C493 497 466 467 435 455C401 443 374 426 347 401C312 391 280 370 248 347C217 337 187 313 160 289C137 273 119 252 94 239C77 220 73 190 79 169Z" fill="#eef4fa" stroke="#afc6d9" strokeWidth="3" />
          <path d="M79 169C134 151 183 124 238 135C280 143 318 119 366 128C420 137 478 145 533 161C587 177 639 194 686 217C722 235 754 260 788 286C759 311 721 322 692 348C658 354 630 376 606 405C578 430 564 469 527 487C493 497 466 467 435 455C401 443 374 426 347 401C312 391 280 370 248 347C217 337 187 313 160 289C137 273 119 252 94 239C77 220 73 190 79 169Z" fill="url(#directory-map-dots)" />
          <path d="M144 154C180 205 194 253 218 309C245 357 299 388 345 402M260 130C289 183 301 241 325 300C352 346 392 399 430 454M402 139C419 196 452 253 482 311C516 363 555 406 606 405M99 240C209 216 330 211 445 219C566 225 680 250 776 288M156 289C272 267 390 267 514 279C610 289 674 311 719 331M246 347C356 326 471 337 574 359C625 369 654 365 692 348" fill="none" stroke="#b6cbdc" strokeWidth="2" opacity="0.9" />
          <text x="122" y="178" fill="#7491a8" fontSize="14" fontFamily="Plus Jakarta Sans" letterSpacing="2">PACIFIC</text>
          <text x="814" y="239" fill="#7491a8" fontSize="14" fontFamily="Plus Jakarta Sans" letterSpacing="2">ATLANTIC</text>
        </svg>
        {selectedPoint && <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1={homePoint.left} y1={homePoint.top} x2={selectedPoint.left} y2={selectedPoint.top} stroke="#2756B4" strokeWidth="0.35" strokeDasharray="1.2 1.2" opacity="0.75" /></svg>}
        <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${homePoint.left}%`, top: `${homePoint.top}%` }}>
          <div className="flex items-center gap-2">
            <span className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#17344a] shadow-md"><span className="h-2 w-2 rounded-full bg-[#f0c24f]" /></span>
            <span className="whitespace-nowrap rounded-full border border-[#b9ccdd] bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#17344a] shadow-sm">You · Chicago</span>
          </div>
        </div>
        {mappableMembers.map((member) => {
          const point = projectPoint(member.latitude, member.longitude);
          const selected = selectedMember?.id === member.id;
          const color = accentColors[member.accent] || '#3975c6';
          return (
            <div key={member.id} className="absolute z-20 -translate-x-1/2 -translate-y-1/2" style={{ left: `${point.left}%`, top: `${point.top}%` }}>
              <button type="button" onClick={() => onSelect(member)} aria-label={`View ${member.name}, ${member.role}, ${member.location}`} className={`group relative flex items-center justify-center rounded-full border-2 border-white shadow-[0_4px_10px_rgba(23,63,74,0.22)] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2756B4] ${selected ? 'h-10 w-10' : 'h-8 w-8'}`} style={{ backgroundColor: color }}>
                <MapPin className="h-4 w-4 text-white" fill="currentColor" />
                {selected && <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#17344a] px-2 py-1 text-[10px] font-semibold text-white">{member.name.split(' ')[0]}</span>}
              </button>
            </div>
          );
        })}
      </div>
      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-[#b9ccdd] bg-white/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#52708a] shadow-sm"><Compass className="h-3.5 w-3.5 text-[#2756B4]" /> North America · {mappableMembers.length} plotted</div>
      <div className="absolute bottom-4 left-4 rounded-xl border border-[#c6d7e7] bg-white/90 px-3 py-2 text-[10px] text-[#52708a] shadow-sm"><span className="font-semibold uppercase tracking-[0.12em] text-[#17344a]">Connection radius</span><span className="ml-2">Chicago → member city</span></div>
      <div className="absolute right-4 top-4 flex flex-col overflow-hidden rounded-xl border border-[#c6d7e7] bg-white/95 shadow-sm">
        <button type="button" onClick={() => setZoom(Math.min(1.16, Number((zoom + 0.04).toFixed(2))))} className="flex h-9 w-9 items-center justify-center text-[#17344a] hover:bg-[#e4edf8]" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
        <div className="h-px bg-[#d6e2ee]" />
        <button type="button" onClick={() => setZoom(Math.max(1, Number((zoom - 0.04).toFixed(2))))} className="flex h-9 w-9 items-center justify-center text-[#17344a] hover:bg-[#e4edf8]" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function DirectoryPage() {
  const [search, setSearch] = useState('');
  const [memberType, setMemberType] = useState<'all' | 'Scholar' | 'Alumni'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<DirectoryCardMember | null>(null);
  const [connectedIds, setConnectedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const debouncedSearch = useDebounce(search, 300);
  const { data: members, isLoading } = useListDirectory({ search: debouncedSearch || undefined });
  const allMembers: DirectoryCardMember[] = (members?.members ?? []).map((member) => ({
    ...member,
    cohort: String(member.graduationYear),
    accent: "blue",
    initials: member.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
  }));
  const filteredMembers = useMemo(() => allMembers.filter((member) => {
    const typeMatches = memberType === 'all' || member.cohort.toLowerCase().includes(memberType.toLowerCase());
    return typeMatches && (!verifiedOnly || member.verified) && (!search || `${member.name} ${member.role} ${member.location} ${member.cohort}`.toLowerCase().includes(search.toLowerCase()));
  }).sort((a, b) => (distanceInMiles(a.latitude, a.longitude) ?? Number.POSITIVE_INFINITY) - (distanceInMiles(b.latitude, b.longitude) ?? Number.POSITIVE_INFINITY)), [allMembers, memberType, search, verifiedOnly]);
  const selected = selectedMember && filteredMembers.some((member) => member.id === selectedMember.id) ? selectedMember : filteredMembers[0];
  const toggleConnection = (id: string) => setConnectedIds((current) => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });

  return (
    <main className="relative -m-6 min-h-[calc(100vh-76px)] overflow-hidden bg-[#f4f7fb] px-4 py-4 text-[#17344a] md:-m-10 md:px-8 md:py-6 lg:px-10">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-5 flex flex-col gap-4 border-b border-[#cbd9e7] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">JKCF member community</p><h1 className="font-display text-3xl font-medium tracking-[-0.03em] sm:text-[2.45rem]">Find your people, nearby.</h1><p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#52708a]">Explore the scholar and alumni network by place, then start the conversation that makes sense.</p></div>
          <button type="button" onClick={() => setSelectedMember(null)} className="flex h-10 items-center gap-2 self-start rounded-full border border-[#c9d8e7] bg-white px-3 text-xs font-semibold text-[#17344a] shadow-sm hover:border-[#2756B4] sm:self-auto"><LocateFixed className="h-3.5 w-3.5 text-[#2756B4]" /> Chicago, IL</button>
        </header>

        <section className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#cbd9e7] bg-white p-3 shadow-[0_6px_20px_rgba(23,63,74,0.04)] sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7895ad]" /><label htmlFor="directory-search" className="sr-only">Search members</label><input id="directory-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a name, city, role, or cohort" className="h-11 w-full rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] pl-10 pr-10 text-sm outline-none placeholder:text-[#7895ad] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15" />{search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#52708a] hover:bg-[#e4edf8]" aria-label="Clear search"><X className="h-3.5 w-3.5" /></button>}</div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] p-1">
              {(['all', 'Scholar', 'Alumni'] as const).map((type) => <button type="button" key={type} onClick={() => setMemberType(type)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${memberType === type ? 'bg-[#17344a] text-white shadow-sm' : 'text-[#52708a] hover:bg-[#e4edf8]'}`}>{type === 'all' ? 'Everyone' : type}</button>)}
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] p-1" aria-label="Directory view">
              <button type="button" onClick={() => setViewMode('map')} aria-pressed={viewMode === 'map'} className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${viewMode === 'map' ? 'bg-[#17344a] text-white shadow-sm' : 'text-[#52708a] hover:bg-[#e4edf8]'}`}><Layers3 className="h-3.5 w-3.5" /> Map</button>
              <button type="button" onClick={() => setViewMode('list')} aria-pressed={viewMode === 'list'} className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${viewMode === 'list' ? 'bg-[#17344a] text-white shadow-sm' : 'text-[#52708a] hover:bg-[#e4edf8]'}`}><List className="h-3.5 w-3.5" /> List</button>
            </div>
            <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} className="relative flex h-11 items-center gap-2 rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] px-3 text-xs font-semibold text-[#52708a] hover:border-[#2756B4]"><SlidersHorizontal className="h-4 w-4" /><span className="hidden sm:inline">Filters</span>{verifiedOnly && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2756B4] px-1 text-[10px] text-white">1</span>}</button>
          </div>
        </section>
        {filtersOpen && <section className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#bfd1e3] bg-[#e4edf8] p-4" aria-label="Directory filters"><label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#52708a]"><input type="checkbox" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} className="h-4 w-4 accent-[#2756B4]" /><BadgeCheck className="h-4 w-4 text-[#2756B4]" /> Verified members only</label>{verifiedOnly && <button type="button" onClick={() => setVerifiedOnly(false)} className="text-xs font-semibold text-[#2756B4] underline">Clear filters</button>}</section>}

        <div className={viewMode === 'map' ? 'grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.85fr)]' : ''}>
          {viewMode === 'map' && (
          <section className="flex min-h-0 flex-col rounded-[1.75rem] border border-[#cbd9e7] bg-white p-3 shadow-[0_8px_30px_rgba(23,63,74,0.05)] sm:p-4">
            <div className="mb-3 flex items-center justify-between px-1"><div><div className="flex items-center gap-2"><h2 className="font-display text-lg font-medium">Community map</h2><span className="rounded-full bg-[#e4edf8] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#2756B4]">Live view</span></div><p className="mt-1 text-xs text-[#7895ad]">Select a pin to see who is in your orbit.</p></div><div className="hidden items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7895ad] sm:flex"><Layers3 className="h-3.5 w-3.5" /> Map first</div></div>
            {isLoading ? <div className="min-h-[430px] animate-pulse rounded-[1.75rem] bg-[#e4edf8] sm:min-h-[520px]" /> : <MapArtwork members={filteredMembers} selectedMember={selected} onSelect={setSelectedMember} zoom={zoom} setZoom={setZoom} />}
            {selected && <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-[#cbd9e7] bg-[#f4f7fb] p-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><MemberAvatar member={selected} large /><div><div className="flex items-center gap-1.5"><p className="font-display text-base font-medium">{selected.name}</p>{selected.verified && <BadgeCheck className="h-4 w-4 text-[#2756B4]" />}</div><p className="text-xs text-[#52708a]">{selected.role} · {selected.location}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7895ad]">{distanceInMiles(selected.latitude, selected.longitude)} mi from Chicago</p></div></div><button type="button" onClick={() => toggleConnection(selected.id)} className={`flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold ${connectedIds.has(selected.id) ? 'bg-[#dcebe2] text-[#315d4b]' : 'bg-[#2756B4] text-white hover:bg-[#1e4799]'}`}>{connectedIds.has(selected.id) ? <Check className="h-4 w-4" /> : <UsersRound className="h-4 w-4" />}{connectedIds.has(selected.id) ? 'Connection noted' : 'Connect'}</button></div>}
          </section>
          )}

          <aside className={`flex min-h-0 flex-col rounded-[1.75rem] border border-[#cbd9e7] bg-white shadow-[0_8px_30px_rgba(23,63,74,0.05)] ${viewMode === 'list' ? 'w-full' : ''}`}><div className="border-b border-[#dbe5ef] p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.15em] text-[#2756B4]">{viewMode === 'list' ? 'Community directory' : 'From your home base'}</p><h2 className="font-display text-2xl font-medium">Nearby members</h2></div><span className="rounded-full bg-[#17344a] px-2.5 py-1.5 text-xs font-bold text-[#f3c56e]">{filteredMembers.length}</span></div><div className="mt-3 flex items-center justify-between text-xs text-[#7895ad]">Sorted by distance from Chicago <Filter className="h-3.5 w-3.5" /></div></div>
            <div className="flex-1 divide-y divide-[#e5ebf2]">{filteredMembers.length ? filteredMembers.map((member) => { const selectedRow = selected?.id === member.id; const color = accentColors[member.accent] || '#3975c6'; return <button type="button" key={member.id} onClick={() => setSelectedMember(member)} className={`group flex w-full items-center gap-3 p-4 text-left transition-colors sm:p-5 ${selectedRow ? 'bg-[#eef5fc]' : 'hover:bg-[#f4f7fb]'}`}><span className="h-10 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} /><MemberAvatar member={member} /><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><span className="truncate font-display text-[15px] font-medium">{member.name}</span>{member.verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#2756B4]" />}</span><span className="mt-0.5 block truncate text-xs text-[#52708a]">{member.role}</span><span className="mt-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7895ad]"><span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{member.location}</span><span>·</span><span>Class of {member.cohort}</span></span></span><span className="hidden shrink-0 text-right sm:block"><span className="block font-display text-sm font-medium">{distanceInMiles(member.latitude, member.longitude)} mi</span><span className="mt-0.5 block text-[10px] uppercase tracking-[0.08em] text-[#7895ad]">{connectedIds.has(member.id) ? 'Connected' : 'away'}</span></span></button> }) : <div className="flex min-h-[300px] flex-col items-center justify-center px-8 text-center"><Search className="mb-4 h-8 w-8 text-[#7895ad]" /><h3 className="font-display text-lg font-medium">No one in this view</h3><p className="mt-1 text-xs text-[#7895ad]">Try a broader search or clear a filter.</p></div>}</div>
            <div className="border-t border-[#dbe5ef] p-4 sm:p-5"><div className="flex items-start gap-2.5 rounded-xl bg-[#e4edf8] p-3"><UsersRound className="mt-0.5 h-4 w-4 shrink-0 text-[#2756B4]" /><p className="text-[11px] leading-relaxed text-[#52708a]"><span className="font-bold text-[#17344a]">Start close to home.</span> A shared city, cohort, or curiosity is usually enough to open the door.</p></div></div>
          </aside>
        </div>
        <footer className="mt-4 flex flex-col gap-2 px-1 text-[10px] uppercase tracking-[0.12em] text-[#7895ad] sm:flex-row sm:items-center sm:justify-between"><span>Private community directory · Share only what you are comfortable sharing</span><span>{filteredMembers.length} members plotted</span></footer>
      </div>
    </main>
  );
}