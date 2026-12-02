import { useEffect, useState } from "react";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { z } from "zod";
import {
  getListEventsQueryKey,
  type Event,
  type EventCreateRequest,
  type EventUpdateRequest,
  updateEvent,
  useCreateEvent,
} from "../api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "./ui/form";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { useToast } from "../hooks/use-toast";
import { ApiError } from "../api-client/custom-fetch";
import {
  getCurrentEventDate,
  isValid24HourTime,
  normalizeLegacyEventTime,
  validateEventSchedule,
} from "../lib/event-schedule";

const calendarDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(value: string) {
  const match = calendarDatePattern.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  const day = Number(dayText);
  const date = new Date(year, month, day);
  return date.getFullYear() === year
    && date.getMonth() === month
    && date.getDate() === day;
}

const eventFormSchema = z.object({
  title: z.string().trim().min(1, "Enter an event name.").max(240),
  type: z.string().trim().min(1, "Enter an event type.").max(100),
  date: z.string().refine(isValidCalendarDate, "Choose a valid event date."),
  time: z.string()
    .trim()
    .min(1, "Enter an event time.")
    .refine(isValid24HourTime, "Use 24-hour time in HH:mm format (for example, 18:30)."),
  location: z.string().trim().min(1, "Enter a location.").max(240),
  isVirtual: z.boolean(),
  description: z.string().trim().min(1, "Enter an event description."),
});

type EventFormValues = z.infer<typeof eventFormSchema>;
type EventFormField = keyof EventFormValues;
type ServerValidationIssue = { field: EventFormField; message: string };

const eventFormFields = new Set<EventFormField>([
  "title",
  "type",
  "date",
  "time",
  "location",
  "isVirtual",
  "description",
]);

const eventFormResolver: Resolver<EventFormValues> = async (values) => {
  const result = await eventFormSchema.safeParseAsync(values);
  if (result.success) {
    return { values: result.data, errors: {} };
  }

  const errors = result.error.issues.reduce<FieldErrors<EventFormValues>>(
    (fieldErrors, issue) => {
      const field = issue.path[0];
      if (
        typeof field === "string"
        && eventFormFields.has(field as EventFormField)
        && !fieldErrors[field as EventFormField]
      ) {
        fieldErrors[field as EventFormField] = {
          type: issue.code,
          message: issue.message,
        };
      }
      return fieldErrors;
    },
    {},
  );

  return { values: {}, errors };
};

function getServerValidationIssues(error: unknown): ServerValidationIssue[] {
  if (!(error instanceof ApiError)) return [];

  const data = error.data;
  if (!data || typeof data !== "object") return [];

  const body = data as Record<string, unknown>;
  let rawIssues = body.issues;
  if (!Array.isArray(rawIssues) && typeof body.error === "string") {
    try {
      const parsed = JSON.parse(body.error) as unknown;
      rawIssues = Array.isArray(parsed) ? parsed : undefined;
    } catch {
      rawIssues = undefined;
    }
  }
  if (!Array.isArray(rawIssues)) return [];

  return rawIssues.flatMap((rawIssue): ServerValidationIssue[] => {
    if (!rawIssue || typeof rawIssue !== "object") return [];
    const issue = rawIssue as Record<string, unknown>;
    const path = Array.isArray(issue.path) ? issue.path : [];
    const rawField = typeof issue.field === "string" ? issue.field : path[0];
    const message = typeof issue.message === "string" ? issue.message.trim() : "";
    if (
      typeof rawField !== "string"
      || !eventFormFields.has(rawField as EventFormField)
      || !message
    ) return [];

    return [{ field: rawField as EventFormField, message }];
  });
}

const defaultValues: EventFormValues = {
  title: "",
  type: "Community",
  date: "",
  time: "",
  location: "",
  isVirtual: false,
  description: "",
};

export function EventFormDialog({
  open,
  onOpenChange,
  event = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Event | null;
}) {
  const form = useForm<EventFormValues>({
    resolver: eventFormResolver,
    defaultValues,
  });
  const createMutation = useCreateEvent();
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: EventUpdateRequest }) => updateEvent(id, data),
  });
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [formErrorMessage, setFormErrorMessage] = useState("");
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) return;
    setFormErrorMessage("");
    form.reset(event ? {
      title: event.title,
      type: event.type,
      date: event.date,
      time: normalizeLegacyEventTime(event.time) ?? "",
      location: event.location,
      isVirtual: event.isVirtual,
      description: event.description,
    } : defaultValues);
  }, [event, form, open]);

  const closeDialog = (nextOpen: boolean) => {
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
    if (!nextOpen) {
      form.reset(defaultValues);
      setFormErrorMessage("");
    }
  };

  const onSubmit = (values: EventFormValues) => {
    setFormErrorMessage("");
    const normalizedExistingTime = event ? normalizeLegacyEventTime(event.time) : null;
    const scheduleChanged = !event
      || values.date !== event.date
      || values.time !== (normalizedExistingTime ?? event.time);
    if (scheduleChanged) {
      const scheduleIssues = validateEventSchedule(values.date, values.time);
      if (scheduleIssues.length > 0) {
        scheduleIssues.forEach(({ field, message }) => {
          form.setError(field, { type: "validate", message });
        });
        setFormErrorMessage("Choose a future event date and time before saving.");
        return;
      }
    }

    const onSuccess = async () => {
      await queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
      toast({
        title: event ? "Event updated" : "Event created",
        description: event ? "Your changes have been saved." : "The event is now on the Events list.",
      });
      form.reset(defaultValues);
      setFormErrorMessage("");
      onOpenChange(false);
    };
    const onError = (error: unknown) => {
      const issues = getServerValidationIssues(error);
      if (issues.length > 0) {
        issues.forEach(({ field, message }) => {
          form.setError(field, { type: "server", message });
        });
        setFormErrorMessage("Please review the highlighted event details.");
        return;
      }
      setFormErrorMessage(
        event
          ? "The event could not be updated. Please try again."
          : "The event could not be created. Please try again.",
      );
    };

    if (event) {
      const data: EventUpdateRequest = values;
      updateMutation.mutate({ id: event.id, data }, { onSuccess, onError });
      return;
    }

    const data: EventCreateRequest = values;
    createMutation.mutate({ data }, { onSuccess, onError });
  };
  const onInvalidSubmit = () => {
    setFormErrorMessage("Complete the required fields highlighted below.");
  };

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogContent
        data-testid={event ? "dialog-update-event" : "dialog-create-event"}
        className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-[24px] border-[#cbd9e7] bg-[#fdfdfb]"
      >
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl font-medium tracking-[-0.03em] text-[#17344a]">
            {event ? "Update event" : "Host an Event"}
          </DialogTitle>
          <DialogDescription>
            {event
              ? "Edit the event details shown to the community."
              : "Add the event details. It will appear in the community Events list after it is created."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit, onInvalidSubmit)}
            onChange={() => setFormErrorMessage("")}
            noValidate
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Event name</FormLabel>
                    <FormControl><Input {...field} autoFocus maxLength={240} data-testid="input-event-title" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Event type</FormLabel>
                    <FormControl><Input {...field} maxLength={100} placeholder="Community, Workshop, Networking" data-testid="input-event-type" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl><Input {...field} type="date" min={!event ? getCurrentEventDate() : undefined} data-testid="input-event-date" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Time</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={5}
                        placeholder="HH:mm (24-hour)"
                        data-testid="input-event-time"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <FormControl><Input {...field} maxLength={240} placeholder="Community Center or Online" data-testid="input-event-location" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isVirtual"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-3 self-end rounded-lg border border-[#dbe4ec] px-3 py-2.5">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} data-testid="checkbox-event-virtual" />
                    </FormControl>
                    <FormLabel className="cursor-pointer">This is a virtual event</FormLabel>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={4} className="resize-y" data-testid="textarea-event-description" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {formErrorMessage && (
              <p role="alert" data-testid="status-event-form-error" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
                {formErrorMessage}
              </p>
            )}

            <DialogFooter className="gap-2 border-t border-[#e5ebf2] pt-4 sm:gap-3">
              <Button type="button" variant="outline" onClick={() => closeDialog(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit-event">
                {isPending ? "Saving…" : event ? "Save changes" : "Create event"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
