import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetAdminOpportunitySummaryQueryKey,
  getAdminOpportunityApplicantsQueryKey,
  getListAdminOpportunitiesQueryKey,
  getListJobsQueryKey,
  useListAdminOpportunityApplicants,
  useUpdateAdminOpportunityApplicantStatus,
  useCreateAdminOpportunity,
  useDeleteAdminOpportunity,
  useGetAdminOpportunitySummary,
  useListAdminOpportunities,
  useUpdateAdminOpportunity,
  type Job,
  type ListAdminOpportunitiesParams,
  type OpportunityInput,
  type OpportunityApplicantStatus,
} from "../api-client";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  Eye,
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { useToast } from "../hooks/use-toast";
import { useDebounce } from "../hooks/use-debounce";
import { getApiErrorMessage } from "../api-client/error-message";

const statuses = ["DRAFT", "PUBLISHED", "CLOSED"] as const;
const pageSizes = [10, 15, 20] as const;
const inputClass = "mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "block text-xs font-semibold text-foreground/85";

type ManagementFilters = {
  search: string;
  status: string;
  sort: NonNullable<ListAdminOpportunitiesParams["sort"]>;
  page: number;
  pageSize: number;
};

function readFilters(): ManagementFilters {
  const query = new URLSearchParams(window.location.search);
  const page = Number(query.get("page"));
  const pageSize = Number(query.get("pageSize"));
  const status = query.get("status") ?? "";
  const sort = query.get("sort");
  return {
    search: query.get("search") ?? "",
    status: statuses.includes(status as typeof statuses[number]) ? status : "",
    sort: sort === "deadline" || sort === "title" ? sort : "latest",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    pageSize: pageSizes.includes(pageSize as typeof pageSizes[number]) ? pageSize : 10,
  };
}

function emptyOpportunity(): OpportunityInput {
  return {
    title: "",
    company: "",
    companyLogoUrl: null,
    category: null,
    location: "",
    type: "Full-time",
    workMode: "ON_SITE",
    summary: null,
    description: "",
    responsibilities: [],
    requiredSkills: [],
    education: null,
    minExperienceYears: null,
    maxExperienceYears: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: "USD",
    benefits: [],
    vacancies: null,
    applicationStartDate: null,
    applicationDeadline: null,
    applicationUrl: null,
    contactEmail: null,
    applicationInstructions: null,
    status: "DRAFT",
    featured: false,
    tags: [],
  };
}

function opportunityFromJob(job: Job): OpportunityInput {
  return {
    title: job.title,
    company: job.company,
    companyLogoUrl: job.companyLogoUrl,
    category: job.category,
    location: job.location,
    type: job.type,
    workMode: job.workMode ?? "ON_SITE",
    summary: job.summary,
    description: job.description,
    responsibilities: job.responsibilities ?? [],
    requiredSkills: job.requiredSkills ?? [],
    education: job.education,
    minExperienceYears: job.minExperienceYears,
    maxExperienceYears: job.maxExperienceYears,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency ?? "USD",
    benefits: job.benefits ?? [],
    vacancies: job.vacancies,
    applicationStartDate: job.applicationStartDate?.slice(0, 10) ?? null,
    applicationDeadline: job.applicationDeadline?.slice(0, 10) ?? null,
    applicationUrl: job.applicationUrl,
    contactEmail: job.contactEmail,
    applicationInstructions: job.applicationInstructions,
    status: job.status,
    featured: job.featured,
    tags: job.tags ?? [],
  };
}

function normalizedInput(input: OpportunityInput): OpportunityInput {
  const cleanList = (items?: string[]) => (items ?? []).map((item) => item.trim()).filter(Boolean);
  return {
    ...input,
    companyLogoUrl: input.companyLogoUrl?.trim() || null,
    category: input.category?.trim() || null,
    summary: input.summary?.trim() || null,
    education: input.education?.trim() || null,
    applicationStartDate: input.applicationStartDate || null,
    applicationDeadline: input.applicationDeadline || null,
    applicationUrl: input.applicationUrl?.trim() || null,
    contactEmail: input.contactEmail?.trim() || null,
    applicationInstructions: input.applicationInstructions?.trim() || null,
    responsibilities: cleanList(input.responsibilities),
    requiredSkills: cleanList(input.requiredSkills),
    benefits: cleanList(input.benefits),
    tags: cleanList(input.tags),
  };
}

function StatusBadge({ status }: { status: Job["status"] }) {
  const colors = status === "PUBLISHED"
    ? "bg-emerald-50 text-emerald-800"
    : status === "CLOSED"
      ? "bg-stone-100 text-stone-700"
      : "bg-amber-50 text-amber-800";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.1em] ${colors}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${status === "PUBLISHED" ? "bg-emerald-600" : status === "CLOSED" ? "bg-stone-500" : "bg-amber-500"}`} />
    {status.toLowerCase()}
  </span>;
}

function publishBlocker(listing: {
  applicationUrl?: string | null;
  applicationStartDate?: string | null;
  applicationDeadline?: string | null;
}): string | null {
  const applicationUrl = listing.applicationUrl?.trim();
  if (applicationUrl) {
    try {
      const parsedUrl = new URL(applicationUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return "Enter a valid external application URL beginning with http:// or https://.";
      }
    } catch {
      return "Enter a valid external application URL beginning with http:// or https://.";
    }
  }
  const deadline = listing.applicationDeadline?.slice(0, 10);
  const opening = listing.applicationStartDate?.slice(0, 10);
  if (opening && deadline && opening > deadline) {
    return "The application opening date must be on or before the deadline.";
  }
  const today = new Date().toISOString().slice(0, 10);
  if (deadline && deadline < today) {
    return "The application deadline has passed. Update it before publishing.";
  }
  return null;
}

type OpportunityFormIssue = { step: number; message: string };

function validateOpportunityForm(value: OpportunityInput, shouldPublish: boolean): OpportunityFormIssue | null {
  const title = value.title.trim();
  const company = value.company.trim();
  const location = value.location.trim();
  const type = value.type.trim();
  const description = value.description.trim();
  const roleIssue = (message: string) => ({ step: 0, message });
  const requirementIssue = (message: string) => ({ step: 1, message });
  const applicationIssue = (message: string) => ({ step: 2, message });

  if (title.length < 2 || title.length > 240) return roleIssue("Enter an opportunity title between 2 and 240 characters.");
  if (company.length < 2 || company.length > 200) return roleIssue("Enter an organization name between 2 and 200 characters.");
  if (location.length < 2 || location.length > 240) return roleIssue("Enter a location between 2 and 240 characters.");
  if (type.length < 2 || type.length > 100) return roleIssue("Enter an opportunity type between 2 and 100 characters.");
  if (description.length < 20 || description.length > 20_000) return roleIssue("Write a description between 20 and 20,000 characters.");
  if ((value.category?.trim().length ?? 0) > 120) return roleIssue("Keep the category to 120 characters or fewer.");
  if ((value.summary?.trim().length ?? 0) > 1_000) return roleIssue("Keep the short summary to 1,000 characters or fewer.");
  if ((value.companyLogoUrl?.trim().length ?? 0) > 0) {
    try {
      const url = new URL(value.companyLogoUrl!.trim());
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      return roleIssue("Enter a valid organization logo URL beginning with http:// or https://.");
    }
  }

  const experienceValues = [value.minExperienceYears, value.maxExperienceYears];
  if (experienceValues.some((number) => number != null && (!Number.isFinite(number) || number < 0 || number > 80))) {
    return requirementIssue("Experience values must be between 0 and 80 years.");
  }
  if (value.minExperienceYears != null && value.maxExperienceYears != null && value.minExperienceYears > value.maxExperienceYears) {
    return requirementIssue("Maximum experience must be greater than or equal to minimum experience.");
  }
  const salaryValues = [value.salaryMin, value.salaryMax];
  if (salaryValues.some((number) => number != null && (!Number.isFinite(number) || number < 0))) {
    return requirementIssue("Salary values must be zero or greater.");
  }
  if (value.salaryMin != null && value.salaryMax != null && value.salaryMin > value.salaryMax) {
    return requirementIssue("Maximum salary must be greater than or equal to minimum salary.");
  }
  if (value.salaryCurrency && !/^[A-Z]{3}$/.test(value.salaryCurrency)) {
    return requirementIssue("Enter a three-letter uppercase currency code, such as USD.");
  }
  if ((value.salaryMin != null || value.salaryMax != null) && !value.salaryCurrency) {
    return requirementIssue("Choose a currency when providing a salary range.");
  }
  if (value.vacancies != null && (!Number.isInteger(value.vacancies) || value.vacancies < 1 || value.vacancies > 100_000)) {
    return requirementIssue("Openings must be a whole number between 1 and 100,000.");
  }
  const listLimits: Array<[string, string[] | undefined, number, number]> = [
    ["Responsibilities", value.responsibilities, 30, 1_000],
    ["Required skills", value.requiredSkills, 40, 120],
    ["Benefits", value.benefits, 30, 500],
    ["Tags", value.tags, 40, 120],
  ];
  for (const [label, items, maxItems, maxLength] of listLimits) {
    if ((items?.length ?? 0) > maxItems) return requirementIssue(`${label} can contain at most ${maxItems} entries.`);
    if (items?.some((item) => item.length > maxLength)) return requirementIssue(`Each ${label.toLowerCase()} entry must be ${maxLength} characters or fewer.`);
  }
  if (value.education?.trim().length && value.education.trim().length > 500) return requirementIssue("Keep education to 500 characters or fewer.");

  if (value.applicationStartDate && !/^\d{4}-\d{2}-\d{2}$/.test(value.applicationStartDate)) {
    return applicationIssue("Enter a valid application opening date.");
  }
  if (value.applicationDeadline && !/^\d{4}-\d{2}-\d{2}$/.test(value.applicationDeadline)) {
    return applicationIssue("Enter a valid application deadline.");
  }
  if (value.applicationStartDate && value.applicationDeadline && value.applicationStartDate > value.applicationDeadline) {
    return applicationIssue("The application deadline must be on or after the opening date.");
  }
  if (value.applicationUrl?.trim()) {
    if (value.applicationUrl.trim().length > 2_048) return applicationIssue("Keep the external application URL to 2,048 characters or fewer.");
    try {
      const url = new URL(value.applicationUrl.trim());
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      return applicationIssue("Enter a valid external application URL beginning with http:// or https://.");
    }
  }
  if (value.contactEmail?.trim()) {
    const email = value.contactEmail.trim();
    if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return applicationIssue("Enter a valid contact email address.");
    }
  }
  if ((value.applicationInstructions?.trim().length ?? 0) > 2_000) {
    return applicationIssue("Keep application instructions to 2,000 characters or fewer.");
  }
  if (shouldPublish) {
    const blocker = publishBlocker(value);
    if (blocker) return applicationIssue(blocker);
  }
  return null;
}

function SummaryCard({ label, value, color }: { label: string; value?: number; color: string }) {
  return <div className="min-w-0 rounded-xl border border-border bg-card px-3 py-3 sm:px-4">
    <div className="flex items-center justify-between gap-2">
      <p className="truncate text-[9px] font-bold uppercase tracking-[.1em] text-muted-foreground sm:text-[10px]">{label}</p>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${color}`}><BriefcaseBusiness size={14} /></span>
    </div>
    <p className="mt-1 font-display text-2xl font-bold text-foreground">{value ?? "—"}</p>
  </div>;
}

function FormField({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`${labelClass} ${className}`}>{label}{children}</label>;
}

type OpportunitySaveAction = "draft" | "publish" | "save";

function OpportunityEditor({
  value,
  editing,
  errorMessage,
  onChange,
  onClose,
  onSave,
  saving,
  savingAction,
}: {
  value: OpportunityInput;
  editing: boolean;
  errorMessage: string | null;
  onChange: (value: OpportunityInput) => void;
  onClose: () => void;
  onSave: (action: OpportunitySaveAction) => void;
  saving: boolean;
  savingAction: OpportunitySaveAction | null;
}) {
  const [step, setStep] = useState(0);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const set = <K extends keyof OpportunityInput>(key: K, next: OpportunityInput[K]) => {
    setValidationMessage(null);
    onChange({ ...value, [key]: next });
  };
  const list = (items?: string[]) => (items ?? []).join("\n");
  const setList = (key: "responsibilities" | "requiredSkills" | "benefits" | "tags", text: string) =>
    set(key, text.split("\n").map((item) => item.trim()).filter(Boolean));
  const publishIssue = editing
    ? value.status === "PUBLISHED" ? publishBlocker(value) : null
    : value.applicationUrl?.trim() ? publishBlocker(value) : null;
  const canPublish = !saving;
  const canSave = !saving;
  const canSaveDraft = !saving;
  const stepNames = ["Role details", "Requirements", "Application"];
  const continueToNextStep = () => {
    const issue = validateOpportunityForm(value, false);
    if (issue && issue.step <= step) {
      setValidationMessage(issue.message);
      setStep(issue.step);
      return;
    }
    setValidationMessage(null);
    setStep((current) => Math.min(stepNames.length - 1, current + 1));
  };
  const save = (action: OpportunitySaveAction) => {
    const shouldPublish = action === "publish" || (editing && value.status === "PUBLISHED");
    const issue = validateOpportunityForm(value, shouldPublish);
    if (issue) {
      setValidationMessage(issue.message);
      setStep(issue.step);
      return;
    }
    setValidationMessage(null);
    onSave(action);
  };

  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <DialogContent className="flex max-h-[94dvh] max-w-3xl flex-col overflow-hidden rounded-[28px] border-[#cbd9e7] bg-[#fdfdfb] p-0">
      <DialogHeader className="shrink-0 border-b border-[#e5ebf2] bg-[#17344a] px-6 py-5 text-left text-[#f7fafc] sm:px-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f3c56e]">Community opportunity</p>
        <DialogTitle className="mt-2 font-display text-2xl font-medium tracking-[-0.035em] text-[#f7fafc]" data-testid="heading-opportunity-editor">{editing ? "Edit opportunity" : "Post a job"}</DialogTitle>
        <DialogDescription className="max-w-xl text-sm leading-6 text-[#c8d2d1]">Add the role, requirements, and application details. Save a draft at any step, or publish when it is ready for members.</DialogDescription>
      </DialogHeader>
      <nav aria-label="Job posting steps" className="grid shrink-0 grid-cols-3 gap-2 border-b border-[#e5ebf2] bg-[#f7fafc] px-4 py-3 sm:px-8">
        {stepNames.map((name, index) => (
          <button
            key={name}
            type="button"
            onClick={() => { if (index < step) { setValidationMessage(null); setStep(index); } }}
            aria-current={step === index ? "step" : undefined}
            aria-label={`Step ${index + 1}: ${name}`}
            className={`flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors sm:px-3 ${step === index ? "bg-[#e5eef9] text-[#2756B4]" : index < step ? "text-[#496071] hover:bg-white" : "text-[#93a3b1]"}`}
            data-testid={`button-opportunity-step-${index + 1}`}
          >
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${step === index ? "bg-[#2756B4] text-white" : index < step ? "bg-[#dce9e6] text-[#287759]" : "bg-[#e7edf3] text-[#70849a]"}`}>{index < step ? <Check size={14} /> : index + 1}</span>
            <span className="min-w-0">
              <span className="block truncate text-[9px] font-bold uppercase tracking-[.12em] sm:text-[10px]">Step {index + 1}</span>
              <span className="hidden truncate text-xs font-semibold sm:block">{name}</span>
            </span>
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
        {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-[#e7b7b1] bg-[#fff3f1] px-4 py-3 text-xs leading-5 text-[#9b3931]" data-testid="text-opportunity-save-error">{errorMessage}</p>}
        {step === 0 && <section className="space-y-4" data-testid="section-opportunity-role">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">01 / The role</p>
            <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Start with the essentials</h3>
            <p className="mt-1 text-xs leading-5 text-[#668096]">Set the role title, organization, and a clear description.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Opportunity title *"><input required value={value.title} onChange={(event) => set("title", event.target.value)} className={inputClass} /></FormField>
            <FormField label="Organization *"><input required value={value.company} onChange={(event) => set("company", event.target.value)} className={inputClass} /></FormField>
            <FormField label="Category"><input value={value.category ?? ""} onChange={(event) => set("category", event.target.value || null)} className={inputClass} /></FormField>
            <FormField label="Location *"><input required value={value.location} onChange={(event) => set("location", event.target.value)} className={inputClass} /></FormField>
            <FormField label="Organization logo URL"><input type="url" value={value.companyLogoUrl ?? ""} onChange={(event) => set("companyLogoUrl", event.target.value || null)} className={inputClass} /></FormField>
            <FormField label="Opportunity type"><input value={value.type} onChange={(event) => set("type", event.target.value)} className={inputClass} /></FormField>
            <FormField label="Work arrangement"><select value={value.workMode ?? "ON_SITE"} onChange={(event) => set("workMode", event.target.value as OpportunityInput["workMode"])} className={inputClass}><option value="ON_SITE">On-site</option><option value="HYBRID">Hybrid</option><option value="REMOTE">Remote</option></select></FormField>
            <FormField label="Short summary"><textarea rows={2} value={value.summary ?? ""} onChange={(event) => set("summary", event.target.value || null)} className={`${inputClass} resize-y`} /></FormField>
            <FormField label="Full description *" className="sm:col-span-2"><textarea required minLength={20} rows={5} value={value.description} onChange={(event) => set("description", event.target.value)} className={`${inputClass} resize-y`} /></FormField>
          </div>
        </section>}

        {step === 1 && <section className="space-y-4" data-testid="section-opportunity-requirements">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">02 / The details</p>
            <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Describe what success looks like</h3>
            <p className="mt-1 text-xs leading-5 text-[#668096]">Add responsibilities, qualifications, compensation, and other details members can use to assess the role.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Responsibilities · one per line"><textarea rows={4} value={list(value.responsibilities)} onChange={(event) => setList("responsibilities", event.target.value)} className={`${inputClass} resize-y`} /></FormField>
            <FormField label="Required skills · one per line"><textarea rows={4} value={list(value.requiredSkills)} onChange={(event) => setList("requiredSkills", event.target.value)} className={`${inputClass} resize-y`} /></FormField>
            <FormField label="Education"><input value={value.education ?? ""} onChange={(event) => set("education", event.target.value || null)} className={inputClass} /></FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Experience from"><input type="number" min="0" value={value.minExperienceYears ?? ""} onChange={(event) => set("minExperienceYears", event.target.value === "" ? null : Number(event.target.value))} className={inputClass} /></FormField>
              <FormField label="Experience to"><input type="number" min="0" value={value.maxExperienceYears ?? ""} onChange={(event) => set("maxExperienceYears", event.target.value === "" ? null : Number(event.target.value))} className={inputClass} /></FormField>
            </div>
            <FormField label="Benefits · one per line"><textarea rows={3} value={list(value.benefits)} onChange={(event) => setList("benefits", event.target.value)} className={`${inputClass} resize-y`} /></FormField>
            <FormField label="Tags · one per line"><textarea rows={3} value={list(value.tags)} onChange={(event) => setList("tags", event.target.value)} className={`${inputClass} resize-y`} /></FormField>
            <FormField label="Salary minimum"><input type="number" min="0" value={value.salaryMin ?? ""} onChange={(event) => set("salaryMin", event.target.value === "" ? null : Number(event.target.value))} className={inputClass} /></FormField>
            <FormField label="Salary maximum"><input type="number" min="0" value={value.salaryMax ?? ""} onChange={(event) => set("salaryMax", event.target.value === "" ? null : Number(event.target.value))} className={inputClass} /></FormField>
            <FormField label="Currency"><input maxLength={3} value={value.salaryCurrency ?? ""} onChange={(event) => set("salaryCurrency", event.target.value.toUpperCase() || null)} className={inputClass} /></FormField>
            <FormField label="Openings"><input type="number" min="1" value={value.vacancies ?? ""} onChange={(event) => set("vacancies", event.target.value === "" ? null : Number(event.target.value))} className={inputClass} /></FormField>
          </div>
        </section>}

        {step === 2 && <section className="space-y-4" data-testid="section-opportunity-application">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">03 / Next steps</p>
            <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Help people follow through</h3>
            <p className="mt-1 text-xs leading-5 text-[#668096]">Set application dates and optional contact details, then choose whether to save a draft or publish.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Application opens"><input type="date" value={value.applicationStartDate ?? ""} onChange={(event) => set("applicationStartDate", event.target.value || null)} className={inputClass} /></FormField>
            <FormField label="Application deadline"><input type="date" value={value.applicationDeadline ?? ""} onChange={(event) => set("applicationDeadline", event.target.value || null)} className={inputClass} /></FormField>
            <FormField label="External application URL">
              <input type="url" aria-describedby={!editing ? "application-url-help" : undefined} value={value.applicationUrl ?? ""} onChange={(event) => set("applicationUrl", event.target.value || null)} className={inputClass} />
              {!editing && <span id="application-url-help" className="mt-1 block text-[11px] font-normal text-[#668096]">Optional. Add it if the organization accepts applications online.</span>}
            </FormField>
            <FormField label="Contact email"><input type="email" value={value.contactEmail ?? ""} onChange={(event) => set("contactEmail", event.target.value || null)} className={inputClass} /></FormField>
            <FormField label="Application instructions" className="sm:col-span-2"><textarea rows={3} value={value.applicationInstructions ?? ""} onChange={(event) => set("applicationInstructions", event.target.value || null)} className={`${inputClass} resize-y`} /></FormField>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#496071]"><input type="checkbox" checked={!!value.featured} onChange={(event) => set("featured", event.target.checked)} className="h-4 w-4 accent-[#2756B4]" /> Featured listing</label>
          </div>
        </section>}
        {validationMessage && <p role="alert" className="mt-4 rounded-xl border border-[#e9c979] bg-[#fff8e6] px-4 py-3 text-xs leading-5 text-[#745312]" data-testid="text-opportunity-validation">{validationMessage}</p>}
        {step === 2 && publishIssue && <p role="alert" className="mt-4 rounded-xl border border-[#e9c979] bg-[#fff8e6] px-4 py-3 text-xs leading-5 text-[#745312]">{publishIssue}</p>}
      </div>
      <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-[#e5ebf2] bg-[#fdfdfb] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-full px-4 py-2 text-sm font-semibold text-[#668096] hover:bg-[#edf3f8]">Cancel</button>
          {step > 0 && <button type="button" onClick={() => { setValidationMessage(null); setStep((current) => Math.max(0, current - 1)); }} disabled={saving} className="rounded-full border border-[#cbd9e7] bg-white px-4 py-2 text-sm font-semibold text-[#496071] hover:bg-[#f7fafc]" data-testid="button-opportunity-back">Back</button>}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {editing
            ? <button type="button" onClick={() => save("save")} disabled={!canSave} className="inline-flex items-center justify-center gap-2 rounded-full border border-[#cbd9e7] bg-white px-4 py-2 text-sm font-semibold text-[#2756B4] disabled:opacity-50">
                {savingAction === "save" ? "Saving…" : "Save listing"}
              </button>
            : <button type="button" onClick={() => save("draft")} disabled={!canSaveDraft} className="inline-flex items-center justify-center rounded-full border border-[#cbd9e7] bg-white px-4 py-2 text-sm font-semibold text-[#2756B4] hover:bg-[#f7fafc] disabled:opacity-50">
                {savingAction === "draft" ? "Saving draft…" : "Save draft"}
              </button>}
          {step < stepNames.length - 1
            ? <button type="button" onClick={continueToNextStep} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2756B4] px-5 py-2 text-sm font-bold text-white hover:bg-[#1e4799] disabled:opacity-50" data-testid="button-opportunity-next">Continue <ArrowRight size={15} /></button>
            : !editing && <button type="button" onClick={() => save("publish")} disabled={!canPublish} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2756B4] px-5 py-2 text-sm font-bold text-white hover:bg-[#1e4799] disabled:opacity-50" data-testid="button-opportunity-publish">
                {savingAction === "publish" ? "Publishing…" : <><Check size={15} /> Publish job</>}
              </button>}
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

function DetailField({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <div className={wide ? "sm:col-span-2" : ""}>
    <dt className="text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">{label}</dt>
    <dd className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-[1.65] text-foreground">
      {children || <span className="text-muted-foreground">Not provided</span>}
    </dd>
  </div>;
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-t border-border pt-5">
    <h3 className="mb-4 font-display text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
    {children}
  </section>;
}

function OpportunityDetails({
  job,
  onClose,
  onEdit,
  onStatusChange,
  changingStatus,
}: {
  job: Job & { applicantCount?: number };
  onClose: () => void;
  onEdit: () => void;
  onStatusChange: (status: OpportunityInput["status"]) => void;
  changingStatus: boolean;
}) {
  const [selectedStatus, setSelectedStatus] = useState<OpportunityInput["status"]>(job.status);
  useEffect(() => setSelectedStatus(job.status), [job.id, job.status]);
  const date = (value: string | null) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString() : "Not provided";
  const salary = job.salaryMin != null || job.salaryMax != null
    ? `${job.salaryCurrency ?? ""} ${job.salaryMin?.toLocaleString() ?? "—"} – ${job.salaryMax?.toLocaleString() ?? "—"}`.trim()
    : "Not provided";
  const experience = job.minExperienceYears != null || job.maxExperienceYears != null
    ? `${job.minExperienceYears ?? "—"} – ${job.maxExperienceYears ?? "—"} years`
    : "Not provided";
  const asList = (items: string[]) => items.length ? items.join(" · ") : null;
  const publishIssue = publishBlocker(job);
  const today = new Date().toISOString().slice(0, 10);
  const deadline = job.applicationDeadline?.slice(0, 10);
  const opensLater = !!job.applicationStartDate
    && job.applicationStartDate.slice(0, 10) > today;
  const statusChanged = selectedStatus !== job.status;
  const statusChangeBlocker = selectedStatus === "PUBLISHED" && statusChanged ? publishIssue : null;
  const readinessIssue = statusChangeBlocker ?? (job.status === "DRAFT" && selectedStatus === "DRAFT" ? publishIssue : null);
  const statusActionLabel = !statusChanged
    ? "Status unchanged"
    : selectedStatus === "PUBLISHED" ? "Publish listing"
      : selectedStatus === "CLOSED" ? "Close listing"
        : "Save as draft";

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden rounded-none border-border bg-background p-0 shadow-xl sm:max-h-[90dvh] sm:rounded-2xl">
      <DialogHeader className="shrink-0 border-b border-border bg-muted/50 px-5 pb-5 pt-5 text-left sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background text-primary">
            <BriefcaseBusiness size={17} strokeWidth={1.8} />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">Opportunity review</span>
          <span className="hidden h-1 w-1 rounded-full bg-muted-foreground/50 sm:block" />
          <StatusBadge status={job.status} />
          {job.featured && <span className="text-xs font-bold text-amber-700">Featured</span>}
        </div>
        <DialogTitle className="mt-5 font-display text-[27px] font-semibold leading-tight tracking-tight sm:mt-6 sm:text-[32px]">{job.title}</DialogTitle>
        <DialogDescription className="mt-1 text-sm">{job.company}{job.category ? <><span className="mx-2 text-muted-foreground/50">/</span>{job.category}</> : ""}</DialogDescription>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{job.location}</span>
          <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness size={14} />{job.type}</span>
          {job.workMode && <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness size={14} />{job.workMode.replace("_", " ")}</span>}
          {job.applicationDeadline && <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />Apply by {date(job.applicationDeadline)}</span>}
        </div>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_250px] lg:gap-8">
          <div className="space-y-6">
            <DetailSection title="Role overview">
              <dl className="grid gap-x-7 gap-y-4 sm:grid-cols-2">
                <DetailField label="Location">{job.location}</DetailField>
                <DetailField label="Opportunity type">{job.type}</DetailField>
                <DetailField label="Work arrangement">{job.workMode?.replace("_", " ")}</DetailField>
                <DetailField label="Education">{job.education}</DetailField>
                <DetailField label="Experience">{experience === "Not provided" ? null : experience}</DetailField>
                <DetailField label="Compensation">{salary === "Not provided" ? null : salary}</DetailField>
                <DetailField label="Openings">{job.vacancies?.toLocaleString()}</DetailField>
                <DetailField label="Application opens">{date(job.applicationStartDate) === "Not provided" ? null : date(job.applicationStartDate)}</DetailField>
                <DetailField label="Application deadline">{date(job.applicationDeadline) === "Not provided" ? null : <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} className="text-muted-foreground" />{date(job.applicationDeadline)}</span>}</DetailField>
              </dl>
            </DetailSection>
            <DetailSection title="About the opportunity">
              <dl className="grid gap-y-4">
                <DetailField label="Short summary">{job.summary}</DetailField>
                <DetailField label="Full description">{job.description}</DetailField>
                <DetailField label="Responsibilities">{asList(job.responsibilities)}</DetailField>
                <DetailField label="Required skills">{asList(job.requiredSkills)}</DetailField>
                <DetailField label="Benefits">{asList(job.benefits)}</DetailField>
                <DetailField label="Tags">{asList(job.tags)}</DetailField>
              </dl>
            </DetailSection>
            <DetailSection title="Application details">
              <dl className="grid gap-x-7 gap-y-4 sm:grid-cols-2">
                <DetailField label="Contact email">{job.contactEmail}</DetailField>
                <DetailField label="Organization logo URL">{job.companyLogoUrl}</DetailField>
                <DetailField label="Application instructions" wide>{job.applicationInstructions}</DetailField>
                <DetailField label="External application URL" wide>
                  {job.applicationUrl ? <a href={job.applicationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-semibold text-primary hover:underline">{job.applicationUrl}<ExternalLink size={13} /></a> : null}
                </DetailField>
              </dl>
            </DetailSection>
          </div>
          <aside className="h-fit rounded-xl border border-border bg-muted/45 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-foreground">
              <BriefcaseBusiness size={15} />
              <h3 className="text-xs font-bold uppercase tracking-[.12em]">{job.status === "DRAFT" ? "Ready to publish?" : "Listing status"}</h3>
            </div>
            <p className="mt-3 text-xs leading-[1.7] text-muted-foreground">
              {job.status === "DRAFT"
                ? "Members can discover this opportunity in Jobs after it is published."
                : job.status === "PUBLISHED"
                  ? "This opportunity is published for members."
                  : "This opportunity is not currently listed for members."}
            </p>
            {readinessIssue && <p role="status" data-testid="publish-readiness" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] leading-[1.6] text-amber-950">{readinessIssue}</p>}
            <div className="mt-5 border-t border-border pt-4">
              <label className="block text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">
                Listing status
                <select aria-label="Listing status" data-testid="detail-listing-status" value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value as OpportunityInput["status"])} disabled={changingStatus} className={`${inputClass} mt-2`}>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </label>
              {statusChanged && <p className="mt-2 text-[10px] leading-[1.6] text-muted-foreground">
                {selectedStatus === "PUBLISHED"
                  ? opensLater ? `This listing will appear in Jobs on ${date(job.applicationStartDate)}.` : "Publishing makes this listing visible in the member Jobs section."
                  : selectedStatus === "CLOSED" ? "Closing this listing removes it from the member Jobs section."
                    : "Returning this listing to draft hides it from the member Jobs section."}
              </p>}
              {statusChangeBlocker && <p role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] leading-[1.6] text-amber-950">{statusChangeBlocker}</p>}
              <button
                type="button"
                onClick={() => onStatusChange(selectedStatus)}
                disabled={!statusChanged || changingStatus || !!statusChangeBlocker}
                aria-label={selectedStatus === "PUBLISHED" && statusChanged ? "Publish listing" : undefined}
                data-testid="button-update-listing-status"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {changingStatus ? "Updating status…" : statusActionLabel}
                {!changingStatus && statusChanged && <ArrowRight size={14} />}
              </button>
            </div>
          </aside>
        </div>
      </div>
      <DialogFooter className="shrink-0 flex-row items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3.5 sm:px-8">
        <p className="hidden text-[11px] text-muted-foreground sm:block">Review the details before making this opportunity visible to members.</p>
        <div className="flex w-full justify-end gap-2 sm:w-auto">
          <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-background">Close</button>
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-bold text-primary transition hover:bg-muted"><Pencil size={14} /> Edit listing</button>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

function OpportunityApplicantsDialog({
  job,
  onClose,
}: {
  job: Job & { applicantCount?: number };
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, OpportunityApplicantStatus>>({});
  const applicantsQuery = useListAdminOpportunityApplicants(job.id, page, 25);
  const applicantStatusUpdate = useUpdateAdminOpportunityApplicantStatus();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const applicants = applicantsQuery.data?.items ?? [];

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden p-0">
      <DialogHeader className="shrink-0 border-b border-border bg-muted/40 px-5 py-5 text-left sm:px-7">
        <DialogTitle className="font-display text-xl font-semibold">Applicants for {job.title}</DialogTitle>
        <DialogDescription>{job.company} · {applicantsQuery.data?.total ?? job.applicantCount ?? 0} submitted applications</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-7">
        {applicantsQuery.isLoading
          ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading applicants…</p>
          : applicantsQuery.isError
            ? <div role="alert" className="flex flex-wrap items-center justify-center gap-3 py-10 text-sm">
                <p>We couldn’t load applicants.</p>
                <button type="button" onClick={() => void applicantsQuery.refetch()} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">Try again</button>
              </div>
            : applicants.length
              ? <div className="space-y-2">
                  {applicants.map((applicant) => {
                    const name = [applicant.firstName, applicant.lastName].filter(Boolean).join(" ") || "Member";
                    const selectedStatus = statusDrafts[applicant.applicationUserId] ?? applicant.status;
                    const isSaving = applicantStatusUpdate.isPending
                      && applicantStatusUpdate.variables?.applicationUserId === applicant.applicationUserId;
                    const isChanged = selectedStatus !== applicant.status;
                    return <article key={applicant.applicationUserId} data-testid={`row-applicant-${applicant.applicationUserId}`} className="grid gap-4 rounded-xl border border-border bg-background p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-center">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{name}</p>
                        {applicant.email && <a href={`mailto:${applicant.email}`} className="mt-1 block truncate text-xs text-primary hover:underline">{applicant.email}</a>}
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          {applicant.mobileNumber && <a href={`tel:${applicant.mobileNumber}`} className="hover:text-primary">{applicant.mobileNumber}</a>}
                          {applicant.organizationName && <span>{applicant.organizationName}</span>}
                          <span>Applied {new Date(applicant.appliedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="min-w-40 flex-1 text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground">
                          Application status
                          <select
                            aria-label={`Status for ${name}`}
                            data-testid={`select-applicant-status-${applicant.applicationUserId}`}
                            value={selectedStatus}
                            disabled={applicantStatusUpdate.isPending}
                            onChange={(event) => setStatusDrafts((drafts) => ({
                              ...drafts,
                              [applicant.applicationUserId]: event.target.value as OpportunityApplicantStatus,
                            }))}
                            className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs font-medium normal-case tracking-normal text-foreground outline-none focus:border-primary"
                          >
                            <option value="APPLIED">Applied</option>
                            <option value="REVIEWING">Reviewing</option>
                            <option value="SHORTLISTED">Shortlisted</option>
                            <option value="REJECTED">Rejected</option>
                          </select>
                        </label>
                        <button
                          type="button"
                          data-testid={`button-save-applicant-status-${applicant.applicationUserId}`}
                          disabled={!isChanged || applicantStatusUpdate.isPending}
                          onClick={() => applicantStatusUpdate.mutate({
                            opportunityId: job.id,
                            applicationUserId: applicant.applicationUserId,
                            status: selectedStatus,
                          }, {
                            onSuccess: async () => {
                              setStatusDrafts((drafts) => {
                                const next = { ...drafts };
                                delete next[applicant.applicationUserId];
                                return next;
                              });
                              await queryClient.invalidateQueries({
                                queryKey: getAdminOpportunityApplicantsQueryKey(job.id, page, 25).slice(0, 3),
                              });
                              toast({ title: "Applicant status updated", description: `${name} is now ${selectedStatus.toLowerCase()}.` });
                            },
                            onError: (error) => toast({
                              title: "Couldn’t update applicant status",
                              description: getApiErrorMessage(error) ?? "Please try again.",
                              variant: "destructive",
                            }),
                          })}
                          className="h-9 rounded-lg bg-primary px-3.5 text-xs font-bold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSaving ? "Saving…" : "Save status"}
                        </button>
                      </div>
                    </article>;
                  })}
                  {applicantsQuery.data && applicantsQuery.data.totalPages > 1 && <div className="flex items-center justify-end gap-2 pt-2">
                    <button type="button" disabled={page <= 1 || applicantsQuery.isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">Previous</button>
                    <span className="text-xs text-muted-foreground">{page} / {applicantsQuery.data.totalPages}</span>
                    <button type="button" disabled={page >= applicantsQuery.data.totalPages || applicantsQuery.isFetching} onClick={() => setPage((current) => current + 1)} className="rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">Next</button>
                  </div>}
                </div>
              : <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">No one has applied yet.</p>}
      </div>
      <DialogFooter className="shrink-0 border-t border-border bg-muted/30 px-5 py-3 sm:px-7">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-background">Close</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

export default function OpportunitiesManagementPage() {
  const [initial] = useState(readFilters);
  const [search, setSearch] = useState(initial.search);
  const [status, setStatus] = useState(initial.status);
  const [sort, setSort] = useState<ListAdminOpportunitiesParams["sort"]>(initial.sort);
  const [page, setPage] = useState(initial.page);
  const [pageSize, setPageSize] = useState(initial.pageSize);
  const [editor, setEditor] = useState<{ id?: string; value: OpportunityInput } | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<OpportunitySaveAction | null>(null);
  const [details, setDetails] = useState<Job | null>(null);
  const [applicantsTarget, setApplicantsTarget] = useState<Job | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Job | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const debouncedSearch = useDebounce(search, 250);

  useEffect(() => {
    const restore = () => {
      const next = readFilters();
      setSearch(next.search);
      setStatus(next.status);
      setSort(next.sort);
      setPage(next.page);
      setPageSize(next.pageSize);
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const updateFilters = (patch: Partial<ManagementFilters>, mode: "push" | "replace" = "push") => {
    const next: ManagementFilters = { search, status, sort: sort ?? "latest", page, pageSize, ...patch };
    setSearch(next.search);
    setStatus(next.status);
    setSort(next.sort);
    setPage(next.page);
    setPageSize(next.pageSize);
    const url = new URL(window.location.href);
    for (const key of ["search", "status", "sort", "page", "pageSize"]) url.searchParams.delete(key);
    if (next.search.trim()) url.searchParams.set("search", next.search.trim());
    if (next.status) url.searchParams.set("status", next.status);
    if (next.sort !== "latest") url.searchParams.set("sort", next.sort);
    if (next.page > 1) url.searchParams.set("page", String(next.page));
    if (next.pageSize !== 10) url.searchParams.set("pageSize", String(next.pageSize));
    const target = `${url.pathname}${url.search}${url.hash}`;
    if (mode === "replace") window.history.replaceState({}, "", target);
    else window.history.pushState({}, "", target);
  };

  const params = useMemo<ListAdminOpportunitiesParams>(() => ({
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(status ? { status: status as ListAdminOpportunitiesParams["status"] } : {}),
    sort: sort ?? "latest",
    page,
    pageSize,
  }), [debouncedSearch, status, sort, page, pageSize]);
  const listQuery = useListAdminOpportunities(params, { query: { queryKey: getListAdminOpportunitiesQueryKey(params) } });
  const summaryQuery = useGetAdminOpportunitySummary();
  const create = useCreateAdminOpportunity();
  const update = useUpdateAdminOpportunity();
  const remove = useDeleteAdminOpportunity();
  const jobs = listQuery.data?.items ?? [];
  const totalPages = Math.max(1, listQuery.data?.totalPages ?? 1);
  const saving = create.isPending || update.isPending;
  const searchPending = search.trim() !== debouncedSearch.trim();

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: getListAdminOpportunitiesQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetAdminOpportunitySummaryQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
  };
  const changeListingStatus = (job: Job, status: OpportunityInput["status"]) => {
    const blocker = status === "PUBLISHED" ? publishBlocker(job) : null;
    if (blocker) {
      toast({ title: "This listing can’t be published yet", description: blocker, variant: "destructive" });
      return;
    }
    update.mutate(
      { id: job.id, data: normalizedInput({ ...opportunityFromJob(job), status }) },
      {
        onSuccess: (updatedJob) => {
          setDetails(updatedJob);
          refreshLists();
          const startDate = updatedJob.applicationStartDate?.slice(0, 10);
          const opensLater = startDate && startDate > new Date().toISOString().slice(0, 10);
          if (status === "PUBLISHED") {
            toast({
              title: "Opportunity published",
              description: opensLater
                ? `It will appear in Jobs on ${new Date(`${startDate}T00:00:00`).toLocaleDateString()}.`
                : "It is now available in the member Jobs section.",
            });
          } else if (status === "CLOSED") {
            toast({ title: "Opportunity closed", description: "It is no longer shown in the member Jobs section." });
          } else {
            toast({ title: "Opportunity returned to draft", description: "It is no longer shown in the member Jobs section." });
          }
        },
        onError: (error) => toast({
          title: "Couldn’t update listing status",
          description: getApiErrorMessage(error) ?? "Please try again.",
          variant: "destructive",
        }),
      },
    );
  };
  const saveListing = (action: OpportunitySaveAction) => {
    if (!editor) return;
    const status = editor.id
      ? editor.value.status
      : action === "publish" ? "PUBLISHED" : "DRAFT";
    const data = normalizedInput({ ...editor.value, status });
    const issue = validateOpportunityForm(data, data.status === "PUBLISHED");
    if (issue) {
      setEditorError(issue.message);
      return;
    }
    setEditorError(null);
    setSavingAction(action);
    const onSuccess = (savedJob: Job) => {
      setEditor(null);
      setEditorError(null);
      setSavingAction(null);
      if (editor.id) {
        toast({ title: "Opportunity updated" });
      } else if (data.status === "PUBLISHED") {
        const startDate = savedJob.applicationStartDate?.slice(0, 10);
        const opensLater = startDate && startDate > new Date().toISOString().slice(0, 10);
        toast({
          title: "Opportunity published",
          description: opensLater
            ? `It will appear in Jobs on ${new Date(`${startDate}T00:00:00`).toLocaleDateString()}.`
            : "It is now available in the member Jobs section.",
        });
      } else {
        toast({ title: "Draft saved", description: "Your opportunity is saved as a draft." });
      }
      refreshLists();
    };
    const onError = (error: unknown) => {
      setSavingAction(null);
      const message = getApiErrorMessage(error) ?? "Please check the listing details and try again.";
      setEditorError(message);
      toast({
        title: action === "publish" ? "Couldn’t publish opportunity" : editor.id ? "Couldn’t save listing" : "Couldn’t save draft",
        description: message,
        variant: "destructive",
      });
    };
    if (editor.id) update.mutate({ id: editor.id, data }, { onSuccess, onError });
    else create.mutate({ data }, { onSuccess, onError });
  };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    remove.mutate({ id: target.id }, {
      onSuccess: () => {
        setDeleteTarget(null);
        toast({ title: "Opportunity deleted", description: `“${target.title}” was deleted.` });
        if (jobs.length === 1 && page > 1) updateFilters({ page: page - 1 });
        refreshLists();
      },
      onError: () => {
        setDeleteTarget(null);
        toast({ title: "Couldn’t delete opportunity", description: "Please try again.", variant: "destructive" });
      },
    });
  };

  return <main className="-mx-4 flex h-[calc(100dvh-100px)] min-h-0 flex-col px-4 pt-2 text-foreground md:-mx-8 md:h-[calc(100dvh-140px)]">
    <header className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <h1 className="font-display text-2xl font-bold tracking-[-.04em] sm:text-3xl" data-testid="text-page-title">Opportunity management</h1>
      <button type="button" onClick={() => { setEditorError(null); setEditor({ value: emptyOpportunity() }); }} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-[#2756B4] px-5 text-sm font-bold text-white hover:bg-[#1e4799]" data-testid="button-post-job"><Plus size={16} /> Post a job</button>
    </header>

    <section aria-label="Opportunity summary" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <SummaryCard label="All listings" value={summaryQuery.data?.total} color="bg-[#e7f1f4] text-[#17617c]" />
      <SummaryCard label="Published" value={summaryQuery.data?.published} color="bg-emerald-50 text-emerald-700" />
      <SummaryCard label="Drafts" value={summaryQuery.data?.drafts} color="bg-amber-50 text-amber-800" />
      <SummaryCard label="Closed / expired" value={summaryQuery.data?.closedOrExpired} color="bg-stone-100 text-stone-700" />
    </section>

    <section aria-labelledby="list-heading" className="-mx-4 flex min-h-0 flex-1 flex-col overflow-hidden border-x border-y border-border bg-card">
      <div className="flex shrink-0 flex-col justify-between gap-4 border-b border-border px-4 py-4 sm:px-6 lg:flex-row lg:items-center">
        <div><div className="flex items-center gap-2"><FileText size={16} className="text-primary" /><h2 id="list-heading" className="font-display text-xl font-bold">Listings</h2></div><p className="mt-1 text-xs text-muted-foreground">{listQuery.data ? `${listQuery.data.total} opportunities in the portal` : "Manage opportunities shared with members."}</p></div>
        <div className="grid gap-2 sm:grid-cols-[minmax(200px,1fr)_150px_155px]">
          <label className="relative block"><span className="sr-only">Search opportunities</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(event) => updateFilters({ search: event.target.value, page: 1 }, "replace")} placeholder="Search title or organization" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs outline-none focus:border-primary" /></label>
          <label className="relative"><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => updateFilters({ status: event.target.value, page: 1 })} className="h-10 w-full appearance-none rounded-lg border border-border bg-background px-3 pr-8 text-xs font-semibold"><option value="">Every status</option><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option><option value="CLOSED">Closed</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" /></label>
          <label className="relative"><span className="sr-only">Sort opportunities</span><select value={sort ?? "latest"} onChange={(event) => updateFilters({ sort: event.target.value as NonNullable<ListAdminOpportunitiesParams["sort"]>, page: 1 })} className="h-10 w-full appearance-none rounded-lg border border-border bg-background px-3 pr-8 text-xs font-semibold"><option value="latest">Recently updated</option><option value="deadline">Deadline soonest</option><option value="title">Title A–Z</option></select><ArrowDownUp size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" /></label>
        </div>
      </div>

      {listQuery.isLoading || searchPending ? <div role="status" aria-label="Loading opportunities" className="space-y-3 p-4">{[1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-muted" />)}</div>
        : listQuery.isError ? <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"><p className="font-semibold">We couldn’t load opportunities.</p><button type="button" onClick={() => void listQuery.refetch()} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold">Try again</button></div>
          : jobs.length === 0 ? <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><BriefcaseBusiness size={28} className="text-primary" /><h3 className="mt-3 font-display text-xl font-bold">{search || status ? "No matching opportunities" : "No opportunities yet"}</h3><p className="mt-1 text-sm text-muted-foreground">{search || status ? "Try another search or clear the status filter." : "Post a job to share an opportunity with members."}</p>{search || status ? <button type="button" onClick={() => updateFilters({ search: "", status: "", page: 1 })} className="mt-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold">Clear filters</button> : null}</div>
            : <>
              <div data-testid="admin-opportunity-table-header" className="hidden shrink-0 grid-cols-[minmax(130px,1fr)_minmax(150px,1.2fr)_minmax(100px,.85fr)_minmax(115px,.9fr)_minmax(100px,.8fr)_minmax(90px,.7fr)_220px] gap-3 bg-muted/50 px-5 py-3 text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground lg:grid">
                <span>Organization</span><span>Opportunity</span><span>Category</span><span>Location</span><span>Deadline</span><span>Status</span><span className="text-right">Actions</span>
              </div>
              <div className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
                {jobs.map((job) => <OpportunityRow key={job.id} job={job} onView={() => setDetails(job)} onApplicants={() => setApplicantsTarget(job)} onDelete={() => setDeleteTarget(job)} />)}
              </div>
              <footer className="flex shrink-0 flex-col gap-3 border-t border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-xs text-muted-foreground">Showing <strong className="text-foreground">{listQuery.data && listQuery.data.total > 0 ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, listQuery.data?.total ?? 0)}</strong> of <strong className="text-foreground">{listQuery.data?.total ?? 0}</strong></p>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground"><span>Rows</span><select aria-label="Rows per page" value={pageSize} onChange={(event) => updateFilters({ pageSize: Number(event.target.value), page: 1 })} className="h-8 rounded-md border border-border bg-background px-2 text-xs font-semibold text-foreground">{pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={page <= 1 || listQuery.isFetching} onClick={() => updateFilters({ page: Math.max(1, page - 1) })} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40"><ArrowLeft size={14} /> Previous</button>
                  <span className="min-w-[60px] text-center text-xs text-muted-foreground">{page} / {totalPages}</span>
                  <button type="button" disabled={page >= totalPages || listQuery.isFetching} onClick={() => updateFilters({ page: Math.min(totalPages, page + 1) })} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40">Next <ArrowRight size={14} /></button>
                </div>
              </footer>
            </>}
    </section>

    {editor && <OpportunityEditor value={editor.value} editing={!!editor.id} errorMessage={editorError} saving={saving} savingAction={savingAction} onChange={(value) => { setEditorError(null); setEditor((current) => current ? { ...current, value } : current); }} onClose={() => { if (!saving) { setEditor(null); setEditorError(null); } }} onSave={saveListing} />}
    {details && <OpportunityDetails job={details} onClose={() => setDetails(null)} onEdit={() => { setEditorError(null); setEditor({ id: details.id, value: opportunityFromJob(details) }); setDetails(null); }} onStatusChange={(status) => changeListingStatus(details, status)} changingStatus={update.isPending} />}
    {applicantsTarget && <OpportunityApplicantsDialog job={applicantsTarget} onClose={() => setApplicantsTarget(null)} />}
    {deleteTarget && <Dialog open onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Delete this listing?</DialogTitle><DialogDescription>{deleteTarget.title} at {deleteTarget.company} will be permanently removed.</DialogDescription></DialogHeader>
        <DialogFooter><button type="button" onClick={() => setDeleteTarget(null)} className="rounded-lg px-4 py-2 text-sm font-semibold">Cancel</button><button type="button" disabled={remove.isPending} onClick={confirmDelete} className="rounded-lg bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground">{remove.isPending ? "Deleting…" : "Delete listing"}</button></DialogFooter>
      </DialogContent>
    </Dialog>}
  </main>;
}

function OpportunityRow({ job, onView, onApplicants, onDelete }: { job: Job & { applicantCount?: number }; onView: () => void; onApplicants: () => void; onDelete: () => void }) {
  const deadline = job.applicationDeadline
    ? new Date(`${job.applicationDeadline.slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "No deadline";
  const initials = job.company.trim().split(/\s+/).map((word) => word[0]).slice(0, 2).join("").toUpperCase();
  return <article data-testid={`row-admin-opportunity-${job.id}`} className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(130px,1fr)_minmax(150px,1.2fr)_minmax(100px,.85fr)_minmax(115px,.9fr)_minmax(100px,.8fr)_minmax(90px,.7fr)_220px] lg:items-center lg:gap-3">
    <div className="min-w-0">
      <span className="mb-1 block pl-[52px] text-[9px] font-bold uppercase tracking-[.1em] text-muted-foreground lg:hidden">Organization</span>
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted text-xs font-bold text-primary">{job.companyLogoUrl ? <img src={job.companyLogoUrl} alt="" className="h-full w-full object-cover" /> : initials}</div>
        <span className="truncate text-xs font-semibold">{job.company}</span>
      </div>
    </div>
    <div className="min-w-0 pl-[52px] lg:pl-0"><span className="mb-1 block text-[9px] font-bold uppercase tracking-[.1em] text-muted-foreground lg:hidden">Opportunity</span><span className="block truncate text-sm font-bold">{job.title}{job.featured ? <Star size={13} className="ml-1 inline-block text-amber-600" fill="currentColor" /> : null}</span></div>
    <div className="min-w-0 pl-[52px] text-xs text-muted-foreground lg:pl-0"><span className="mb-1 block text-[9px] font-bold uppercase tracking-[.1em] lg:hidden">Category</span><span className="block truncate">{job.category || "—"}</span></div>
    <div className="flex min-w-0 items-center gap-1.5 pl-[52px] text-xs text-muted-foreground lg:pl-0"><span className="text-[9px] font-bold uppercase tracking-[.1em] lg:hidden">Location</span><MapPin size={13} className="shrink-0" /><span className="truncate">{job.location}</span></div>
    <div className="flex items-center gap-1.5 pl-[52px] text-xs text-muted-foreground lg:pl-0"><span className="text-[9px] font-bold uppercase tracking-[.1em] lg:hidden">Deadline</span><CalendarDays size={13} className="shrink-0" /><span className="truncate">{deadline}</span></div>
    <div className="pl-[52px] lg:pl-0"><span className="mb-1 block text-[9px] font-bold uppercase tracking-[.1em] text-muted-foreground lg:hidden">Status</span><StatusBadge status={job.status} /></div>
    <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-3 lg:border-0 lg:pt-0">
      <span className="mr-auto text-[9px] font-bold uppercase tracking-[.1em] text-muted-foreground lg:hidden">Actions</span>
      <button type="button" onClick={onApplicants} aria-label={`View applicants for ${job.title}`} data-testid={`button-applicants-${job.id}`} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-2 text-[11px] font-semibold hover:border-primary/30 hover:bg-primary/5 hover:text-primary"><Users size={13} /><span>Applicants</span><span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">{job.applicantCount ?? 0}</span></button>
      <button type="button" onClick={onView} aria-label={`View details for ${job.title}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:border-primary/30 hover:bg-primary/5 hover:text-primary"><Eye size={13} /> View</button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${job.title}`} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground hover:border-destructive/30 hover:text-destructive"><Trash2 size={14} /></button>
    </div>
  </article>;
}
