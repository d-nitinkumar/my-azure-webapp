import { useEffect, useState } from 'react';
import { useListRegistrations, type ListRegistrationsStatus, type Registration } from '../api-client';
import { AlertCircle, Ban, Building2, CheckCircle2, ClipboardList, Clock3, Mail, RefreshCw, Search, XCircle } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Link } from 'wouter';

const statusOptions: { value: ListRegistrationsStatus; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

const statusAppearance: Record<string, { label: string; className: string; icon: typeof Clock3 }> = {
  PENDING: { label: 'Pending', className: 'bg-amber-100 text-amber-800', icon: Clock3 },
  APPROVED: { label: 'Approved', className: 'bg-emerald-100 text-emerald-800', icon: CheckCircle2 },
  REJECTED: { label: 'Rejected', className: 'bg-rose-100 text-rose-800', icon: XCircle },
  SUSPENDED: { label: 'Suspended', className: 'bg-slate-100 text-slate-700', icon: Ban },
};

function applicantName(registration: Registration) {
  return [registration.firstName, registration.lastName].filter(Boolean).join(' ') || 'Name not provided';
}

function StatusBadge({ status }: { status: string }) {
  const appearance = statusAppearance[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700',
    icon: Clock3,
  };
  const Icon = appearance.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${appearance.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {appearance.label}
    </span>
  );
}

function ApplicationCard({ registration }: { registration: Registration }) {
  return (
    <Link href={`/admin/registrations/${encodeURIComponent(registration.id)}`} className="block rounded-xl border border-[#d8e2eb] bg-white p-4 shadow-sm transition-colors hover:border-[#9db5ca] hover:bg-[#fbfcfe] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2756B4]">
      <article>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-semibold text-[#17344a]">{applicantName(registration)}</h2>
            <p className="mt-1 flex min-w-0 items-center gap-2 break-all text-sm text-[#60798d]">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
              {registration.email || 'No email provided'}
            </p>
          </div>
          <StatusBadge status={registration.approvalStatus} />
        </div>
        <div className="mt-4 flex items-start gap-2 border-t border-[#e8edf2] pt-3 text-sm text-[#60798d]">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{registration.organizationName || 'Organization not provided'}</span>
        </div>
        <p className="mt-3 truncate text-xs text-[#8194a3]" title={registration.id}>
          Request ID: {registration.id}
        </p>
        <span className="mt-3 inline-flex text-sm font-semibold text-[#2756B4]">Open application details →</span>
      </article>
    </Link>
  );
}

export default function ApplicationsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ListRegistrationsStatus>('ALL');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const params = {
    status: status === 'ALL' ? undefined : status,
    search: search || undefined,
  };
  const registrations = useListRegistrations(params, {
    query: { staleTime: 15_000 },
  });
  const rows = registrations.data ?? [];

  return (
    <div className="min-w-0 space-y-5 text-[#17344a]">
      <header className="flex flex-col gap-3 border-b border-[#d8e2eb] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">Staff workspace · Membership review</p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-[-0.04em]">Applications</h1>
          <p className="mt-1 text-sm text-[#60798d]">Review membership requests submitted by prospective community members.</p>
        </div>
        <p className="text-sm font-medium text-[#60798d]" aria-live="polite">
          {registrations.isLoading ? 'Loading requests…' : `${rows.length} ${rows.length === 1 ? 'request' : 'requests'}`}
        </p>
      </header>

      <section className="flex flex-col gap-3 rounded-xl border border-[#d8e2eb] bg-white p-3 shadow-sm sm:flex-row sm:items-center" aria-label="Search and filter applications">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7895ad]" aria-hidden="true" />
          <label htmlFor="applications-search" className="sr-only">Search applications</label>
          <input
            id="applications-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email, or organization"
            className="h-11 w-full rounded-lg border border-[#cbd9e7] bg-[#f7f9fc] pl-10 pr-3 text-sm outline-none placeholder:text-[#7895ad] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15"
          />
        </div>
        <label className="sr-only" htmlFor="applications-status">Filter by status</label>
        <select
          id="applications-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as ListRegistrationsStatus)}
          className="h-11 w-full rounded-lg border border-[#cbd9e7] bg-[#f7f9fc] px-3 text-sm text-[#17344a] outline-none focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15 sm:w-44"
        >
          {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0 border-[#cbd9e7] bg-white text-[#2756B4]"
          onClick={() => void registrations.refetch()}
          disabled={registrations.isFetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${registrations.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </section>

      {registrations.isLoading ? (
        <div className="space-y-3" aria-label="Loading applications">
          {[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-[#e4edf5]" />)}
        </div>
      ) : registrations.isError ? (
        <section className="flex flex-col items-start gap-4 rounded-xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center" role="alert">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="flex-1">
            <h2 className="font-semibold text-rose-900">Applications could not be loaded.</h2>
            <p className="mt-1 text-sm text-rose-800">The request failed. Try again, or contact an administrator if it continues.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void registrations.refetch()} disabled={registrations.isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${registrations.isFetching ? 'animate-spin' : ''}`} />
            Try again
          </Button>
        </section>
      ) : rows.length === 0 ? (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd9e7] bg-white px-6 py-12 text-center">
          <ClipboardList className="h-9 w-9 text-[#7895ad]" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-medium">
            {search || status !== 'ALL' ? 'No matching applications.' : 'No applications yet.'}
          </h2>
          <p className="mt-1 max-w-md text-sm leading-6 text-[#60798d]">
            {search || status !== 'ALL'
              ? 'Try changing the search terms or status filter.'
              : 'New membership requests will appear here when submitted.'}
          </p>
        </section>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {rows.map((registration) => <ApplicationCard key={registration.id} registration={registration} />)}
          </div>
          <div className="hidden overflow-hidden rounded-xl border border-[#d8e2eb] bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead className="bg-[#f4f7fb] text-[11px] font-bold uppercase tracking-[0.12em] text-[#60798d]">
                  <tr>
                    <th scope="col" className="px-5 py-3">Applicant</th>
                    <th scope="col" className="px-5 py-3">Email</th>
                    <th scope="col" className="px-5 py-3">Organization</th>
                    <th scope="col" className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8edf2]">
                  {rows.map((registration) => (
                    <tr key={registration.id} className="align-middle hover:bg-[#f8fafc]">
                      <td className="px-5 py-4">
                        <Link href={`/admin/registrations/${encodeURIComponent(registration.id)}`} className="block font-semibold text-[#2756B4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2756B4]">
                          {applicantName(registration)}
                        </Link>
                        <span className="mt-1 block max-w-52 truncate text-xs text-[#8194a3]" title={registration.id}>{registration.id}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-[#60798d]">{registration.email || '—'}</td>
                      <td className="px-5 py-4 text-sm text-[#60798d]">{registration.organizationName || '—'}</td>
                      <td className="px-5 py-4"><StatusBadge status={registration.approvalStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
