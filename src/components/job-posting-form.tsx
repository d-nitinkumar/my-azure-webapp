import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getGetJobQueryKey,
  getListJobsQueryKey,
  getListAdminOpportunitiesQueryKey,
  type Job,
  type OpportunityInput,
  useCreateAdminOpportunity,
  useUpdateAdminOpportunity,
} from '../api-client';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from './ui/form';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { useToast } from '../hooks/use-toast';
import { getJobErrorMessage } from '../lib/job-errors';

const contactSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  note: z.string().trim().max(2000, 'Use up to 2,000 characters.'),
});

const urlField = (label: string) =>
  z.string().trim().max(500).refine((value) => !value || /^https?:\/\/\S+$/i.test(value), {
    message: `${label} must start with https://`,
  });

const jobFormSchema = z.object({
  title: z.string().trim().min(2, 'Enter a job title.').max(120),
  company: z.string().trim().min(2, 'Enter a company name.').max(120),
  location: z.string().trim().min(2, 'Enter a location.').max(120),
  type: z.string().trim().min(2, 'Enter a job type.').max(40),
  description: z.string().trim().min(20, 'Add at least 20 characters describing the role.').max(2000),
  tags: z.array(z.string().trim().min(1, 'Add a focus area.').max(40)).min(1, 'Add at least one focus area.').max(8),
  responsibilities: z.array(z.string().trim().min(2, 'Add a responsibility or remove this row.').max(300)).max(12),
  qualifications: z.array(z.string().trim().min(2, 'Add a qualification or remove this row.').max(300)).max(12),
  communityNote: z.string().trim().max(1000),
  applicationUrl: urlField('Application link'),
  communityContact: contactSchema.optional(),
});

type JobFormValues = z.infer<typeof jobFormSchema>;

const blankContact = {
  email: '',
  note: '',
};

const defaultValues: JobFormValues = {
  title: '',
  company: '',
  location: '',
  type: 'Full-time',
  description: '',
  tags: [''],
    responsibilities: [],
    qualifications: [],
  communityNote: '',
  applicationUrl: '',
  communityContact: undefined,
};

function valuesFromJob(job: Job | null): JobFormValues {
  if (!job) return defaultValues;
  return {
    title: job.title,
    company: job.company,
    location: job.location,
    type: job.type,
    description: job.description,
    tags: job.tags.length ? job.tags : [''],
    responsibilities: job.responsibilities ?? [],
    qualifications: job.requiredSkills ?? [],
    communityNote: job.summary ?? '',
    applicationUrl: job.applicationUrl ?? '',
    communityContact: job.contactEmail
      ? { email: job.contactEmail, note: job.applicationInstructions ?? '' }
      : undefined,
  };
}

function ListEditor({
  control,
  name,
  label,
  description,
  addLabel,
  testId,
}: {
  control: ReturnType<typeof useForm<JobFormValues>>['control'];
  name: 'tags' | 'responsibilities' | 'qualifications';
  label: string;
  description: string;
  addLabel: string;
  testId: string;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: name as never });

  return (
    <div className="rounded-2xl border border-[#d9e3ec] bg-[#f7fafc] p-4" data-testid={`${testId}-section`}>
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-medium text-[#17344a]">{label}</h3>
          <p className="mt-1 text-xs leading-5 text-[#668096]">{description}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 rounded-full border-[#cbd9e7] bg-white text-[#2756B4]"
          onClick={() => append('')}
          aria-label={addLabel}
          data-testid={`button-add-${testId}`}
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>
      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-start gap-2" data-testid={`${testId}-row-${index}`}>
            <FormField
              control={control}
              name={`${name}.${index}` as `${typeof name}.${number}`}
              render={({ field: itemField }) => (
                <FormItem className="min-w-0 flex-1 space-y-1">
                  <FormLabel className="sr-only">{label} item {index + 1}</FormLabel>
                  <FormControl>
                    <Input
                      {...itemField}
                      placeholder={name === 'tags' ? 'e.g. Community engagement' : `Add ${name === 'responsibilities' ? 'a responsibility' : 'a qualification'}`}
                      className="h-10 border-[#cbd9e7] bg-white"
                      data-testid={`input-${testId}-${index}`}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-0.5 h-9 w-9 shrink-0 text-[#7895ad] hover:bg-[#f3e7e4] hover:text-[#9c4d46]"
              onClick={() => remove(index)}
              aria-label={`Remove ${label.toLowerCase()} item ${index + 1}`}
              data-testid={`button-remove-${testId}-${index}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function JobPostingForm({
  open,
  onOpenChange,
  job,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: Job | null;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [contactEnabled, setContactEnabled] = useState(Boolean(job?.contactEmail));
  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: valuesFromJob(job),
    mode: 'onBlur',
  });
  const createJob = useCreateAdminOpportunity();
  const updateJob = useUpdateAdminOpportunity();

  useEffect(() => {
    form.reset(valuesFromJob(job));
    setContactEnabled(Boolean(job?.contactEmail));
  }, [form, job]);

  const invalidateJobs = (id?: string) => {
    void queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListAdminOpportunitiesQueryKey() });
    if (id) void queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(id) });
  };

  const handleContactToggle = (enabled: boolean) => {
    setContactEnabled(enabled);
    if (enabled) {
      form.setValue('communityContact', job?.contactEmail
        ? { email: job.contactEmail, note: job.applicationInstructions ?? '' }
        : blankContact, { shouldValidate: false });
    } else {
      form.setValue('communityContact', undefined, { shouldValidate: true });
    }
  };

  const onSubmit = (values: JobFormValues) => {
    const sharedFields = {
      ...values,
      tags: (values.tags as string[]).map((tag: string) => tag.trim()).filter(Boolean),
      responsibilities: (values.responsibilities as string[]).map((item: string) => item.trim()).filter(Boolean),
      qualifications: (values.qualifications as string[]).map((item: string) => item.trim()).filter(Boolean),
      communityNote: (values.communityNote as string).trim(),
      applicationUrl: (values.applicationUrl as string).trim(),
    };
    const contact = contactEnabled ? values.communityContact : undefined;
    const createPayload: OpportunityInput = {
      title: sharedFields.title,
      company: sharedFields.company,
      companyLogoUrl: job?.companyLogoUrl ?? null,
      category: job?.category ?? null,
      location: sharedFields.location,
      type: sharedFields.type,
      workMode: job?.workMode ?? 'ON_SITE',
      summary: sharedFields.communityNote || null,
      description: sharedFields.description,
      responsibilities: sharedFields.responsibilities,
      requiredSkills: sharedFields.qualifications,
      education: job?.education ?? null,
      minExperienceYears: job?.minExperienceYears ?? null,
      maxExperienceYears: job?.maxExperienceYears ?? null,
      salaryMin: job?.salaryMin ?? null,
      salaryMax: job?.salaryMax ?? null,
      salaryCurrency: job?.salaryCurrency ?? null,
      benefits: job?.benefits ?? [],
      vacancies: job?.vacancies ?? null,
      applicationStartDate: job?.applicationStartDate ?? null,
      applicationDeadline: job?.applicationDeadline ?? null,
      applicationUrl: sharedFields.applicationUrl || null,
      contactEmail: contact?.email ?? null,
      applicationInstructions: contact?.note ?? null,
      status: job?.status ?? 'DRAFT',
      featured: job?.featured ?? false,
      tags: sharedFields.tags,
    };
    const onSuccess = (savedJob: Job) => {
      invalidateJobs(savedJob.id);
      toast({
        title: job ? 'Draft updated' : 'Draft saved',
        description: 'Your job posting is ready for a final review before publishing.',
      });
      onOpenChange(false);
    };
    const onError = (error: unknown) => {
      toast({
        title: 'Could not save this posting',
        description: getJobErrorMessage(error, 'Please check your connection and try again.'),
        variant: 'destructive',
      });
    };

    if (job) {
      updateJob.mutate({ id: job.id, data: createPayload }, { onSuccess, onError });
    } else {
      createJob.mutate({ data: createPayload }, { onSuccess, onError });
    }
  };

  const isSaving = createJob.isPending || updateJob.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-[28px] border-[#cbd9e7] bg-[#fdfdfb] p-0">
        <DialogHeader className="border-b border-[#e5ebf2] bg-[#17344a] px-6 py-6 text-left text-[#f7fafc] sm:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#f3c56e]">Community opportunity</p>
          <DialogTitle className="mt-2 font-display text-2xl font-medium tracking-[-0.035em] text-[#f7fafc]">
            {job ? 'Edit this posting' : 'Start a new posting'}
          </DialogTitle>
          <DialogDescription className="max-w-xl text-sm leading-6 text-[#c8d2d1]">
            Keep the details practical and welcoming. New postings begin as drafts so you can review everything before it reaches members.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7" data-testid="form-job-posting">
            <section className="space-y-4" data-testid="section-job-basics">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">01 / The role</p>
                <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Start with the essentials</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job title</FormLabel>
                    <FormControl><Input {...field} placeholder="Senior Program Manager" data-testid="input-job-title" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="company" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company or organization</FormLabel>
                    <FormControl><Input {...field} placeholder="The Civic Studio" data-testid="input-job-company" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="location" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <FormControl><Input {...field} placeholder="Washington, DC or remote" data-testid="input-job-location" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job type</FormLabel>
                    <FormControl><Input {...field} placeholder="Full-time" data-testid="input-job-type" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>About the role</FormLabel>
                  <FormControl><Textarea {...field} rows={5} placeholder="Give members a clear sense of the work, the context, and why this role matters." className="resize-y bg-white" data-testid="textarea-job-description" /></FormControl>
                  <FormDescription>Write for a thoughtful first read. Up to 2,000 characters.</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <ListEditor control={form.control} name="responsibilities" label="Responsibilities" description="The work this person will own." addLabel="Add responsibility" testId="responsibilities" />
              <ListEditor control={form.control} name="qualifications" label="Qualifications" description="The experience or perspective that will help." addLabel="Add qualification" testId="qualifications" />
            </div>
            <ListEditor control={form.control} name="tags" label="Focus areas" description="Short labels members can scan in the job board." addLabel="Add focus area" testId="tags" />

            <section className="space-y-4 border-t border-[#e5ebf2] pt-6" data-testid="section-job-links">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">02 / Next steps</p>
                <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Help people follow through</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField control={form.control} name="applicationUrl" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Application link</FormLabel>
                    <FormControl><Input {...field} type="url" placeholder="https://company.org/apply" className="bg-white" data-testid="input-job-application-url" /></FormControl>
                    <FormDescription>Use the official application path.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="communityNote" render={({ field }) => (
                <FormItem>
                  <FormLabel>Community note <span className="font-normal text-[#7895ad]">(optional)</span></FormLabel>
                  <FormControl><Textarea {...field} rows={3} placeholder="Share a personal perspective or context that helps a member decide if this is worth exploring." className="resize-y bg-white" data-testid="textarea-job-community-note" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </section>

            <section className="space-y-4 border-t border-[#e5ebf2] pt-6" data-testid="section-community-contact">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">03 / A human connection</p>
                  <h3 className="mt-1 font-display text-xl font-medium text-[#17344a]">Add a community contact</h3>
                  <p className="mt-1 max-w-xl text-xs leading-5 text-[#668096]">Only authorized partners and administrators can add or edit these fields. They appear on the published detail page.</p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#496071]" data-testid="label-contact-toggle">
                  <input
                    type="checkbox"
                    checked={contactEnabled}
                    onChange={(event) => handleContactToggle(event.target.checked)}
                    className="h-4 w-4 rounded border-[#b8c9d8] accent-[#2756B4]"
                    data-testid="checkbox-community-contact"
                  />
                  Include contact
                </label>
              </div>
              {contactEnabled && (
                <div className="grid gap-4 rounded-2xl border border-[#d9e3ec] bg-[#f7fafc] p-4 sm:grid-cols-2" data-testid="contact-fields">
                  <FormField control={form.control} name="communityContact.email" render={({ field }) => (
                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input {...field} type="email" placeholder="maya@example.org" className="bg-white" data-testid="input-contact-email" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="communityContact.note" render={({ field }) => (
                    <FormItem className="sm:col-span-2"><FormLabel>Contact note</FormLabel><FormControl><Textarea {...field} rows={3} placeholder="I can share what the team is like and answer questions before you apply." className="resize-y bg-white" data-testid="textarea-contact-note" /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
              )}
            </section>

            <DialogFooter className="gap-2 border-t border-[#e5ebf2] pt-5 sm:gap-3">
              <Button type="button" variant="outline" className="rounded-full border-[#cbd9e7] bg-white" onClick={() => onOpenChange(false)} data-testid="button-cancel-job-form">Cancel</Button>
              <Button type="submit" disabled={isSaving} className="rounded-full bg-[#2756B4] px-5 font-bold text-white hover:bg-[#1e4799]" data-testid="button-save-job-draft">
                <Save className="h-4 w-4" />
                {isSaving ? 'Saving draft…' : 'Save as draft'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}