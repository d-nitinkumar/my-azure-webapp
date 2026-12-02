import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit2, LoaderCircle, Trash2 } from "lucide-react";
import { deleteEvent, getListEventsQueryKey, type Event, updateEvent } from "../api-client";
import { useToast } from "../hooks/use-toast";
import { Button } from "./ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { EventFormDialog } from "./event-form-dialog";

export function EventManagementActions({ event }: { event: Event }) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const toggleRegistration = useMutation({
    mutationFn: () => updateEvent(event.id, { registrationEnabled: !event.registrationEnabled }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
      toast({
        title: event.registrationEnabled ? "Registration disabled" : "Registration enabled",
        description: event.registrationEnabled
          ? "Members can no longer register for this event."
          : "Members can register for this event again.",
      });
    },
    onError: () => toast({
      title: "Could not change registration",
      description: "Please try again.",
      variant: "destructive",
    }),
  });
  const removeEvent = useMutation({
    mutationFn: () => deleteEvent(event.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
      setConfirmingDelete(false);
      toast({ title: "Event deleted", description: "The event and its registrations were removed." });
    },
    onError: () => toast({
      title: "Could not delete event",
      description: "Please try again.",
      variant: "destructive",
    }),
  });

  return (
    <>
      <div className="flex flex-col gap-1.5 sm:min-w-[176px]" aria-label={`Manage ${event.title}`}>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="justify-center text-xs"
          onClick={() => toggleRegistration.mutate()}
          disabled={toggleRegistration.isPending || removeEvent.isPending}
          data-testid={`button-toggle-registration-${event.id}`}
        >
          {toggleRegistration.isPending ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
          {event.registrationEnabled ? "Disable registration" : "Enable registration"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="justify-center text-xs"
          onClick={() => setEditing(true)}
          disabled={removeEvent.isPending}
          data-testid={`button-edit-event-${event.id}`}
        >
          <Edit2 className="mr-1.5 h-3.5 w-3.5" />
          Update event
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="justify-center border-destructive/30 text-destructive hover:bg-destructive/5"
          onClick={() => setConfirmingDelete(true)}
          disabled={removeEvent.isPending}
          data-testid={`button-delete-event-${event.id}`}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Delete event
        </Button>
      </div>

      <EventFormDialog open={editing} onOpenChange={setEditing} event={event} />
      <AlertDialog open={confirmingDelete} onOpenChange={(open) => {
        if (!removeEvent.isPending) setConfirmingDelete(open);
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes “{event.title}” and the registrations associated with it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeEvent.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removeEvent.isPending}
              onClick={(clickEvent) => {
                clickEvent.preventDefault();
                removeEvent.mutate();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid={`button-confirm-delete-event-${event.id}`}
            >
              {removeEvent.isPending ? "Deleting…" : "Delete event"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
