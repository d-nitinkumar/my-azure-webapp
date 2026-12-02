import { useEffect, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Briefcase,
  Building2,
  Clock3,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  getListJobsQueryKey,
  useListJobs,
  type Job,
} from '../api-client';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { useDebounce } from '../hooks/use-debounce';
import { useToast } from '../hooks/use-toast';
import { useAuth } from '../authentication/auth-context';
import { useJobPreferences } from '../features/jobs/job-preferences';
import { formatJobPostingAge } from '../lib/job-posting-age';
import { getJobErrorMessage } from '../lib/job-errors';

type ViewMode = 'cards' | 'list';
type JobOpening = Job & { saved: boolean; interested: boolean };
type PositionFilter = 'ON_SITE' | 'REMOTE' | 'HYBRID';
type JobTypeFilter = 'Full-time' | 'Part-time' | 'Freelance' | 'Contract';

const positionFilters: { value: PositionFilter; label: string }[] = [
  { value: 'ON_SITE', label: 'On Site' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'HYBRID', label: 'Hybrid' },
];

const jobTypeFilters: JobTypeFilter[] = ['Full-time', 'Part-time', 'Freelance', 'Contract'];

function normalizeJobType(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function valuesFromQuery<T extends string>(value: string | null, allowed: readonly T[]): T[] {
  if (!value) return [];
  return [...new Set(value.split(',').map((item) => item.trim()).filter((item): item is T => allowed.includes(item as T)))];
}

function salaryLabel(job: Job) {
  if (job.salaryMin == null && job.salaryMax == null) return null;
  const currency = job.salaryCurrency || 'USD';
  const format = (amount: number) => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
    } catch {
      return `${currency} ${amount.toLocaleString()}`;
    }
  };
  if (job.salaryMin != null && job.salaryMax != null) return `${format(job.salaryMin)}–${format(job.salaryMax)}`;
  return job.salaryMin != null ? `From ${format(job.salaryMin)}` : `Up to ${format(job.salaryMax!)}`;
}

function workModeLabel(workMode: Job['workMode']) {
  if (workMode === 'ON_SITE') return 'On-site';
  if (workMode === 'REMOTE') return 'Remote';
  if (workMode === 'HYBRID') return 'Hybrid';
  return null;
}

function JobLogo({ job, compact = false }: { job: Job; compact?: boolean }) {
  const initials = job.logo || job.company.slice(0, 2).toUpperCase();
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-bold tracking-[-0.04em] ${job.companyLogoUrl ? 'border border-[#e5ebf2] bg-white' : 'bg-[#17344a] text-[#f3c56e]'} ${compact ? 'h-11 w-11 text-sm' : 'h-12 w-12 text-base'}`}
      data-testid={`avatar-company-${job.id}`}
    >
      {job.companyLogoUrl ? <img src={job.companyLogoUrl} alt="" className="h-full w-full object-contain p-1" /> : initials}
    </div>
  );
}

function PublicJobCard({
  job,
  onSave,
  detailQuery,
}: {
  job: JobOpening;
  onSave: (job: JobOpening) => void;
  detailQuery: string;
}) {
  return (
    <article className="group rounded-[22px] border border-[#cbd9e7] bg-[#fdfdfb] shadow-[0_6px_22px_rgba(23,63,74,0.04)] transition-shadow hover:shadow-[0_12px_30px_rgba(23,63,74,0.09)]" data-testid={`card-public-job-${job.id}`}>
      <div className="p-5 sm:p-6 lg:p-4">
        <div className="mb-4 flex items-start gap-4 lg:mb-3 lg:gap-2">
          <JobLogo job={job} />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-display text-lg font-medium tracking-[-0.02em] text-[#17344a] transition-colors group-hover:text-[#2756B4] lg:text-base" data-testid={`text-job-title-${job.id}`}>{job.title}</h3>
            <div className="mt-1 flex items-center gap-2 text-sm text-[#52708a]" data-testid={`text-job-company-${job.id}`}>
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{job.company}</span>
            </div>
            <Badge className="mt-2 w-fit shrink-0 rounded-full border-0 bg-[#e4edf8] text-xs font-semibold text-[#52708a]" data-testid={`badge-job-type-${job.id}`}>{job.type}</Badge>
          </div>
        </div>
        <p className="mb-5 line-clamp-2 min-h-10 text-sm leading-5 text-[#52708a]" data-testid={`text-job-description-${job.id}`}>{job.description}</p>
        <div className="flex items-center justify-between gap-4 border-t border-[#e5ebf2] pt-4 lg:flex-col lg:items-stretch lg:gap-2 lg:pt-3">
          <div className="flex min-w-0 items-center gap-4 text-xs font-semibold text-[#668096] lg:justify-between lg:gap-2">
            <span className="flex min-w-0 items-center gap-1.5" data-testid={`text-job-location-${job.id}`}><MapPin className="h-3.5 w-3.5 shrink-0 text-[#2756B4]" /><span className="truncate">{job.location}</span></span>
            <span className="hidden items-center gap-1.5 sm:flex" data-testid={`text-job-posted-${job.id}`}><Clock3 className="h-3.5 w-3.5 text-[#2756B4]" />{formatJobPostingAge(job.publishedAt, job.createdAt)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 lg:w-full lg:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onSave(job)}
              className={`h-9 rounded-full px-3 text-xs font-bold lg:px-2 ${job.saved ? 'text-[#c48b19] hover:bg-[#f8efd5]' : 'text-[#52708a] hover:bg-[#e4edf8]'}`}
              aria-pressed={job.saved === true}
              data-testid={`button-save-job-${job.id}`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${job.saved ? 'fill-[#e3a52a]' : ''}`} />
              {job.saved ? 'Saved' : 'Save'}
            </Button>
            <Link href={`/jobs/${job.id}${detailQuery}`} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold text-[#2756B4] transition-colors hover:bg-[#e4edf8] lg:px-2 lg:text-xs" data-testid={`link-view-job-${job.id}`}>
              View details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

function PublicJobListRow({
  job,
  onSave,
  detailQuery,
}: {
  job: JobOpening;
  onSave: (job: JobOpening) => void;
  detailQuery: string;
}) {
  const metadata = [job.type, workModeLabel(job.workMode), salaryLabel(job)].filter(Boolean);
  return (
    <article className="group flex min-h-[96px] items-stretch gap-3 rounded-xl border border-[#e5ebf2] bg-[#fdfdfb] px-3 py-3 shadow-[0_3px_12px_rgba(23,63,74,0.04)] transition-shadow hover:shadow-[0_7px_18px_rgba(23,63,74,0.08)] sm:gap-4 sm:px-4" data-testid={`row-public-job-${job.id}`}>
      <Link href={`/jobs/${job.id}${detailQuery}`} className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4" data-testid={`link-list-job-${job.id}`}>
        <JobLogo job={job} compact />
        <div className="min-w-0 flex-1 py-0.5">
          <h3 className="line-clamp-1 font-display text-sm font-bold text-[#17344a] group-hover:text-[#2756B4]" data-testid={`text-list-job-title-${job.id}`}>{job.title}</h3>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52708a]">
            <span className="font-medium">{job.company}</span>
            {metadata.map((item, index) => <span key={`${item}-${index}`} className="inline-flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true" className="text-[#9aabba]">·</span>{item}</span>)}
          </div>
          <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#f0f4f8] px-2 py-1 text-xs text-[#52708a]" data-testid={`text-job-location-${job.id}`}>
            <MapPin className="h-3 w-3 shrink-0 text-[#2756B4]" /><span className="truncate">{job.location}</span>
          </span>
        </div>
      </Link>
      <div className="flex shrink-0 flex-col items-end justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          onClick={() => onSave(job)}
          className={`h-8 w-8 rounded-md p-0 ${job.saved ? 'bg-[#f8efd5] text-[#c48b19] hover:bg-[#f8efd5]' : 'bg-[#f1f3f5] text-[#718396] hover:bg-[#e4edf8]'}`}
          aria-label={job.saved ? `Remove ${job.title} from saved opportunities` : `Save ${job.title}`}
          aria-pressed={job.saved === true}
          data-testid={`button-save-job-list-${job.id}`}
        >
          <Bookmark className={`h-4 w-4 ${job.saved ? 'fill-[#e3a52a]' : ''}`} />
        </Button>
        <span className="whitespace-nowrap text-[11px] text-[#8291a0]" data-testid={`text-job-posted-${job.id}`}>{formatJobPostingAge(job.publishedAt, job.createdAt)}</span>
      </div>
    </article>
  );
}

function JobFiltersPanel({
  location,
  selectedPositions,
  selectedJobTypes,
  onLocationChange,
  onPositionToggle,
  onTypeToggle,
  onReset,
}: {
  location: string;
  selectedPositions: PositionFilter[];
  selectedJobTypes: JobTypeFilter[];
  onLocationChange: (value: string) => void;
  onPositionToggle: (value: PositionFilter) => void;
  onTypeToggle: (value: JobTypeFilter) => void;
  onReset: () => void;
}) {
  return (
    <aside id="job-filter-panel" className="h-fit overflow-hidden rounded-2xl border border-[#dedede] bg-[#f7f7f7] text-[#202124] shadow-[0_4px_16px_rgba(23,63,74,0.05)]" aria-label="Job filters" data-testid="job-filter-panel">
      <div className="flex h-[58px] items-center justify-between border-b border-[#dedede] px-4">
        <h2 className="text-base font-semibold">Filter</h2>
        <button type="button" onClick={onReset} className="text-xs font-semibold text-[#b64b43] hover:underline" data-testid="button-reset-job-filters">Reset</button>
      </div>
      <div className="px-4 pb-5">
        <section className="border-b border-[#dedede] py-4" aria-labelledby="job-filter-location-title">
          <h3 id="job-filter-location-title" className="mb-2 text-xs font-semibold text-[#30343b]">Job Location</h3>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b8490]" />
            <label className="sr-only" htmlFor="job-filter-location">Location</label>
            <input
              id="job-filter-location"
              type="search"
              value={location}
              onChange={(event) => onLocationChange(event.target.value)}
              placeholder="City, state, or country"
              className="h-9 w-full rounded-md border border-[#e5e7eb] bg-white pl-8 pr-3 text-xs shadow-[0_2px_7px_rgba(0,0,0,0.05)] outline-none placeholder:text-[#7b8490] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15"
              data-testid="input-filter-job-location"
            />
          </div>
        </section>
        <section className="border-b border-[#dedede] py-4" aria-labelledby="job-filter-position-title">
          <h3 id="job-filter-position-title" className="mb-2 text-xs font-semibold text-[#30343b]">Job Position</h3>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {positionFilters.map((filter) => (
              <label key={filter.value} className="flex cursor-pointer items-center gap-2 text-xs text-[#30343b]">
                <input
                  type="checkbox"
                  checked={selectedPositions.includes(filter.value)}
                  onChange={() => onPositionToggle(filter.value)}
                  className="h-4 w-4 rounded border-[#c7cbd1] accent-[#111827]"
                  data-testid={`checkbox-job-position-${filter.value.toLowerCase()}`}
                />
                {filter.label}
              </label>
            ))}
          </div>
        </section>
        <section className="py-4" aria-labelledby="job-filter-type-title">
          <h3 id="job-filter-type-title" className="mb-2 text-xs font-semibold text-[#30343b]">Job Type</h3>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {jobTypeFilters.map((filter) => (
              <label key={filter} className="flex cursor-pointer items-center gap-2 text-xs text-[#30343b]">
                <input
                  type="checkbox"
                  checked={selectedJobTypes.includes(filter)}
                  onChange={() => onTypeToggle(filter)}
                  className="h-4 w-4 rounded border-[#c7cbd1] accent-[#111827]"
                  data-testid={`checkbox-job-type-${normalizeJobType(filter)}`}
                />
                {filter}
              </label>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}

export default function JobsPage() {
  const [location, setLocation] = useLocation();
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const urlSearch = useSearch();
  const currentParams = new URLSearchParams(urlSearch);
  useEffect(() => {
    if (!currentParams.has('manage')) return;
    const nextParams = new URLSearchParams(urlSearch);
    nextParams.delete('manage');
    const queryString = nextParams.toString();
    setLocation(`${location}${queryString ? `?${queryString}` : ''}`, { replace: true });
  }, [location, setLocation, urlSearch]);
  const search = currentParams.get('search') ?? '';
  const filterLocation = currentParams.get('location') ?? '';
  const selectedPositions = valuesFromQuery(currentParams.get('workModes'), positionFilters.map(({ value }) => value));
  const selectedJobTypes = valuesFromQuery(currentParams.get('types'), jobTypeFilters);
  const debouncedSearch = useDebounce(search, 300);
  const debouncedFilterLocation = useDebounce(filterLocation, 300);
  const savedOnly = location === '/jobs/saved';
  const { toast } = useToast();
  const { user } = useAuth();
  const { preferences, savedJobIds, updatePreference } = useJobPreferences(user?.email ?? "member");
  const publicJobParams = {
    search: debouncedSearch || undefined,
    location: debouncedFilterLocation || undefined,
    types: selectedJobTypes.length ? selectedJobTypes.join(',') : undefined,
    workModes: selectedPositions.length ? selectedPositions.join(',') : undefined,
    pageSize: 100,
  };
  const publicJobs = useListJobs(
    publicJobParams,
    { query: { enabled: !savedOnly, queryKey: getListJobsQueryKey(publicJobParams) } },
  );
  const savedJobsQuery = useListJobs(
    publicJobParams,
    { query: { enabled: savedOnly, queryKey: getListJobsQueryKey(publicJobParams) } },
  );
  const sourceJobs = savedOnly ? savedJobsQuery.data?.items : publicJobs.data?.items;
  const visibleJobs = sourceJobs
    ?.map((job) => ({
      ...job,
      saved: savedJobIds.has(job.id),
      interested: preferences[job.id]?.interested ?? false,
    }))
    .filter((job) => !savedOnly || job.saved);

  const activeFilterCount = selectedPositions.length + selectedJobTypes.length + (filterLocation.trim() ? 1 : 0);

  const updateQuery = (changes: Record<string, string | null>) => {
    const nextParams = new URLSearchParams(urlSearch);
    nextParams.delete('manage');
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value.trim() === '') nextParams.delete(key);
      else nextParams.set(key, value);
    }
    const queryString = nextParams.toString();
    setLocation(`${location}${queryString ? `?${queryString}` : ''}`, { replace: true });
  };

  const resetFilters = () => {
    updateQuery({ location: null, types: null, workModes: null });
  };

  const togglePositionFilter = (value: PositionFilter) => {
    const next = selectedPositions.includes(value)
      ? selectedPositions.filter((item) => item !== value)
      : [...selectedPositions, value];
    updateQuery({ workModes: next.length ? next.join(',') : null });
  };

  const toggleJobTypeFilter = (value: JobTypeFilter) => {
    const next = selectedJobTypes.includes(value)
      ? selectedJobTypes.filter((item) => item !== value)
      : [...selectedJobTypes, value];
    updateQuery({ types: next.length ? next.join(',') : null });
  };

  const handleSave = (job: JobOpening) => {
    updatePreference(job.id, { saved: !job.saved });
    toast({
      title: job.saved ? 'Opportunity unsaved' : 'Opportunity saved',
      description: job.saved ? 'Removed from your saved opportunities on this device.' : 'Saved on this device for your next visit.',
    });
  };

  return (
    <main className="relative -m-6 min-h-[calc(100vh-76px)] overflow-hidden bg-[#f4f7fb] px-4 py-4 text-[#17344a] md:-m-10 md:px-8 md:py-7 lg:px-10" data-testid="public-jobs-page">
      <div className="pointer-events-none absolute -right-28 -top-24 h-80 w-80 rounded-full bg-[#dce9f7] blur-3xl" />
      <div className="pointer-events-none absolute left-1/3 top-[34rem] h-72 w-72 rounded-full bg-[#f4e5b9]/50 blur-3xl" />
      <div className="relative mx-auto max-w-[1440px]">
        <header className="mb-5 flex flex-col gap-4 border-b border-[#cbd9e7] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">JKCF member community</p>
            <h1 className="font-display text-3xl font-medium tracking-[-0.04em] sm:text-[2.5rem]" data-testid="heading-jobs">{savedOnly ? 'Your saved opportunities.' : 'Find your next opportunity.'}</h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#52708a]" data-testid="text-jobs-intro">{savedOnly ? 'Keep the roles you want to revisit close at hand.' : 'Explore roles shared by alumni, partners, and organizations that believe in JKCF talent.'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link href={savedOnly ? '/jobs' : '/jobs/saved'} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#2756B4]/20 bg-[#fdfdfb] px-4 text-xs font-bold text-[#2756B4] shadow-sm transition-colors hover:bg-[#eaf2fb]" data-testid="link-saved-opportunities">
              <Bookmark className="h-3.5 w-3.5" /> {savedOnly ? 'All opportunities' : 'Saved opportunities'}
            </Link>
          </div>
        </header>

        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_260px] xl:grid-cols-[minmax(0,1fr)_280px]" data-testid="jobs-results-layout">
          <div className="order-last min-w-0 md:order-first">
        <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#cbd9e7] bg-[#fdfdfb] p-3 shadow-[0_6px_20px_rgba(23,63,74,0.04)] sm:flex-row sm:items-center" aria-label="Search and view jobs" data-testid="section-job-filters">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7895ad]" />
            <label htmlFor="jobs-search" className="sr-only">Search jobs</label>
            <input id="jobs-search" type="text" role="searchbox" inputMode="search" value={search} onChange={(event) => updateQuery({ search: event.target.value })} placeholder="Search a role, company, location, or job type" className="h-11 w-full rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] pl-10 pr-10 text-sm outline-none placeholder:text-[#7895ad] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15" data-testid="input-search-jobs" />
            {search && <button type="button" onClick={() => updateQuery({ search: null })} className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#52708a] hover:bg-[#e4edf8]" aria-label="Clear job search" data-testid="button-clear-job-search"><X className="h-3.5 w-3.5" /></button>}
          </div>
          <div className="flex items-center gap-1 self-start rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] p-1 sm:self-auto" aria-label="Job view" data-testid="control-job-view">
            <button type="button" onClick={() => setViewMode('cards')} aria-pressed={viewMode === 'cards'} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${viewMode === 'cards' ? 'bg-[#17344a] text-white shadow-sm' : 'text-[#52708a] hover:bg-[#e4edf8]'}`} data-testid="button-view-cards"><LayoutGrid className="h-3.5 w-3.5" /> Cards</button>
            <button type="button" onClick={() => setViewMode('list')} aria-pressed={viewMode === 'list'} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${viewMode === 'list' ? 'bg-[#17344a] text-white shadow-sm' : 'text-[#52708a] hover:bg-[#e4edf8]'}`} data-testid="button-view-list"><List className="h-3.5 w-3.5" /> List</button>
          </div>
        </section>

            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#668096]" data-testid="text-public-job-count">{visibleJobs?.length ?? 0} {savedOnly ? 'opportunities saved' : 'opportunities shared'}</p>
              {(savedOnly ? savedJobsQuery.isFetching : publicJobs.isFetching) && !(savedOnly ? savedJobsQuery.isLoading : publicJobs.isLoading) && <span className="flex items-center gap-2 text-xs font-semibold text-[#2756B4]" data-testid="status-refreshing-jobs"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating</span>}
            </div>

            {(savedOnly ? savedJobsQuery.isLoading : publicJobs.isLoading) ? (
              <div className={viewMode === 'cards' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'} data-testid="loading-public-jobs">
                {Array.from({ length: 6 }, (_, index) => index + 1).map((item) => <div key={item} className={`${viewMode === 'cards' ? 'h-40' : 'h-24'} animate-pulse rounded-2xl bg-[#dce9f7]`} data-testid={`skeleton-public-job-${item}`} />)}
              </div>
            ) : (savedOnly ? savedJobsQuery.isError : publicJobs.isError) ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-[#e0b8b1] bg-[#fdf5f2] px-6 py-14 text-center" data-testid="error-public-jobs">
                <AlertCircle className="h-10 w-10 text-[#9c4d46]" />
                <h3 className="mt-4 font-display text-xl font-medium text-[#17344a]">The board could not load.</h3>
                <p className="mt-1 max-w-md text-sm leading-6 text-[#52708a]">{getJobErrorMessage(savedOnly ? savedJobsQuery.error : publicJobs.error, 'There was a problem loading community opportunities. Please try again.')}</p>
                <Button type="button" variant="outline" className="mt-5 rounded-full border-[#d8b1aa] bg-white text-[#9c4d46]" disabled={savedOnly ? savedJobsQuery.isFetching : publicJobs.isFetching} onClick={() => void (savedOnly ? savedJobsQuery.refetch() : publicJobs.refetch())} data-testid="button-retry-public-jobs"><RefreshCw className={`h-4 w-4 ${(savedOnly ? savedJobsQuery.isFetching : publicJobs.isFetching) ? 'animate-spin' : ''}`} /> Try again</Button>
              </div>
            ) : visibleJobs && visibleJobs.length > 0 ? (
              viewMode === 'cards' ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="grid-public-jobs">{visibleJobs.map((job) => <PublicJobCard key={job.id} job={job} onSave={handleSave} detailQuery={urlSearch ? `?${urlSearch}` : ''} />)}</div>
              ) : (
                <div className="space-y-3" data-testid="list-public-jobs">{visibleJobs.map((job) => <PublicJobListRow key={job.id} job={job} onSave={handleSave} detailQuery={urlSearch ? `?${urlSearch}` : ''} />)}</div>
              )
            ) : (
              <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#b8c9d8] bg-[#fdfdfb]/75 px-6 py-14 text-center" data-testid="empty-public-jobs">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e4edf8] text-[#2756B4]"><Briefcase className="h-7 w-7" /></div>
                <h3 className="mt-4 font-display text-xl font-medium text-[#17344a]">{savedOnly && !search ? 'No saved opportunities yet.' : 'No opportunities match those filters.'}</h3>
                <p className="mt-1 max-w-md text-sm leading-6 text-[#52708a]">{savedOnly && !search ? 'Save an opportunity from the board and it will appear here whenever you need it.' : 'Try a broader search or reset your filters to see more opportunities.'}</p>
                {(search || activeFilterCount > 0) && <Button type="button" variant="outline" className="mt-5 rounded-full border-[#cbd9e7] bg-white" onClick={() => updateQuery({ search: null, location: null, types: null, workModes: null })} data-testid="button-reset-job-search">Clear filters</Button>}
              </div>
            )}
          </div>
          <div className="order-first md:order-last">
            <JobFiltersPanel
              location={filterLocation}
              selectedPositions={selectedPositions}
              selectedJobTypes={selectedJobTypes}
              onLocationChange={(value) => updateQuery({ location: value })}
              onPositionToggle={togglePositionFilter}
              onTypeToggle={toggleJobTypeFilter}
              onReset={resetFilters}
            />
          </div>
        </div>
      </div>
    </main>
  );
}