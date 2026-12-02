import { useEffect, useMemo, useState } from 'react';
import { getGetDashboardQueryKey, getGetJobQueryKey, getGetProfileQueryKey, getListDirectoryQueryKey, getListEventsQueryKey, getListJobsQueryKey, useGetDashboard, useGetJob, useGetProfile, useListDirectory, useListEvents, useListJobs, useUpdateProfile } from '../api-client';
import type { DirectoryMember, Event, Job, Profile } from '../api-client';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Bookmark, CalendarDays, Check, ExternalLink, List, MapPin, Search, Sparkles, UsersRound, Verified } from 'lucide-react';
import { Link, useLocation, useParams } from 'wouter';
import { useAuth } from '../authentication/auth-context';
import { Avatar, PageHeading, PortalShell, StatPill } from '../components/portal-shell';
import { brandingConfig } from '../branding/branding';
import { Calendar } from '../components/ui/calendar';
import { fallbackEvents, fallbackJobs, fallbackMembers, fallbackProfile } from '../lib/portal-data';

const parseDateValue = (value?: string | null) => {
  const normalized = typeof value === 'string' ? value.trim() : '';
  const dateOnly = normalized.split('T')[0];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  const parsed = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : normalized
      ? new Date(normalized)
      : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
};
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const eventDateKey = (value?: string | null) => {
  const date = parseDateValue(value);
  return date ? dateKey(date) : null;
};
const fmtDate = (value?: string | null) => {
  const parsed = parseDateValue(value);
  if (!parsed) return { day: '—', month: 'TBD', weekday: '' };
  return {
    day: parsed.toLocaleDateString('en-US', { day: '2-digit' }),
    month: parsed.toLocaleDateString('en-US', { month: 'short' }),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'short' }),
  };
};
const message = (error: boolean) => error ? <div className="mb-5 flex items-center justify-between rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-xs text-foreground"><span>Showing a saved preview while we reconnect.</span><button type="button" className="font-bold text-primary" onClick={() => window.location.reload()} data-testid="button-retry-data">Try again</button></div> : null;
const initials = (value: string) => value.split(' ').map((x) => x[0]).slice(0, 2).join('');
const currentDateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

function SearchLoading({ label }: { label: string }) {
  return <p role="status" className="rounded-2xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground" data-testid={`status-${label}-loading`}>Loading {label}…</p>;
}

function SearchFailure({ label, onRetry }: { label: string; onRetry: () => void }) {
  return <div role="alert" className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-5 sm:flex-row sm:items-center" data-testid={`status-${label}-error`}><div><p className="text-sm font-bold text-foreground">Couldn’t load {label}.</p><p className="mt-1 text-xs text-muted-foreground">This is a connection error, not an empty result. Try again in a moment.</p></div><button type="button" onClick={onRetry} className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground" data-testid={`button-retry-${label}`}>Try again</button></div>;
}

function getHttpErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null;
  const status = Number((error as { status?: unknown }).status);
  return Number.isInteger(status) && status > 0 ? status : null;
}

function ExternalDashboardFailure({
  error,
  onRetry,
  isRetrying,
}: {
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  const status = getHttpErrorStatus(error);
  const description =
    status === 401
      ? "Your sign-in may have expired. Sign in again, or retry if you just reconnected."
      : status === 403
        ? "Your account’s community access could not be confirmed. Try again, and contact support if this continues."
        : status && status >= 500
          ? "The community service is temporarily unavailable. Your account is unchanged; please try again."
          : "Check your connection and try again. Your account details have not been changed.";

  return (
    <section
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-5 sm:flex-row sm:items-center"
      data-testid="status-external-dashboard-error"
    >
      <div>
        <h2 className="text-sm font-bold text-foreground">Couldn’t load your community.</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {status === 401 && (
          <Link
            href="/#member-login-email"
            className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
            data-testid="link-dashboard-sign-in"
          >
            Sign in again
          </Link>
        )}
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="rounded-full border border-primary px-4 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground disabled:cursor-wait disabled:opacity-60"
          data-testid="button-retry-external-dashboard"
        >
          {isRetrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    </section>
  );
}

export function DashboardPage() {
  const query = useGetDashboard();
  const { user } = useAuth();
  const data = query.data;
  if (user?.userType === 'EXTERNAL') {
    if (query.isLoading) {
      return <PortalShell><div className="mx-auto max-w-[1180px]"><SearchLoading label="your community" /></div></PortalShell>;
    }
    if (query.isError || !data) {
      return <PortalShell><div className="mx-auto max-w-[1180px]"><ExternalDashboardFailure error={query.error} onRetry={() => { void query.refetch(); }} isRetrying={query.isFetching} /></div></PortalShell>;
    }
    const firstName = user.firstName?.trim() || 'there';
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Member';
    return <PortalShell><div className="mx-auto max-w-[1180px]">
      <section className="relative mb-7 overflow-hidden rounded-[28px] bg-primary p-6 text-primary-foreground shadow-[0_18px_45px_rgba(24,67,108,0.14)] sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="relative">
          <p className="mb-3 flex items-center gap-2 font-mono-app text-[10px] uppercase tracking-[.18em] text-[color:var(--brand-accent-on-primary)]"><Sparkles size={14} /> Your {brandingConfig.shortName} community</p>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-[-.045em] sm:text-4xl" data-testid="text-dashboard-greeting">Good to see you, {firstName}.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">A welcoming space for current Scholars and Alumni to stay connected.</p>
        </div>
      </section>
      <section className="mb-7 rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="member-profile-heading">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={displayName} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">Your account</p>
            <h2 id="member-profile-heading" className="mt-1 font-display text-2xl font-bold text-primary" data-testid="text-member-profile-name">{displayName}</h2>
            <p className="mt-1 break-all text-sm text-muted-foreground" data-testid="text-member-profile-email">{user.email ?? 'Email not available'}</p>
          </div>
          <Link href="/profile" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 px-4 text-sm font-semibold text-primary hover:bg-primary/5" data-testid="link-member-profile">View profile</Link>
        </div>
        <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Mobile number</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-member-profile-mobile">{user.mobileNumber || 'Not provided'}</dd></div>
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Organization</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-member-profile-organization">{user.organizationName || 'Not provided'}</dd></div>
        </dl>
      </section>
      <section className="rounded-3xl border border-border bg-card p-7 sm:p-9" aria-label="Community updates">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Sparkles size={22} /></div>
        <h2 className="mt-5 font-display text-2xl font-bold text-primary">Community updates</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">There are no community updates to show yet. Check back here for news and conversations from the {brandingConfig.shortName} community.</p>
      </section>
    </div></PortalShell>;
  }
  if (query.isLoading) {
    return <PortalShell><div className="mx-auto max-w-[1180px]"><SearchLoading label="your community" /></div></PortalShell>;
  }
  if (query.isError || !data) {
    return <PortalShell><div className="mx-auto max-w-[1180px]"><SearchFailure label="your community" onRetry={() => { void query.refetch(); }} /></div></PortalShell>;
  }

  const { profile, upcomingEvents: events, recentJobs: jobs, stats } = data;
  const firstName = user?.userType === 'INTERNAL'
    ? user.firstName?.trim() || 'there'
    : profile.name.trim().split(/\s+/)[0] || 'there';
  return <PortalShell><div className="mx-auto max-w-[1180px]">
    <section className="relative mb-8 overflow-hidden rounded-[28px] bg-primary p-6 text-primary-foreground shadow-[0_18px_45px_rgba(24,67,108,0.14)] sm:p-9">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-16 h-56 w-56 rounded-full border border-white/10" />
      <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="mb-3 flex items-center gap-2 font-mono-app text-[10px] uppercase tracking-[.18em] text-[color:var(--brand-accent-on-primary)]"><Sparkles size={14} /> Your {brandingConfig.shortName} community · {currentDateLabel}</p>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-[-.045em] sm:text-5xl" data-testid="text-dashboard-greeting">Good to see you, {firstName}.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/75">A place to catch up, find the people who understand your journey, and see what’s happening across the {brandingConfig.shortName} community.</p>
        </div>
        <Link href="/directory" className="relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground transition hover:-translate-y-0.5 hover:brightness-105" data-testid="link-dashboard-discover">Find your people <ArrowRight size={15} /></Link>
      </div>
      <div className="relative mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/75">
        <span className="inline-flex items-center gap-2"><UsersRound size={15} /> {stats.directoryMembers} community members</span>
        <span className="inline-flex items-center gap-2"><CalendarDays size={15} /> {stats.upcomingEvents} upcoming gatherings</span>
        <span className="inline-flex items-center gap-2"><Bookmark size={15} /> {stats.openOpportunities} opportunities to explore</span>
      </div>
    </section>
    <div className="grid gap-7 lg:grid-cols-[1.15fr_.85fr]">
      <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="dashboard-events-heading">
        <div className="flex items-start justify-between gap-3"><div><p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-accent-foreground">Gather, learn, celebrate</p><h2 id="dashboard-events-heading" className="mt-1 font-display text-2xl font-bold tracking-[-.03em] text-primary">Around the community</h2></div><Link href="/events" className="shrink-0 text-xs font-bold text-primary hover:underline" data-testid="link-dashboard-all-events">All events</Link></div>
        {events.length ? <div className="mt-6 divide-y divide-border">{events.slice(0, 3).map((event) => { const date = fmtDate(event.date); return <Link href="/events" key={event.id} className="group flex gap-4 py-4 first:pt-0 last:pb-0" data-testid={`card-dashboard-event-${event.id}`}><div className="grid h-14 w-12 shrink-0 content-center rounded-xl bg-[#eaf2f6] text-center"><span className="font-mono-app text-[10px] uppercase text-muted-foreground">{date.month}</span><span className="font-display text-xl font-bold leading-6 text-primary">{date.day}</span></div><div className="min-w-0 self-center"><p className="truncate text-sm font-bold group-hover:text-primary">{event.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{event.time} · {event.isVirtual ? 'Online' : event.location}</p></div><ArrowRight aria-hidden="true" size={16} className="ml-auto mt-2 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" /></Link>; })}</div> : <p className="mt-6 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">There are no upcoming events right now. Check back soon.</p>}
      </section>
      <section className="rounded-3xl bg-[#f0e4c6] p-6 sm:p-8" aria-labelledby="dashboard-opportunities-heading">
        <div className="flex items-start justify-between gap-3"><div><p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-accent-foreground">Shared knowledge</p><h2 id="dashboard-opportunities-heading" className="mt-1 font-display text-2xl font-bold tracking-[-.03em] text-foreground">Open doors</h2></div><Link href="/jobs" className="shrink-0 text-xs font-bold text-primary hover:underline" data-testid="link-dashboard-all-jobs">All opportunities</Link></div>
        {jobs.length ? <div className="mt-6 space-y-3">{jobs.slice(0, 3).map((job) => <article key={job.id} className="rounded-2xl border border-[#e0d3b2] bg-[#fffaf0] p-4"><p className="font-mono-app text-[10px] uppercase tracking-[.12em] text-[#96773a]">{job.posted} · {job.type}</p><h3 className="mt-2 font-display text-lg font-bold leading-tight text-[#17475f]"><Link href={`/jobs/${job.id}`} className="hover:underline">{job.title}</Link></h3><p className="mt-1 text-xs text-[#64777d]">{job.company} · {job.location}</p></article>)}</div> : <p className="mt-6 rounded-xl bg-white/60 p-4 text-sm text-[#64777d]">There are no open opportunities right now. Check back soon.</p>}
      </section>
    </div>
    {user?.userType !== 'INTERNAL' && (
      <section className="mt-7 flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8" aria-labelledby="dashboard-profile-heading">
        <div><p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">Your place in the network</p><h2 id="dashboard-profile-heading" className="mt-1 font-display text-2xl font-bold tracking-[-.03em] text-primary">Your profile is {profile.completion}% complete.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">A clear bio and a couple of interests help people find shared ground with you.</p></div>
        <Link href="/profile" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:brightness-110" data-testid="link-dashboard-edit-profile">Update my profile <ArrowRight size={15} /></Link>
      </section>
    )}
  </div></PortalShell>;
}

export function ProfilePage() {
  const { user } = useAuth();
  const query = useGetProfile({
    query: {
      enabled: user?.userType === 'EXTERNAL',
      retry: false,
    },
  });
  const queryClient = useQueryClient();
  const profile = query.data ?? fallbackProfile;
  const update = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<Profile>(profile);

  useEffect(() => {
    if (query.data) setForm(query.data);
  }, [query.data]);

  const beginEdit = () => { setForm(profile); setEditing(true); setSaved(false); };
  const save = () => update.mutate(
    {
      data: {
        name: form.name,
        role: form.role,
        location: form.location,
        bio: form.bio,
        interests: form.interests,
        graduationYear: Number(form.graduationYear),
        avatarUrl: form.avatarUrl,
      },
    },
    {
      onSuccess: (updated) => {
        queryClient.setQueryData(getGetProfileQueryKey(), updated);
        void queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        setForm(updated);
        setEditing(false);
        setSaved(true);
      },
    },
  );
  if (user?.userType === 'INTERNAL') {
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Internal user';
    return <PortalShell><div className="mx-auto max-w-[1000px]">
      <PageHeading eyebrow="Workforce account" title="My profile" description="Your account details from the JKCF workforce directory." />
      <section className="rounded-3xl border border-border bg-card p-6 sm:p-9" aria-labelledby="internal-profile-name">
        <div className="flex items-center gap-5 border-b border-border pb-6">
          <Avatar name={displayName} size="lg" />
          <div className="min-w-0">
            <p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">Internal account</p>
            <h2 id="internal-profile-name" className="mt-1 break-words font-display text-3xl font-bold tracking-[-.04em] text-primary" data-testid="text-profile-name">{displayName}</h2>
          </div>
        </div>
        <dl className="grid gap-x-8 gap-y-6 pt-6 sm:grid-cols-2">
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Email</dt><dd className="mt-1 break-all text-sm font-semibold" data-testid="text-profile-email">{user.email || 'Not provided'}</dd></div>
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Application role</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-profile-role">{user.applicationRole || 'No role assigned'}</dd></div>
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Mobile number</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-profile-mobile">{user.mobileNumber || 'Not provided'}</dd></div>
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Organization</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-profile-organization">{user.organizationName || 'Not provided'}</dd></div>
          <div><dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Account status</dt><dd className="mt-1 text-sm font-semibold" data-testid="text-profile-status">{user.isActive ? 'Active' : 'Inactive'}</dd></div>
        </dl>
      </section>
    </div></PortalShell>;
  }
  if (query.isLoading) {
    return (
      <PortalShell>
        <div className="mx-auto max-w-[1000px]">
          <PageHeading
            eyebrow="Your place in the network"
            title="My profile"
            description="Manage the profile details shared with your community."
          />
          <SearchLoading label="profile" />
        </div>
      </PortalShell>
    );
  }

  if (query.isError || !query.data) {
    return (
      <PortalShell>
        <div className="mx-auto max-w-[1000px]">
          <PageHeading
            eyebrow="Your place in the network"
            title="My profile"
            description="Manage the profile details shared with your community."
          />
          <SearchFailure label="profile" onRetry={() => void query.refetch()} />
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell>
      <div className="mx-auto max-w-[1000px]">
        <PageHeading
          eyebrow="Your place in the network"
          title="My profile"
          description="Manage the profile details shared with your community."
          action={
            !editing && (
              <button
                type="button"
                onClick={beginEdit}
                className="rounded-full bg-primary px-5 py-3 text-xs font-bold text-primary-foreground hover:brightness-110"
                data-testid="button-edit-profile"
              >
                Edit profile
              </button>
            )
          }
        />

        {user?.userType === 'EXTERNAL' && (
          <section
            className="mb-6 rounded-3xl border border-border bg-card p-6 sm:p-8"
            aria-labelledby="profile-account-heading"
          >
            <h2 id="profile-account-heading" className="font-display text-lg font-bold text-primary">
              Account details
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your Microsoft account identity is read-only here.
            </p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Email</dt>
                <dd className="mt-1 break-all text-sm font-semibold" data-testid="text-profile-email">
                  {user.email || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Mobile number</dt>
                <dd className="mt-1 text-sm font-semibold" data-testid="text-profile-mobile">
                  {user.mobileNumber || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Organization</dt>
                <dd className="mt-1 text-sm font-semibold" data-testid="text-profile-organization">
                  {user.organizationName || 'Not provided'}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {saved && (
          <div
            className="mb-5 flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-3 text-xs font-bold text-primary"
            data-testid="status-profile-saved"
            role="status"
          >
            <Check size={15} /> Profile saved.
          </div>
        )}

        {update.isError && (
          <div
            className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            data-testid="status-profile-save-error"
            role="alert"
          >
            Could not save your profile. Check the information and try again.
          </div>
        )}

        {editing ? (
          <ProfileForm
            form={form}
            setForm={setForm}
            onCancel={() => setEditing(false)}
            onSave={save}
            pending={update.isPending}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[.75fr_1.25fr]">
            <section className="rounded-3xl bg-secondary p-7">
              <Avatar name={profile.name} image={profile.avatarUrl} size="lg" />
              <p className="mt-6 font-mono-app text-[10px] uppercase tracking-[.18em] text-muted-foreground">
                Member profile
              </p>
              <h2
                className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-primary"
                data-testid="text-profile-name"
              >
                {profile.name}
              </h2>
              <p className="mt-1 text-sm font-semibold text-foreground/70">{profile.role}</p>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin size={13} /> {profile.location}
              </p>
              <div className="mt-8 border-t border-foreground/10 pt-5">
                <p className="text-[11px] leading-5 text-muted-foreground">Profile visibility</p>
                <p className="mt-1 text-xs font-bold text-primary">Visible to community members</p>
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-card p-7 sm:p-9">
              <div>
                <p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">
                  In their words
                </p>
                <p
                  className="mt-4 max-w-2xl font-display text-3xl font-bold leading-tight tracking-[-.035em] text-primary"
                  data-testid="text-profile-bio"
                >
                  “{profile.bio}”
                </p>
              </div>
              <div className="mt-10 border-t border-border pt-6">
                <p className="text-xs font-bold text-muted-foreground">Curious about</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {profile.interests.map((interest) => (
                    <span key={interest} className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground/75">
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-12 gap-y-5 border-t border-border pt-6">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Context</p>
                  <p className="mt-1 text-sm font-bold">{profile.context ?? 'Community member'}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Class of</p>
                  <p className="mt-1 text-sm font-bold">{profile.graduationYear}</p>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </PortalShell>
  );
}

function ProfileForm({ form, setForm, onCancel, onSave, pending }: { form: Profile; setForm: (v: Profile) => void; onCancel: () => void; onSave: () => void; pending: boolean }) {
  const set = (key: keyof Profile, value: string | number | string[]) => setForm({ ...form, [key]: value });
  return (
    <form
      className="rounded-3xl border border-border bg-card p-6 sm:p-9"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="text-xs font-bold">
          Name
          <input
            required
            minLength={1}
            value={form.name}
            onChange={(event) => set('name', event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="input-profile-name"
          />
        </label>
        <label className="text-xs font-bold">
          Role or title
          <input
            required
            minLength={1}
            value={form.role}
            onChange={(event) => set('role', event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="input-profile-role"
          />
        </label>
        <label className="text-xs font-bold">
          Location
          <input
            required
            minLength={1}
            value={form.location}
            onChange={(event) => set('location', event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="input-profile-location"
          />
        </label>
        <label className="text-xs font-bold">
          Cohort / graduation year
          <input
            required
            min={1900}
            max={2200}
            step={1}
            type="number"
            value={form.graduationYear ?? ''}
            onChange={(event) => set('graduationYear', Number(event.target.value))}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="input-profile-year"
          />
        </label>
        <label className="text-xs font-bold sm:col-span-2">
          Bio
          <textarea
            value={form.bio}
            onChange={(event) => set('bio', event.target.value)}
            rows={4}
            className="mt-2 w-full resize-none rounded-xl border border-input bg-background p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="textarea-profile-bio"
          />
        </label>
        <label className="text-xs font-bold sm:col-span-2">
          Interests <span className="font-normal text-muted-foreground">(comma separated)</span>
          <input
            value={form.interests.join(', ')}
            onChange={(event) =>
              set(
                'interests',
                event.target.value.split(',').map((interest) => interest.trim()).filter(Boolean),
              )
            }
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            data-testid="input-profile-interests"
          />
        </label>
      </div>
      <div className="mt-8 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-5 py-3 text-xs font-bold hover:bg-muted"
          data-testid="button-cancel-profile"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-primary px-6 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50"
          data-testid="button-save-profile"
        >
          {pending ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

export function DirectoryPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list');
  const params = useMemo(() => {
    const filters: { search?: string; role?: string; location?: string } = {};
    if (search.trim()) filters.search = search.trim();
    if (role) filters.role = role;
    if (location.trim()) filters.location = location.trim();
    return Object.keys(filters).length ? filters : undefined;
  }, [search, role, location]);
  const query = useListDirectory(params, { query: { queryKey: getListDirectoryQueryKey(params) } });
  const members = query.data?.members ?? [];
  const clearFilters = () => { setSearch(''); setRole(''); setLocation(''); };
  return <PortalShell><div className="mx-auto max-w-[1180px]"><PageHeading eyebrow="A generous network" title="Find your people." description="Search the community by name, role, or the kind of work that keeps you curious." /><div className="mb-6 flex flex-col gap-3"><div className="relative"><Search size={17} className="absolute left-4 top-3.5 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Try “designer”, “Berkeley”, or “climate”" className="h-12 w-full rounded-2xl border border-border bg-card pl-11 pr-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" data-testid="input-directory-search" /></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-muted-foreground">Role<select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter members by role" className="mt-1.5 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" data-testid="select-directory-role"><option value="">All roles</option><option value="Alumni">Alumni</option><option value="Scholar">Scholar</option><option value="Student">Student</option><option value="Community partner">Community partner</option></select></label><label className="text-xs font-semibold text-muted-foreground">Location<input value={location} onChange={(e) => setLocation(e.target.value)} aria-label="Filter members by location" placeholder="Any city or state" className="mt-1.5 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" data-testid="input-directory-location" /></label></div><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground" data-testid="text-directory-result-count">{query.data ? `${query.data.total} members found` : ''}</p>{(search || role || location) && <button type="button" onClick={clearFilters} className="text-xs font-bold text-primary hover:underline" data-testid="button-directory-clear-filters">Clear filters</button>}</div></div>{query.isLoading ? <SearchLoading label="members" /> : query.isError ? <SearchFailure label="members" onRetry={() => { void query.refetch(); }} /> : members.length === 0 ? <EmptyState icon={<UsersRound />} title="No members match those filters" description="Try a broader search or clear one of the filters to see more of the community." action="Clear filters" onAction={clearFilters} /> : view === 'map' ? <div className="overflow-hidden rounded-3xl border border-border bg-card"><div className="relative h-[520px]"><iframe title={`${brandingConfig.shortName} Member Community map`} className="h-full w-full grayscale-[.25] contrast-[.9]" src="https://www.openstreetmap.org/export/embed.html?bbox=-122.55%2C37.65%2C-122.15%2C38.02&layer=mapnik" data-testid="iframe-directory-map" /><div className="absolute left-5 top-5 rounded-2xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur"><p className="font-mono-app text-[10px] uppercase tracking-widest text-primary">Matching members</p><p className="mt-1 text-sm font-bold">{members.length} members found</p></div></div></div> : <div className="grid gap-4 md:grid-cols-2">{members.map((member) => <MemberCard key={member.id} member={member} />)}</div>}</div></PortalShell>;
}

function MemberCard({ member }: { member: DirectoryMember }) {
  return <article className="group rounded-3xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/35 hover:shadow-[var(--shadow-md)]" data-testid={`card-directory-member-${member.id}`}><div className="flex gap-4"><Avatar name={member.name} image={member.avatarUrl} size="lg" /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div><h2 className="font-display text-2xl font-bold tracking-[-.03em] text-primary" data-testid={`text-member-name-${member.id}`}>{member.name}</h2><p className="mt-0.5 text-xs font-semibold text-muted-foreground">{member.role}</p></div>{member.verified && <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary"><Verified size={12} /> Verified</span>}</div><p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={12} /> {member.location} {member.distance && <span>· {member.distance} mi</span>}</p></div></div><p className="mt-5 line-clamp-2 text-sm leading-6 text-muted-foreground">{member.bio}</p><div className="mt-4 flex flex-wrap gap-2">{(member.focus ?? []).map((tag) => <span key={tag} className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">{tag}</span>)}</div><button type="button" className="mt-5 w-full rounded-xl border border-primary/30 py-2.5 text-xs font-bold text-primary opacity-90 transition-colors hover:bg-primary hover:text-primary-foreground" data-testid={`button-connect-member-${member.id}`}>Say hello</button></article>;
}

export function EventsPage() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [registered, setRegistered] = useState<string[]>(() => JSON.parse(localStorage.getItem('cg-registered-events') ?? '[]'));
  const [selectedDate, setSelectedDate] = useState<Date>();
  const params = useMemo(() => {
    const filters: { search?: string; type?: string } = {};
    if (search.trim()) filters.search = search.trim();
    if (type) filters.type = type;
    return Object.keys(filters).length ? filters : undefined;
  }, [search, type]);
  const query = useListEvents(params, { query: { queryKey: getListEventsQueryKey(params) } });
  const events = query.data ?? [];
  const clearFilters = () => { setSearch(''); setType(''); };
  const toggle = (id: string) => { const next = registered.includes(id) ? registered.filter((x) => x !== id) : [...registered, id]; setRegistered(next); localStorage.setItem('cg-registered-events', JSON.stringify(next)); };
  return <PortalShell><div className="mx-auto max-w-[1120px]"><PageHeading eyebrow="Make a little time" title="Gather round." description="Good conversations tend to happen when someone makes the first plan." action={<div className="flex items-center gap-2 rounded-full bg-secondary px-4 py-2.5 text-xs font-bold text-foreground"><CalendarDays size={15} /> {registered.length} saved</div>} /><div className="mb-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]"><div className="relative"><Search size={16} className="absolute left-4 top-3.5 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events" className="h-11 w-full rounded-xl border border-border bg-card pl-10 text-sm outline-none focus:border-primary" data-testid="input-events-search" /></div><label className="text-xs font-semibold text-muted-foreground">Event type<select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter events by type" className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" data-testid="select-events-type"><option value="">All event types</option><option value="Community">Community</option><option value="Career">Career</option><option value="Local">Local</option><option value="Learning">Learning</option></select></label><div className="flex h-11 self-end rounded-xl border border-border bg-card p-1" aria-label="Event view"><button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`} data-testid="button-events-list-view"><List size={14} /> List</button><button type="button" onClick={() => setView('calendar')} aria-pressed={view === 'calendar'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${view === 'calendar' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`} data-testid="button-events-calendar-view"><CalendarDays size={14} /> Calendar</button></div></div>{(search || type) && <div className="mb-5 flex items-center justify-between"><p className="text-xs text-muted-foreground" data-testid="text-events-result-count">{query.data ? `${events.length} events found` : ''}</p><button type="button" onClick={clearFilters} className="text-xs font-bold text-primary hover:underline" data-testid="button-events-clear-filters">Clear filters</button></div>}{query.isLoading ? <SearchLoading label="events" /> : query.isError ? <SearchFailure label="events" onRetry={() => { void query.refetch(); }} /> : events.length === 0 ? <EmptyState icon={<CalendarDays />} title="No events match those filters" description="Try another search or event type to see what is coming up." action="Clear filters" onAction={clearFilters} /> : view === 'list' ? <div className="space-y-4">{events.map((event, index) => <EventCard key={event.id} event={event} index={index} registered={registered.includes(event.id)} onToggle={() => toggle(event.id)} />)}</div> : <EventCalendarView events={events} selectedDate={selectedDate} onSelectDate={setSelectedDate} registered={registered} onToggle={toggle} />}</div></PortalShell>;
}

function EventCalendarView({ events, selectedDate, onSelectDate, registered, onToggle }: { events: Event[]; selectedDate?: Date; onSelectDate: (date?: Date) => void; registered: string[]; onToggle: (id: string) => void }) {
  const eventDates = useMemo(() => events.map((event) => parseDateValue(event.date)).filter((date): date is Date => Boolean(date)), [events]);
  const activeDate = selectedDate ?? eventDates[0];
  const activeKey = activeDate ? dateKey(activeDate) : null;
  const activeEvents = activeKey ? events.filter((event) => eventDateKey(event.date) === activeKey) : [];
  const activeLabel = activeDate?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'Upcoming events';
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-6">
      <Calendar mode="single" selected={activeDate} onSelect={(date) => onSelectDate(date instanceof Date ? date : undefined)} modifiers={{ eventDay: eventDates }} modifiersClassNames={{ eventDay: 'bg-primary/10 rounded-md' }} className="mx-auto w-full max-w-md" />
      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-primary" /> Event dates are highlighted</div>
    </section>
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
      <p className="font-mono-app text-[10px] uppercase tracking-[.16em] text-primary">Selected date</p>
      <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-.03em] text-primary" data-testid="text-calendar-selected-date">{activeLabel}</h2>
      {activeEvents.length ? <div className="mt-5 space-y-3">{activeEvents.map((event) => <CalendarEventRow key={event.id} event={event} registered={registered.includes(event.id)} onToggle={() => onToggle(event.id)} />)}</div> : <p className="mt-5 rounded-2xl bg-muted px-4 py-5 text-sm leading-6 text-muted-foreground">No events are scheduled for this day. Choose a highlighted date to see its details.</p>}
    </section>
  </div>;
}

function CalendarEventRow({ event, registered, onToggle }: { event: Event; registered: boolean; onToggle: () => void }) {
  const date = fmtDate(event.date);
  return <article className="rounded-2xl border border-border bg-background p-4" data-testid={`card-calendar-event-${event.id}`}><div className="flex items-start gap-3"><div className="w-10 shrink-0 text-center"><span className="block font-mono-app text-[10px] uppercase text-muted-foreground">{date.month}</span><span className="font-display text-2xl font-semibold text-primary">{date.day}</span></div><div className="min-w-0 flex-1"><p className="font-mono-app text-[10px] uppercase tracking-[.12em] text-primary">{event.type}</p><h3 className="mt-1 font-display text-lg font-semibold leading-tight text-primary">{event.title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{event.time} · {event.isVirtual ? 'Online' : event.location}</p></div></div><button type="button" onClick={onToggle} className={`mt-4 w-full rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${registered ? 'bg-primary/10 text-primary' : 'bg-primary text-primary-foreground hover:brightness-110'}`} data-testid={`button-calendar-register-${event.id}`}>{registered ? <span className="flex items-center justify-center gap-1.5"><Check size={14} /> Going</span> : 'I’m interested'}</button></article>;
}

function EventCard({ event, index, registered, onToggle }: { event: Event; index: number; registered: boolean; onToggle: () => void }) {
  const date = fmtDate(event.date);
  return <article className="group grid gap-5 rounded-3xl border border-border bg-card p-5 transition-all hover:border-primary/35 sm:grid-cols-[82px_1fr_auto] sm:items-center sm:p-6" data-testid={`card-event-${event.id}`}><div className={`flex h-[82px] flex-col items-center justify-center rounded-2xl ${index % 3 === 0 ? 'bg-accent/25' : index % 3 === 1 ? 'bg-primary/10' : 'bg-secondary'}`}><span className="font-mono-app text-[10px] uppercase tracking-wider text-muted-foreground">{date.month}</span><span className="font-display text-3xl font-bold text-primary">{date.day}</span><span className="text-[10px] font-bold text-muted-foreground">{date.weekday}</span></div><div><div className="flex flex-wrap items-center gap-2"><span className="font-mono-app text-[10px] uppercase tracking-[.12em] text-primary">{event.type}</span>{event.isVirtual && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Online</span>}</div><h2 className="mt-2 font-display text-2xl font-bold tracking-[-.03em] text-primary">{event.title}</h2><p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{event.time} · {event.isVirtual ? 'Join from anywhere' : event.location}</p></div><button type="button" onClick={onToggle} className={`rounded-full px-4 py-2.5 text-xs font-bold transition-colors ${registered ? 'bg-primary/10 text-primary' : 'bg-primary text-primary-foreground hover:brightness-110'}`} data-testid={`button-register-event-${event.id}`}>{registered ? <span className="flex items-center gap-1.5"><Check size={14} /> Going</span> : 'I’m interested'}</button></article>;
}

export function JobsPage() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [location, setLocation] = useState('');
  const [saved, setSaved] = useState<string[]>(() => JSON.parse(localStorage.getItem('cg-saved-jobs') ?? '[]'));
  const params = useMemo(() => {
    const filters: { search?: string; type?: string; location?: string } = {};
    if (search.trim()) filters.search = search.trim();
    if (type) filters.type = type;
    if (location.trim()) filters.location = location.trim();
    return Object.keys(filters).length ? filters : undefined;
  }, [search, type, location]);
  const query = useListJobs(params, { query: { queryKey: getListJobsQueryKey(params) } });
  const jobs = query.data?.items ?? [];
  const clearFilters = () => { setSearch(''); setType(''); setLocation(''); };
  const toggle = (id: string) => { const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]; setSaved(next); localStorage.setItem('cg-saved-jobs', JSON.stringify(next)); };
  return <PortalShell><div className="mx-auto max-w-[1120px]"><PageHeading eyebrow="A nudge in the right direction" title="Open doors." description="Opportunities shared by people who know this community — and the work it takes to grow." action={<div className="flex items-center gap-2 rounded-full bg-secondary px-4 py-2.5 text-xs font-bold"><Bookmark size={15} /> {saved.length} saved</div>} /><div className="mb-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_minmax(0,220px)]"><div className="relative"><Search size={16} className="absolute left-4 top-3.5 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search roles, organizations, or skills" className="h-11 w-full rounded-xl border border-border bg-card pl-10 text-sm outline-none focus:border-primary" data-testid="input-jobs-search" /></div><label className="text-xs font-semibold text-muted-foreground">Opportunity type<select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter opportunities by type" className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" data-testid="select-jobs-type"><option value="">All types</option><option value="Full-time">Full-time</option><option value="Fellowship">Fellowship</option><option value="Contract">Contract</option></select></label><label className="text-xs font-semibold text-muted-foreground">Location<input value={location} onChange={(e) => setLocation(e.target.value)} aria-label="Filter opportunities by location" placeholder="Any city or state" className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary" data-testid="input-jobs-location" /></label></div>{(search || type || location) && <div className="mb-5 flex items-center justify-between"><p className="text-xs text-muted-foreground" data-testid="text-jobs-result-count">{query.data ? `${jobs.length} opportunities found` : ''}</p><button type="button" onClick={clearFilters} className="text-xs font-bold text-primary hover:underline" data-testid="button-jobs-clear-filters">Clear filters</button></div>}{query.isLoading ? <SearchLoading label="opportunities" /> : query.isError ? <SearchFailure label="opportunities" onRetry={() => { void query.refetch(); }} /> : jobs.length === 0 ? <EmptyState icon={<BriefcaseBusinessIcon />} title="No opportunities match those filters" description="Try a different search, type, or location. New opportunities are added every week." action="Clear filters" onAction={clearFilters} /> : <div className="grid gap-4 md:grid-cols-2">{jobs.map((job) => <JobCard key={job.id} job={job} saved={saved.includes(job.id)} onSave={() => toggle(job.id)} />)}</div>}</div></PortalShell>;
}

function JobCard({ job, saved, onSave, compact = false }: { job: Job; saved?: boolean; onSave?: () => void; compact?: boolean }) {
  return <article className={`group relative rounded-3xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-[var(--shadow-md)] ${compact ? 'p-5' : ''}`} data-testid={`card-job-${job.id}`}><button type="button" onClick={onSave} aria-label={saved ? 'Unsave opportunity' : 'Save opportunity'} className={`absolute right-5 top-5 rounded-full p-2 ${saved ? 'bg-accent/20 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-primary'}`} data-testid={`button-save-job-${job.id}`}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} /></button><div className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary font-display text-lg font-bold text-primary">{job.logo || initials(job.company)}</div><p className="mt-5 font-mono-app text-[10px] uppercase tracking-[.13em] text-muted-foreground">{job.posted} · {job.type}</p><h2 className="mt-2 pr-8 font-display text-2xl font-bold leading-tight tracking-[-.035em] text-primary"><Link href={`/jobs/${job.id}`} className="hover:underline" data-testid={`link-job-detail-${job.id}`}>{job.title}</Link></h2><p className="mt-1 text-xs font-semibold">{job.company}</p><p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin size={12} /> {job.location}</p>{!compact && <><p className="mt-5 line-clamp-2 text-sm leading-6 text-muted-foreground">{job.description}</p><div className="mt-5 flex flex-wrap gap-2">{job.tags.map((tag) => <span key={tag} className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">{tag}</span>)}</div></>}</article>;
}

function BriefcaseBusinessIcon() { return <UsersRound />; }

export function JobDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const query = useGetJob(id, { query: { enabled: Boolean(id), queryKey: getGetJobQueryKey(id) } });
  const job = query.data ?? fallbackJobs.find((item) => item.id === id);
  if (query.isLoading) return <PortalShell><div className="mx-auto max-w-[900px] animate-pulse"><div className="h-5 w-24 rounded bg-muted" /><div className="mt-8 h-14 w-3/4 rounded bg-muted" /><div className="mt-4 h-5 w-1/3 rounded bg-muted" /></div></PortalShell>;
  if (!job) return <PortalShell><div className="mx-auto flex max-w-[700px] flex-col items-center py-20 text-center"><div className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/20 text-primary"><Search size={24} /></div><p className="mt-6 font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">404 / opportunity not found</p><h1 className="mt-3 font-display text-5xl font-bold tracking-[-.05em] text-primary">That door is gone.</h1><p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">This opportunity may have closed or moved. There are plenty more places to look.</p><Link href="/jobs" className="mt-7 rounded-full bg-primary px-5 py-3 text-xs font-bold text-primary-foreground" data-testid="link-not-found-jobs">Back to opportunities</Link></div></PortalShell>;
  return <PortalShell><div className="mx-auto max-w-[900px]">{message(query.isError)}<Link href="/jobs" className="mb-10 inline-flex items-center gap-2 text-xs font-bold text-primary hover:gap-3 transition-[gap]" data-testid="link-back-jobs"><ArrowLeft size={15} /> All opportunities</Link><div className="grid gap-8 lg:grid-cols-[1fr_280px]"><main><div className="grid h-16 w-16 place-items-center rounded-2xl bg-secondary font-display text-2xl font-bold text-primary">{job.logo || initials(job.company)}</div><p className="mt-8 font-mono-app text-[10px] uppercase tracking-[.16em] text-muted-foreground">{job.posted} · {job.type}</p><h1 className="mt-3 font-display text-5xl font-bold leading-[.98] tracking-[-.055em] text-primary sm:text-6xl" data-testid="text-job-detail-title">{job.title}</h1><p className="mt-4 text-base font-semibold">{job.company} <span className="mx-2 text-muted-foreground">·</span> <span className="font-normal text-muted-foreground">{job.location}</span></p><div className="prose prose-sm mt-10 max-w-none text-muted-foreground"><p>{job.description}</p><p>In this role, you will work alongside a thoughtful team and the communities closest to the question. The right person brings curiosity, follow-through, and a point of view they are willing to keep developing.</p><h3 className="font-display text-2xl text-primary">What you’ll bring</h3><ul><li>A clear point of view and the ability to make complex work legible.</li><li>Care for the people and context behind every brief.</li><li>A habit of sharing early, asking good questions, and finishing strong.</li></ul></div></main><aside className="h-fit rounded-3xl border border-border bg-card p-6 lg:sticky lg:top-28"><a href={job.applicationUrl || '#'} target="_blank" rel="noreferrer" className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3.5 text-xs font-bold text-primary-foreground hover:brightness-110" data-testid="link-apply-job">Apply for this role <ExternalLink size={14} /></a><div className="mt-6 border-t border-border pt-5"><p className="text-xs font-bold">A good fit if you care about</p><div className="mt-3 flex flex-wrap gap-2">{job.tags.map((tag) => <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold" key={tag}>{tag}</span>)}</div></div><p className="mt-7 text-[11px] leading-5 text-muted-foreground">Shared with {brandingConfig.shortName} Member Community by a community partner. Verify details with the organization before applying.</p></aside></div></div></PortalShell>;
}

function EmptyState({ icon, title, description, action, onAction }: { icon: React.ReactNode; title: string; description: string; action: string; onAction: () => void }) {
  return <div role="status" data-testid="empty-state" className="rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary">{icon}</div><h2 className="mt-5 font-display text-2xl font-bold text-primary">{title}</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{description}</p><button type="button" onClick={onAction} className="mt-6 rounded-full border border-primary px-4 py-2.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground" data-testid="button-empty-state-action">{action}</button></div>;
}
