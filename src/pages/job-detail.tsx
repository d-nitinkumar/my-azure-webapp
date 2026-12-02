import { useMemo, useState } from 'react';
import { Link, useLocation, useParams, useSearch } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetJobQueryKey,
  getJobApplicationStatusQueryKey,
  getListJobsQueryKey,
  useGetJobApplicationStatus,
  useGetJob,
  useListJobs,
  useSubmitJobApplication,
  type Job,
} from '../api-client';
import { useAuth } from '../authentication/auth-context';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../components/ui/sheet';
import { useJobPreferences } from '../features/jobs/job-preferences';
import { formatJobPostingAge } from '../lib/job-posting-age';
import { getJobErrorMessage, getJobErrorStatus } from '../lib/job-errors';
import { getApiErrorMessage } from '../api-client/error-message';
import { useToast } from '../hooks/use-toast';
import {
  Bookmark,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  Handshake,
  Mail,
  MapPin,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

function CompanyMark({ job, size = 'regular' }: { job: Job; size?: 'regular' | 'small' }) {
  const initials = job.logo || job.company.slice(0, 2).toUpperCase();
  const sizeClass = size === 'small' ? 'h-10 w-10 rounded-lg text-xs' : 'h-14 w-14 rounded-xl text-base sm:h-16 sm:w-16';

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#dbe4ed] bg-white font-bold text-[#17344a] ${sizeClass}`}>
      {job.companyLogoUrl ? (
        <img src={job.companyLogoUrl} alt={`${job.company} logo`} className="h-full w-full object-contain p-1.5" />
      ) : (
        initials
      )}
    </div>
  );
}

function RelatedJobsSection({
  title,
  jobs,
  isLoading,
  isError,
  error,
  testId,
  emptyMessage,
  savedJobIds,
  onToggleSave,
  onRetry,
  isRetrying,
  routeQuery,
}: {
  title: string;
  jobs: Job[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  testId: string;
  emptyMessage: string;
  savedJobIds: ReadonlySet<string>;
  onToggleSave: (job: Job) => void;
  onRetry: () => void;
  isRetrying: boolean;
  routeQuery: string;
}) {
  if (!isLoading && !isError && jobs.length === 0) return null;

  return (
    <section aria-label={title} data-testid={testId}>
      <h2 className="mb-3 text-sm font-bold text-[#17344a]">{title}</h2>
      {isLoading ? (
        <div className="space-y-2" role="status" aria-label={`Loading ${title.toLowerCase()}`}>
          {[0, 1].map((item) => (
            <div key={item} className="h-[112px] animate-pulse rounded-xl border border-[#e5ebf2] bg-white" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-[#e5ebf2] bg-white px-3 py-4">
          <p className="text-xs leading-5 text-[#718396]">{getJobErrorMessage(error, 'These opportunities could not be loaded right now.')}</p>
          <button type="button" onClick={onRetry} disabled={isRetrying} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2756B4] hover:underline disabled:opacity-60" data-testid={`button-retry-${testId}`}>
            <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} /> Try again
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {jobs.slice(0, 3).map((relatedJob) => {
            const saved = savedJobIds.has(relatedJob.id);
            const workArrangement = relatedJob.workMode
              ? relatedJob.workMode === "ON_SITE"
                ? "Onsite"
                : relatedJob.workMode === "REMOTE"
                  ? "Remote"
                  : "Hybrid"
              : null;
            const experience = relatedJob.minExperienceYears != null && relatedJob.maxExperienceYears != null
              ? `${relatedJob.minExperienceYears}–${relatedJob.maxExperienceYears} Years`
              : relatedJob.minExperienceYears != null
                ? `${relatedJob.minExperienceYears}+ Years`
                : relatedJob.maxExperienceYears != null
                  ? `Up to ${relatedJob.maxExperienceYears} Years`
                  : null;
            const attributes = [relatedJob.type, workArrangement, experience].filter(Boolean);

            return (
              <article
                key={relatedJob.id}
                className="rounded-xl border border-[#e5e7eb] bg-white px-3 py-3 shadow-[0_1px_4px_rgba(15,23,42,.04)] transition-colors hover:border-[#cbd5df]"
                data-testid={`card-related-job-${relatedJob.id}`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <CompanyMark job={relatedJob} size="small" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/jobs/${relatedJob.id}${routeQuery ? `?${routeQuery}` : ''}`}
                      className="block truncate text-xs font-semibold leading-5 text-[#1d252b] hover:text-[#2756B4]"
                      data-testid={`link-related-job-${relatedJob.id}`}
                    >
                      {relatedJob.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] leading-4 text-[#596168]">
                      {relatedJob.company} · {relatedJob.location}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={saved ? `Remove ${relatedJob.title} from saved opportunities` : `Save ${relatedJob.title}`}
                    aria-pressed={saved}
                    onClick={() => onToggleSave(relatedJob)}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-[#f3f4f6] ${saved ? "text-[#2756B4]" : "text-[#78818a] hover:text-[#2756B4]"}`}
                    data-testid={`button-save-related-job-${relatedJob.id}`}
                  >
                    <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
                  </button>
                </div>
                {attributes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pl-[52px]">
                    {attributes.map((label) => (
                      <span key={label} className="rounded-md bg-[#f3f4f5] px-1.5 py-1 text-[10px] font-medium text-[#454d54]">
                        {label}
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-2 pl-[52px] text-[10px] text-[#69727a]" data-testid={`text-related-job-posted-${relatedJob.id}`}>
                  {formatJobPostingAge(relatedJob.publishedAt, relatedJob.createdAt)}
                </p>
              </article>
            );
          })}
          {jobs.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#d7e1eb] px-3 py-4 text-xs leading-5 text-[#718396]">
              {emptyMessage}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default function JobDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const routeQuery = useSearch();
  const { data: job, isLoading, isError, error: jobError, refetch: retryJob, isFetching: isRetryingJob } = useGetJob(id, {
    query: { enabled: Boolean(id), queryKey: getGetJobQueryKey(id) },
  });
  const similarParams = useMemo(() => {
    if (!job) return undefined;
    return {
      ...(job.category ? { category: job.category } : { type: job.type }),
      pageSize: 100,
      sort: 'latest' as const,
    };
  }, [job]);
  const companyParams = useMemo(() => (
    job ? { search: job.company, pageSize: 100, sort: 'latest' as const } : undefined
  ), [job]);
  const similarQuery = useListJobs(similarParams, {
    query: {
      enabled: Boolean(job),
      queryKey: getListJobsQueryKey(similarParams),
      staleTime: 60_000,
    },
  });
  const companyQuery = useListJobs(companyParams, {
    query: {
      enabled: Boolean(job),
      queryKey: getListJobsQueryKey(companyParams),
      staleTime: 60_000,
    },
  });
  const { user } = useAuth();
  const { preferences, savedJobIds, updatePreference } = useJobPreferences(user?.email ?? 'member');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [applyConfirmationOpen, setApplyConfirmationOpen] = useState(false);
  const isApprovedMember = user?.userType === 'EXTERNAL'
    && user.approvalStatus === 'APPROVED'
    && user.registrationComplete
    && user.isActive;
  const applicationStatusQuery = useGetJobApplicationStatus(id, isApprovedMember && Boolean(job));
  const submitApplication = useSubmitJobApplication();

  const closeDetails = () => setLocation(`/jobs${routeQuery ? `?${routeQuery}` : ''}`);
  const normalizedCompany = job?.company.trim().toLocaleLowerCase();
  const similarJobs = (similarQuery.data?.items ?? []).filter((item) => (
    item.id !== job?.id &&
    item.company.trim().toLocaleLowerCase() !== normalizedCompany &&
    (job?.category
      ? item.category?.trim().toLocaleLowerCase() === job.category.trim().toLocaleLowerCase()
      : item.type === job?.type)
  ));
  const companyJobs = (companyQuery.data?.items ?? []).filter((item) => (
    item.id !== job?.id &&
    item.company.trim().toLocaleLowerCase() === normalizedCompany
  ));
  const saved = job ? preferences[job.id]?.saved ?? false : false;
  const interested = job ? preferences[job.id]?.interested ?? false : false;
  const apply = () => {
    if (!job) return;
    submitApplication.mutate(job.id, {
      onSuccess: async () => {
        setApplyConfirmationOpen(false);
        await queryClient.invalidateQueries({ queryKey: getJobApplicationStatusQueryKey(job.id) });
        await queryClient.invalidateQueries({ queryKey: ['/api/v1/admin/opportunities'] });
        toast({
          title: 'Application submitted',
          description: `Your profile was submitted for ${job.title}.`,
        });
      },
      onError: (error) => {
        toast({
          title: 'Could not submit application',
          description: getApiErrorMessage(error) ?? getJobErrorMessage(error, 'Please try again.'),
          variant: 'destructive',
        });
        if (getJobErrorStatus(error) === 409) void applicationStatusQuery.refetch();
      },
    });
  };
  const toggleRelatedSave = (relatedJob: Job) => {
    const wasSaved = savedJobIds.has(relatedJob.id);
    updatePreference(relatedJob.id, { saved: !wasSaved });
    toast({
      title: wasSaved ? 'Opportunity unsaved' : 'Opportunity saved',
      description: wasSaved ? 'Removed from your saved opportunities on this device.' : 'Saved on this device for your next visit.',
    });
  };
  const contactSubject = job
    ? encodeURIComponent(`Question about ${job.title} at ${job.company}`)
    : '';

  return (
    <>
    <Sheet open onOpenChange={(open) => { if (!open) closeDetails(); }}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        overlayClassName="bg-black/45 backdrop-blur-[1px]"
        overlayTestId="job-detail-overlay"
        className="!inset-x-0 !bottom-0 !top-16 mx-auto !h-auto w-full max-w-[1440px] flex-col gap-0 overflow-hidden rounded-t-[24px] border border-b-0 border-[#cbd9e7] bg-[#f7f9fc] p-0 text-[#17344a] shadow-[0_-12px_60px_rgba(16,40,60,0.22)] sm:!top-[5vh] sm:!w-[96vw] sm:rounded-t-[26px]"
      >
        {isLoading ? (
          <div className="flex h-full min-h-0 flex-col" data-testid="loading-job-detail">
            <div className="flex items-start gap-4 border-b border-[#e5ebf2] bg-white px-5 py-5 sm:px-8">
              <div className="h-14 w-14 animate-pulse rounded-xl bg-[#e4edf8]" />
              <div className="flex-1 space-y-3 pt-1">
                <div className="h-3 w-28 animate-pulse rounded bg-[#e4edf8]" />
                <div className="h-6 w-2/3 animate-pulse rounded bg-[#e4edf8]" />
              </div>
              <SheetClose asChild>
                <button type="button" onClick={closeDetails} aria-label="Close job details" className="rounded-full p-2 text-[#496071] hover:bg-[#eef3f8]" data-testid="button-close-job-detail">
                  <X className="h-5 w-5" />
                </button>
              </SheetClose>
            </div>
            <div className="grid flex-1 gap-5 overflow-y-auto p-5 sm:grid-cols-[minmax(0,1fr)_300px] sm:p-8">
              <div className="h-72 animate-pulse rounded-2xl bg-[#e4edf8]" />
              <div className="h-80 animate-pulse rounded-2xl bg-[#e4edf8]" />
            </div>
          </div>
        ) : isError || !job ? (
          <div className="flex h-full min-h-0 flex-col" data-testid="error-job-detail">
            <div className="flex items-center justify-end border-b border-[#e5ebf2] bg-white px-5 py-3 sm:px-8">
              <SheetClose asChild>
                <button type="button" onClick={closeDetails} aria-label="Close job details" className="rounded-full p-2 text-[#496071] hover:bg-[#eef3f8]" data-testid="button-close-job-detail">
                  <X className="h-5 w-5" />
                </button>
              </SheetClose>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[#e4edf8] text-[#2756B4]">
                <BriefcaseBusiness className="h-7 w-7" />
              </div>
              <h1 className="text-2xl font-display font-medium" data-testid="heading-job-not-found">{getJobErrorStatus(jobError) === 404 || !isError ? 'Job opening not found' : 'Could not load job details'}</h1>
              <p className="mt-2 max-w-md text-sm text-[#718396]">
                {jobError
                  ? getJobErrorMessage(jobError, 'This opportunity could not be loaded. Please try again.')
                  : 'This opportunity may have closed or is no longer available.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {isError && getJobErrorStatus(jobError) !== 404 && <Button type="button" variant="outline" onClick={() => void retryJob()} disabled={isRetryingJob} className="rounded-full border-[#cbd9e7] bg-white" data-testid="button-retry-job-detail"><RefreshCw className={`mr-1.5 h-4 w-4 ${isRetryingJob ? 'animate-spin' : ''}`} /> Try again</Button>}
                <Button type="button" onClick={closeDetails} className="rounded-full bg-[#2756B4] text-white hover:bg-[#1e4799]">
                  Back to jobs
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-0 flex-col" data-testid="job-detail-sheet">
            <header className="relative flex shrink-0 items-start gap-4 border-b border-[#e2e8ef] bg-white px-5 py-4 pr-14 sm:items-center sm:px-8 sm:py-5 sm:pr-20">
              <CompanyMark job={job} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52708a]" data-testid={`text-detail-company-${job.id}`}>
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#2756B4]" />
                  <span className="truncate">{job.company}</span>
                </p>
                <SheetHeader className="mt-1 space-y-0">
                  <SheetTitle
                    className="line-clamp-2 text-left font-display text-2xl font-semibold leading-tight tracking-[-0.035em] text-[#17344a] sm:text-[28px]"
                    data-testid={`heading-job-detail-${job.id}`}
                  >
                    {job.title}
                  </SheetTitle>
                  <SheetDescription className="sr-only">
                    Job details for {job.title} at {job.company}
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#718396]">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>
                  <span>{job.type}</span>
                  {job.workMode && <span>{job.workMode.replace('_', ' ').toLowerCase()}</span>}
                  <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{formatJobPostingAge(job.publishedAt, job.createdAt)}</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  onClick={() => setApplyConfirmationOpen(true)}
                  disabled={!isApprovedMember || applicationStatusQuery.isLoading || applicationStatusQuery.isError || applicationStatusQuery.data?.applied || submitApplication.isPending}
                  className="h-10 rounded-lg bg-[#2756B4] px-4 text-xs font-bold text-white hover:bg-[#1e4799]"
                  data-testid={`button-apply-job-${job.id}`}
                >
                  {submitApplication.isPending
                    ? 'Submitting…'
                    : applicationStatusQuery.data?.applied
                      ? 'Applied'
                      : applicationStatusQuery.isLoading
                        ? 'Checking…'
                        : isApprovedMember
                          ? <>Apply now <Send className="ml-1 h-3.5 w-3.5" /></>
                          : 'Member application'}
                </Button>
                {applicationStatusQuery.isError && isApprovedMember && (
                  <button type="button" onClick={() => void applicationStatusQuery.refetch()} className="text-[10px] font-semibold text-destructive underline">
                    Couldn’t check application status. Retry
                  </button>
                )}
                {job.applicationUrl && (
                  <a href={job.applicationUrl} target="_blank" rel="noreferrer" className="self-center text-[10px] font-semibold text-[#52708a] underline">
                    Organization website
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  aria-pressed={saved}
                  onClick={() => {
                    updatePreference(job.id, { saved: !saved });
                    toast({
                      title: saved ? 'Opportunity unsaved' : 'Opportunity saved',
                      description: saved ? 'Removed from your saved opportunities on this device.' : 'Saved on this device for your next visit.',
                    });
                  }}
                  className="h-10 rounded-lg border-[#d5dee8] px-3 text-xs text-[#496071]"
                  data-testid={`button-save-job-${job.id}`}
                >
                  <Bookmark className={`mr-1.5 h-4 w-4 ${saved ? 'fill-[#e3a52a] text-[#c48b19]' : ''}`} />
                  {saved ? 'Saved' : 'Save'}
                </Button>
              </div>
              <SheetClose asChild>
                <button
                  type="button"
                  onClick={closeDetails}
                  aria-label="Close job details"
                  className="absolute right-3 top-3 rounded-full p-2 text-[#718396] transition-colors hover:bg-[#eef3f8] hover:text-[#17344a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2756B4] sm:right-5 sm:top-4"
                  data-testid="button-close-job-detail"
                >
                  <X className="h-5 w-5" />
                </button>
              </SheetClose>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:gap-8 lg:px-9 lg:py-7">
                <main className="min-w-0">
                  <section aria-labelledby="job-about-heading" className="border-b border-[#e2e8ef] pb-6">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#2756B4]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#e3a52a]" />
                      About this role
                    </div>
                    <h2 id="job-about-heading" className="sr-only">About this role</h2>
                    <p className="mt-3 max-w-4xl text-sm leading-6 text-[#526b7f]" data-testid={`text-detail-description-${job.id}`}>
                      {job.description}
                    </p>
                  </section>

                  <div className="grid gap-x-8 gap-y-5 border-b border-[#e2e8ef] py-6 sm:grid-cols-2">
                    {job.category && <DetailField label="Category" value={job.category} />}
                    {job.education && <DetailField label="Education" value={job.education} />}
                    {job.minExperienceYears != null && (
                      <DetailField label="Experience" value={`${job.minExperienceYears}${job.maxExperienceYears != null ? `–${job.maxExperienceYears}` : '+'} years`} />
                    )}
                    {job.salaryMin != null || job.salaryMax != null ? (
                      <DetailField
                        label="Compensation"
                        value={`${job.salaryCurrency ?? 'USD'} ${job.salaryMin ?? '—'}–${job.salaryMax ?? '—'}`}
                      />
                    ) : null}
                    {job.vacancies != null && <DetailField label="Openings" value={String(job.vacancies)} />}
                    {job.applicationDeadline && (
                      <DetailField label="Application deadline" value={new Date(job.applicationDeadline).toLocaleDateString()} />
                    )}
                    {job.contactEmail && <DetailField label="Contact email" value={job.contactEmail} />}
                  </div>

                  {job.responsibilities.length > 0 && (
                    <DetailListSection title="Responsibilities" icon={<CheckCircle2 className="h-4 w-4" />} items={job.responsibilities} />
                  )}
                  {job.requiredSkills.length > 0 && (
                    <DetailListSection title="Qualifications" icon={<Sparkles className="h-4 w-4" />} items={job.requiredSkills} />
                  )}
                  {job.tags.length > 0 && (
                    <section className="border-b border-[#e2e8ef] py-6">
                      <h2 className="text-sm font-bold text-[#17344a]">Focus areas</h2>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {job.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="rounded-full bg-[#e8eff7] px-3 py-1 text-xs font-semibold text-[#52708a]" data-testid={`badge-detail-tag-${job.id}-${tag.replace(/\s+/g, '-').toLowerCase()}`}>
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </section>
                  )}
                  {job.benefits.length > 0 && (
                    <DetailListSection title="Benefits" icon={<Check className="h-4 w-4" />} items={job.benefits} />
                  )}

                  <section className="mt-6 rounded-xl border border-[#dbe4ed] bg-white p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#17344a]">
                      <Handshake className="h-4 w-4 text-[#2756B4]" />
                      Questions about this opportunity?
                    </div>
                    {job.contactEmail ? (
                      <>
                        {job.applicationInstructions && <p className="mt-2 text-xs leading-5 text-[#718396]">{job.applicationInstructions}</p>}
                        <a
                          href={`mailto:${job.contactEmail}?subject=${contactSubject}`}
                          className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#2756B4] hover:underline"
                          data-testid={`link-contact-community-${job.id}`}
                        >
                          <Mail className="h-3.5 w-3.5" /> Email {job.company}
                        </a>
                      </>
                    ) : (
                      <p className="mt-2 text-xs leading-5 text-[#718396]">Use the organization’s official application page for questions and next steps.</p>
                    )}
                  </section>

                  <section className="mt-4 flex flex-col gap-3 rounded-xl bg-[#eaf1f8] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div>
                      <h2 className="text-sm font-bold text-[#17344a]" data-testid={`heading-interest-${job.id}`}>
                        {interested ? 'Your interest is noted.' : 'Interested in this opportunity?'}
                      </h2>
                      <p className="mt-1 text-xs leading-5 text-[#647b8d]">
                        {interested ? 'Your interest marker is saved on this device.' : 'Save an interest marker and return when you are ready.'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={() => {
                        updatePreference(job.id, { interested: !interested });
                        toast({
                          title: interested ? 'Interest removed' : 'Interest noted',
                          description: interested ? 'Your interest marker was removed from this device.' : 'Your interest marker is saved on this device.',
                        });
                      }}
                      className="h-9 shrink-0 rounded-lg bg-[#2756B4] px-3 text-xs font-bold text-white hover:bg-[#1e4799]"
                      data-testid={`button-interest-job-${job.id}`}
                    >
                      {interested ? <CheckCircle2 className="mr-1.5 h-4 w-4" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                      {interested ? 'Interest noted' : 'I’m interested'}
                    </Button>
                  </section>
                </main>

                <aside className="space-y-6 lg:pl-1" aria-label="Related opportunities">
                  <RelatedJobsSection
                    title="Similar jobs"
                    jobs={similarJobs}
                    isLoading={similarQuery.isLoading}
                    isError={similarQuery.isError}
                    error={similarQuery.error}
                    testId="section-similar-jobs"
                    emptyMessage="No similar published jobs are available right now."
                    savedJobIds={savedJobIds}
                    onToggleSave={toggleRelatedSave}
                    onRetry={() => { void similarQuery.refetch(); }}
                    isRetrying={similarQuery.isFetching}
                    routeQuery={routeQuery}
                  />
                  <RelatedJobsSection
                    title={`Other jobs from ${job.company}`}
                    jobs={companyJobs}
                    isLoading={companyQuery.isLoading}
                    isError={companyQuery.isError}
                    error={companyQuery.error}
                    testId="section-company-jobs"
                    emptyMessage={`There are no other published jobs from ${job.company} right now.`}
                    savedJobIds={savedJobIds}
                    onToggleSave={toggleRelatedSave}
                    onRetry={() => { void companyQuery.refetch(); }}
                    isRetrying={companyQuery.isFetching}
                    routeQuery={routeQuery}
                  />
                </aside>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
    <Dialog open={applyConfirmationOpen} onOpenChange={(open) => { if (!submitApplication.isPending) setApplyConfirmationOpen(open); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Submit your application?</DialogTitle>
          <DialogDescription>
            Your account profile will be shared with portal administrators reviewing applicants for {job?.title}.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-[#dbe4ed] bg-[#f7fafc] p-4 text-sm">
          <p className="font-semibold">{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Member'}</p>
          <p className="mt-1 break-all text-[#52708a]">{user?.email || 'Email not available'}</p>
          {user?.mobileNumber && <p className="mt-1 text-[#52708a]">{user.mobileNumber}</p>}
          {user?.organizationName && <p className="mt-1 text-[#52708a]">{user.organizationName}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitApplication.isPending} onClick={() => setApplyConfirmationOpen(false)}>Cancel</Button>
          <Button type="button" disabled={!job || submitApplication.isPending} onClick={apply} className="bg-[#2756B4] text-white hover:bg-[#1e4799]">
            {submitApplication.isPending ? 'Submitting…' : 'Submit application'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#718396]">{label}</p>
      <p className="mt-1 text-sm text-[#344e61]">{value}</p>
    </div>
  );
}

function DetailListSection({
  title,
  icon,
  items,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
}) {
  return (
    <section className="border-b border-[#e2e8ef] py-6">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#17344a]">
        <span className="text-[#2756B4]">{icon}</span>
        {title}
      </h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="flex items-start gap-2.5 text-sm leading-6 text-[#526b7f]" data-testid={`text-detail-${title.toLowerCase()}-${index}`}>
            <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#e3a52a]" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
