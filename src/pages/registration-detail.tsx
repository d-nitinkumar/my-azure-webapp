import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getGetRegistrationQueryKey,
  getListRegistrationsQueryKey,
  useApproveRegistration,
  useGetRegistration,
  useRejectRegistration,
  type LocalRecordCandidate,
  type Registration,
} from '../api-client';
import { searchRegistrationLocalRecords } from '../api-client/local-records';
import { useAuth } from '../authentication/auth-context';
import { Button } from '../components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  Mail,
  RefreshCw,
  UserRound,
  XCircle,
} from 'lucide-react';

type ApprovalErrorBody = {
  error?: string;
  code?: string;
  externalAccountMatch?: {
    status?: string;
    email?: string;
    externalObjectId?: string | null;
  };
};

function errorBody(error: unknown): ApprovalErrorBody | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as { data?: unknown }).data;
  return data && typeof data === 'object' ? data as ApprovalErrorBody : null;
}

function displayError(error: unknown, fallback: string) {
  return errorBody(error)?.error
    || (error instanceof Error ? error.message : fallback);
}

function personName(registration: Registration) {
  return [registration.firstName, registration.lastName].filter(Boolean).join(' ') || 'Name not provided';
}

function formatDate(value: string | Date) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function Field({
  id,
  label,
  value,
  onChange,
  readOnly,
  type = 'text',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  type?: string;
}) {
  return (
    <label htmlFor={id} className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-[#60798d]">{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        readOnly={readOnly}
        className="h-11 w-full rounded-lg border border-[#cbd9e7] bg-white px-3 text-sm text-[#17344a] outline-none focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15 read-only:bg-[#f7f9fc]"
      />
    </label>
  );
}

function StatusPill({ status }: { status: string }) {
  const visual = {
    PENDING: { icon: Clock3, className: 'bg-amber-100 text-amber-800' },
    APPROVED: { icon: CheckCircle2, className: 'bg-emerald-100 text-emerald-800' },
    REJECTED: { icon: XCircle, className: 'bg-rose-100 text-rose-800' },
    SUSPENDED: { icon: AlertCircle, className: 'bg-slate-100 text-slate-700' },
  }[status] ?? { icon: Clock3, className: 'bg-slate-100 text-slate-700' };
  const Icon = visual.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${visual.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export default function RegistrationDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.applicationRole === 'SUPER_ADMIN' || user?.applicationRole === 'ADMIN';
  const detailQuery = useGetRegistration(id, undefined, {
    query: { enabled: Boolean(id), staleTime: 0 },
  });
  const approveMutation = useApproveRegistration();
  const rejectMutation = useRejectRegistration();
  const registration = detailQuery.data?.registration;
  const initialCandidates = detailQuery.data?.localRecordCandidates ?? [];
  const history = detailQuery.data?.history ?? [];
  const isPending = registration?.approvalStatus === 'PENDING';
  const isMemberApplication = registration?.id.startsWith('application:') ?? id.startsWith('application:');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [selectedLocalRecordId, setSelectedLocalRecordId] = useState<string | null>(null);
  const [selectedLocalRecordSnapshot, setSelectedLocalRecordSnapshot] = useState<LocalRecordCandidate | Registration['localRecordMapping']>(null);
  const [localRecordSearch, setLocalRecordSearch] = useState('');
  const [debouncedLocalRecordSearch, setDebouncedLocalRecordSearch] = useState('');
  const [approvalError, setApprovalError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmedExternalObjectId, setConfirmedExternalObjectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const initializedRegistrationId = useRef<string | null>(null);

  useEffect(() => {
    setLocalRecordSearch('');
    setDebouncedLocalRecordSearch('');
    setSelectedLocalRecordId(null);
    setSelectedLocalRecordSnapshot(null);
    setConfirmedExternalObjectId(null);
    setApprovalError('');
    setNotice('');
    initializedRegistrationId.current = null;
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedLocalRecordSearch(localRecordSearch.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [localRecordSearch]);

  const localRecordLookupQuery = useQuery({
    queryKey: ['registration-local-records', id, debouncedLocalRecordSearch],
    queryFn: () => searchRegistrationLocalRecords(id, debouncedLocalRecordSearch),
    enabled: Boolean(
      id
      && canManage
      && isPending
      && isMemberApplication
      && debouncedLocalRecordSearch.length >= 2,
    ),
    retry: false,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!registration || initializedRegistrationId.current === registration.id) return;
    initializedRegistrationId.current = registration.id;
    setFirstName(registration.firstName ?? '');
    setLastName(registration.lastName ?? '');
    setMobileNumber(registration.mobileNumber ?? '');
    setOrganizationName(registration.organizationName ?? '');
    const suggested = registration.localRecordMapping?.id
      ?? initialCandidates.find((candidate) =>
        candidate.available
        && candidate.email.trim().toLowerCase() === (registration.email ?? '').trim().toLowerCase(),
      )?.id
      ?? null;
    setSelectedLocalRecordId(suggested);
    setSelectedLocalRecordSnapshot(
      registration.localRecordMapping
      ?? initialCandidates.find((candidate) => candidate.id === suggested)
      ?? null,
    );
  }, [registration, initialCandidates]);

  const suggestedLocalRecord = initialCandidates.find((candidate) =>
    candidate.available
    && candidate.email.trim().toLowerCase() === (registration?.email ?? '').trim().toLowerCase(),
  ) ?? null;
  const displayedLocalRecordCandidates = debouncedLocalRecordSearch.length >= 2
    ? localRecordLookupQuery.data?.localRecordCandidates ?? []
    : initialCandidates;
  const selectedLocalRecord = useMemo(
    () => (selectedLocalRecordSnapshot?.id === selectedLocalRecordId ? selectedLocalRecordSnapshot : null)
      ?? displayedLocalRecordCandidates.find((candidate) => candidate.id === selectedLocalRecordId)
      ?? (registration?.localRecordMapping?.id === selectedLocalRecordId ? registration.localRecordMapping : null)
      ?? null,
    [displayedLocalRecordCandidates, selectedLocalRecordId, selectedLocalRecordSnapshot, registration?.localRecordMapping],
  );
  const hasValidProfile = firstName.trim().length > 0
    && lastName.trim().length > 0
    && mobileNumber.trim().length >= 7
    && organizationName.trim().length >= 2;
  const canApprove = Boolean(
    canManage
    && isPending
    && hasValidProfile
    && (!isMemberApplication || selectedLocalRecordId),
  );

  const refreshRegistration = async () => {
    setApprovalError('');
    await detailQuery.refetch();
  };

  const invalidateRegistrationData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetRegistrationQueryKey(id) }),
      queryClient.invalidateQueries({ queryKey: getListRegistrationsQueryKey() }),
    ]);
  };

  const submitApproval = async () => {
    if (!registration || !canApprove) return;
    setApprovalError('');
    setNotice('');
    try {
      await approveMutation.mutateAsync({
        id,
        data: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          mobileNumber: mobileNumber.trim(),
          organizationName: organizationName.trim(),
          ...(isMemberApplication && selectedLocalRecordId ? { localRecordId: selectedLocalRecordId } : {}),
          ...(confirmedExternalObjectId ? { existingExternalObjectId: confirmedExternalObjectId } : {}),
        },
      });
      setConfirmedExternalObjectId(null);
      setApproveDialogOpen(false);
      setNotice('Application approved. The member account provisioning completed successfully.');
      await invalidateRegistrationData();
    } catch (error) {
      const body = errorBody(error);
      const externalMatch = body?.externalAccountMatch;
      if (body?.code === 'EXTERNAL_ACCOUNT_CONFIRMATION_REQUIRED' && externalMatch?.externalObjectId) {
        setConfirmedExternalObjectId(externalMatch.externalObjectId);
        setApproveDialogOpen(false);
        setNotice(`An existing External ID account matches ${externalMatch.email ?? registration.email ?? 'this email'}. Review the notice, then choose “Confirm account & approve” to link it.`);
      } else {
        setApproveDialogOpen(false);
        setApprovalError(displayError(error, 'The application could not be approved. Try again.'));
      }
    }
  };

  const submitRejection = async () => {
    if (!registration || !canManage || !isPending || !rejectReason.trim()) return;
    setApprovalError('');
    setNotice('');
    try {
      await rejectMutation.mutateAsync({
        id,
        data: { reason: rejectReason.trim() },
      });
      setRejectDialogOpen(false);
      setRejectReason('');
      setNotice('Application rejected.');
      await invalidateRegistrationData();
    } catch (error) {
      setRejectDialogOpen(false);
      setApprovalError(displayError(error, 'The application could not be rejected. Try again.'));
    }
  };

  if (detailQuery.isLoading) {
    return <div className="space-y-4" aria-label="Loading registration details"><div className="h-8 w-56 animate-pulse rounded bg-[#e4edf5]" /><div className="h-48 animate-pulse rounded-xl bg-[#e4edf5]" /><div className="h-48 animate-pulse rounded-xl bg-[#e4edf5]" /></div>;
  }

  if (detailQuery.isError || !registration) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-rose-200 bg-rose-50 p-6" role="alert">
        <h1 className="font-display text-2xl font-medium text-rose-900">Registration details could not be loaded.</h1>
        <p className="mt-2 text-sm leading-6 text-rose-800">The request may have been removed, or you may not have access to it.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={() => void detailQuery.refetch()} disabled={detailQuery.isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${detailQuery.isFetching ? 'animate-spin' : ''}`} /> Try again
          </Button>
          <Button asChild variant="ghost"><Link href="/admin/registrations">Back to applications</Link></Button>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-[1120px] space-y-5 pb-8 text-[#17344a]">
      <header className="flex flex-col gap-4 border-b border-[#d8e2eb] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/admin/registrations" className="inline-flex items-center gap-2 text-sm font-semibold text-[#52708a] hover:text-[#2756B4]">
            <ArrowLeft className="h-4 w-4" /> Back to applications
          </Link>
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">Staff workspace · Membership review</p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-[-0.04em]">Registration details</h1>
          <p className="mt-1 break-all text-sm text-[#60798d]">Registration ID: {registration.id}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="shrink-0 border-[#cbd9e7] bg-white text-[#2756B4]"
          onClick={() => void refreshRegistration()}
          disabled={detailQuery.isFetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${detailQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh details
        </Button>
      </header>

      {approvalError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{approvalError}</p>
        </div>
      )}
      {notice && (
        <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${confirmedExternalObjectId ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`} role="status">
          {confirmedExternalObjectId ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <p>{notice}</p>
        </div>
      )}

      <section className="rounded-xl border border-[#d8e2eb] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-medium">Registration details</h2>
            <p className="mt-1 text-sm text-[#60798d]">Submitted membership request</p>
          </div>
          <StatusPill status={registration.approvalStatus} />
        </div>
        <dl className="mt-5 grid gap-4 border-t border-[#e8edf2] pt-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-[#8194a3]">Registered email</dt>
            <dd className="mt-1 flex items-center gap-2 break-all text-sm font-semibold text-[#17344a]"><Mail className="h-4 w-4 shrink-0 text-[#7895ad]" />{registration.email || 'Not provided'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#8194a3]">Request type</dt>
            <dd className="mt-1 text-sm text-[#17344a]">{registration.userType === 'EXTERNAL' ? 'External member' : 'Internal user'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#8194a3]">Registration complete</dt>
            <dd className="mt-1 text-sm text-[#17344a]">{registration.registrationComplete ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#8194a3]">Account active</dt>
            <dd className="mt-1 text-sm text-[#17344a]">{registration.isActive ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
        {registration.memberMatch && (
          <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-4">
            <h3 className="font-semibold text-sky-950">Existing member record</h3>
            <p className="mt-1 text-xs text-sky-900">A member already exists with this email address.</p>
            <p className="mt-2 text-sm font-medium text-sky-950">{registration.memberMatch.firstName} {registration.memberMatch.lastName} · {registration.memberMatch.organizationName}</p>
            {registration.memberMatch.hasExternalId && <p className="mt-1 text-xs font-semibold text-sky-900">This member already has a linked External ID account.</p>}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[#d8e2eb] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eaf2fb] text-[#2756B4]"><UserRound className="h-4 w-4" /></span>
          <div>
            <h2 className="font-display text-xl font-medium">Review member information</h2>
            <p className="mt-1 text-sm leading-5 text-[#60798d]">Confirm or correct these details before approval. The email identity cannot be changed.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="registration-first-name" label="First name" value={firstName} onChange={setFirstName} readOnly={!canManage || !isPending} />
          <Field id="registration-last-name" label="Last name" value={lastName} onChange={setLastName} readOnly={!canManage || !isPending} />
          <Field id="registration-mobile" label="Mobile number" value={mobileNumber} onChange={setMobileNumber} readOnly={!canManage || !isPending} />
          <Field id="registration-organization" label="School or organization" value={organizationName} onChange={setOrganizationName} readOnly={!canManage || !isPending} />
        </div>
      </section>

      {isMemberApplication && (isPending || registration.localRecordMapping) && (
        <section className="rounded-xl border border-[#d8e2eb] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-medium">Match a local record</h2>
              <p className="mt-1 text-sm text-[#60798d]">Registration email: {registration.email || 'Not provided'}</p>
            </div>
            {suggestedLocalRecord?.id === selectedLocalRecordId ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">Email match suggested</span>
            ) : selectedLocalRecord ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800"><Check className="h-3.5 w-3.5" /> Record selected</span>
            ) : null}
          </div>
          {selectedLocalRecord ? (
            <div className="mt-4 flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Selected local user/business</p>
                <p className="mt-1 font-semibold text-emerald-950">{selectedLocalRecord.firstName} {selectedLocalRecord.lastName}</p>
                <p className="mt-0.5 break-all text-sm text-emerald-900">{selectedLocalRecord.email}</p>
                <p className="mt-0.5 text-sm text-emerald-900">{selectedLocalRecord.organizationName}</p>
              </div>
              {canManage && isPending && (
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 border-emerald-300 bg-white text-emerald-900"
                  onClick={() => {
                    setSelectedLocalRecordId(null);
                    setSelectedLocalRecordSnapshot(null);
                  }}
                >
                  Remove selection
                </Button>
              )}
            </div>
          ) : initialCandidates.length > 0 && initialCandidates.every((candidate) => !candidate.available) ? (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              Email matches were found, but they are already mapped to another request. Search for a different available local record.
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
              No exact local record email match was found. Search for a local record by email before approving.
            </div>
          )}

          {canManage && isPending && (
            <>
              <label className="mt-4 grid gap-1.5 text-xs font-semibold text-[#60798d]" htmlFor="local-record-search">
                Look up a local record by email
                <input
                  id="local-record-search"
                  type="search"
                  value={localRecordSearch}
                  onChange={(event) => setLocalRecordSearch(event.target.value)}
                  maxLength={320}
                  placeholder="Look up a local record by email"
                  autoComplete="off"
                  className="h-11 w-full rounded-lg border border-[#cbd9e7] bg-[#f7f9fc] px-3 text-sm font-normal outline-none placeholder:text-[#7895ad] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15"
                />
              </label>
              {debouncedLocalRecordSearch.length > 0 && debouncedLocalRecordSearch.length < 2 && (
                <p className="mt-2 text-xs text-[#60798d]">Enter at least two characters to search.</p>
              )}
              {localRecordLookupQuery.isFetching && (
                <p className="mt-3 inline-flex items-center gap-2 text-xs text-[#60798d]" role="status">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Searching local records…
                </p>
              )}
              {localRecordLookupQuery.isError && (
                <p className="mt-3 text-sm text-rose-800" role="alert">
                  {displayError(localRecordLookupQuery.error, 'Local records could not be searched. Try again.')}
                </p>
              )}
              {displayedLocalRecordCandidates.length > 0 && (
                <div className="mt-3 divide-y divide-[#e8edf2] overflow-hidden rounded-lg border border-[#d8e2eb]" aria-label="Local record search results">
                  {displayedLocalRecordCandidates.map((candidate) => (
                    <div key={candidate.id} className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{candidate.firstName} {candidate.lastName}</p>
                        <p className="mt-0.5 break-all text-sm text-[#60798d]">{candidate.email}</p>
                        <p className="mt-0.5 text-sm text-[#60798d]">{candidate.organizationName}</p>
                        {!candidate.available && <p className="mt-1 text-xs font-semibold text-rose-800">{candidate.unavailableReason || 'This record is unavailable.'}</p>}
                        {candidate.email.trim().toLowerCase() === (registration.email ?? '').trim().toLowerCase() && candidate.available && (
                          <span className="mt-1 inline-block text-[10px] font-bold uppercase tracking-wide text-emerald-800">Email match suggested</span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant={selectedLocalRecordId === candidate.id ? 'default' : 'outline'}
                        className="shrink-0"
                        disabled={!candidate.available}
                        aria-pressed={selectedLocalRecordId === candidate.id}
                        onClick={() => {
                          setSelectedLocalRecordId(candidate.id);
                          setSelectedLocalRecordSnapshot(candidate);
                        }}
                      >
                        {selectedLocalRecordId === candidate.id ? 'Selected' : 'Select record'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {debouncedLocalRecordSearch.length >= 2
                && !localRecordLookupQuery.isFetching
                && !localRecordLookupQuery.isError
                && displayedLocalRecordCandidates.length === 0 && (
                  <p className="mt-3 text-sm text-[#60798d]">No local records matched that email.</p>
              )}
            </>
          )}
        </section>
      )}

      <section className="rounded-xl border border-[#d8e2eb] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-medium">Required actions</h2>
            {isPending ? (
              <p className="mt-1 text-sm text-[#60798d]">
                {canManage
                  ? 'Choose a decision after reviewing the submitted information.'
                  : 'You can review this application, but only an administrator can approve or reject it.'}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#60798d]">This application is {registration.approvalStatus.toLowerCase()} and no longer has pending actions.</p>
            )}
          </div>
          {canManage && isPending && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="bg-[#2756B4] text-white hover:bg-[#204a9d]"
                disabled={!canApprove || approveMutation.isPending || rejectMutation.isPending}
                onClick={() => setApproveDialogOpen(true)}
              >
                {approveMutation.isPending && <RefreshCw className="mr-2 h-4 w-4 animate-spin" />}
                {confirmedExternalObjectId ? 'Confirm account & approve' : 'Approve'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-rose-200 text-rose-800 hover:bg-rose-50"
                disabled={approveMutation.isPending || rejectMutation.isPending}
                onClick={() => setRejectDialogOpen(true)}
              >
                Reject
              </Button>
            </div>
          )}
        </div>
        {canManage && isPending && !canApprove && (
          <p className="mt-3 text-xs text-amber-800">
            {isMemberApplication && !selectedLocalRecordId
              ? 'Select an available local record to enable approval.'
              : 'Complete the required member information fields to enable approval.'}
          </p>
        )}
        {isPending && (
          <p className="mt-3 text-xs leading-5 text-[#8194a3]">
            An External ID account check runs only when you start approval; this page does not perform that lookup.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-[#d8e2eb] bg-white p-5 shadow-sm">
        <h2 className="font-display text-xl font-medium">Audit history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-[#60798d]">No review actions have been recorded.</p>
        ) : (
          <ol className="mt-4 divide-y divide-[#e8edf2]">
            {history.map((item) => (
              <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-semibold">{item.action.replaceAll('_', ' ')}</p>
                  <time className="text-xs text-[#8194a3]">{formatDate(item.occurredAt)}</time>
                </div>
                <p className="mt-1 text-xs text-[#60798d]">
                  {item.previousStatus ?? '—'} {item.newStatus ? `→ ${item.newStatus}` : ''}
                  {item.actorUserId ? ` · Staff ID ${item.actorUserId}` : ''}
                </p>
                {item.reason && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#60798d]">{item.reason}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>

      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmedExternalObjectId ? 'Confirm the existing account?' : 'Approve this application?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmedExternalObjectId
                ? `Approval will link the existing External ID account for ${registration.email ?? 'this applicant'} and sync the reviewed member profile.`
                : `Approve ${personName(registration)} using the reviewed profile and selected local record?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={approveMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canApprove || approveMutation.isPending}
              className="bg-[#2756B4] text-white hover:bg-[#204a9d]"
              onClick={(event) => {
                event.preventDefault();
                void submitApproval();
              }}
            >
              {approveMutation.isPending ? 'Approving…' : 'Confirm approval'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject this application?</AlertDialogTitle>
            <AlertDialogDescription>
              Add a reason for the audit history. This decision changes the registration status to rejected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="block text-sm font-semibold text-[#17344a]" htmlFor="registration-rejection-reason">
            Rejection reason
            <textarea
              id="registration-rejection-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              maxLength={1000}
              rows={4}
              className="mt-2 w-full resize-y rounded-lg border border-[#cbd9e7] bg-white p-3 text-sm font-normal outline-none focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15"
              placeholder="Explain why this membership request is being rejected"
            />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rejectMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!rejectReason.trim() || rejectMutation.isPending}
              className="bg-rose-700 text-white hover:bg-rose-800"
              onClick={(event) => {
                event.preventDefault();
                void submitRejection();
              }}
            >
              {rejectMutation.isPending ? 'Rejecting…' : 'Confirm rejection'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
