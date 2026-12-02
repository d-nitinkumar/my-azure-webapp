import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getListEventsQueryKey, registerForEvent, type Event, type ListEventsParams, useListEvents } from '../api-client';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Globe2, LoaderCircle, MapPin, Plus, Search, UsersRound, X } from 'lucide-react';
import { useAuth } from '../authentication/auth-context';
import { EventFormDialog } from '../components/event-form-dialog';
import { EventManagementActions } from '../components/event-management-actions';
import { useToast } from '../hooks/use-toast';

type ViewMode = 'list' | 'calendar';
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const accentColors: Record<string, string> = { coral: '#e77a5e', blue: '#3d73c9', gold: '#d4a945', green: '#4a9b68', violet: '#8064c5' };

function parseEventDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  const day = Number(dayText);
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month
    || date.getDate() !== day
  ) return null;
  return date;
}

function getMonth(event: { date: string }) {
  return parseEventDate(event.date)?.getMonth() ?? -1;
}

function getDay(event: { date: string }) {
  return parseEventDate(event.date)?.getDate() ?? -1;
}

function getYear(event: { date: string }) {
  return parseEventDate(event.date)?.getFullYear() ?? -1;
}

function getDateLabels(value: string) {
  const date = parseEventDate(value);
  if (!date) {
    return { month: 'Date', day: 'Unavailable', weekday: 'Date unavailable' };
  }
  return {
    month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date),
    day: String(date.getDate()),
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date),
  };
}

function EventMeta({ event, showRegistrationCount = false }: { event: Event; showRegistrationCount?: boolean }) {
  const count = showRegistrationCount ? event.registrationCount : event.attendees;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{event.time}</span>
      <span className="inline-flex items-center gap-1.5">{event.isVirtual ? <Globe2 className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}{event.location}</span>
      {count !== undefined && count !== null && <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1" data-testid={showRegistrationCount ? `event-registration-count-${event.id}` : `event-attendee-count-${event.id}`}><UsersRound className="h-3.5 w-3.5" />{count} {showRegistrationCount ? 'registrations' : 'attending'}</span>}
    </div>
  );
}

function RegisterButton({ registered, onClick, compact = false, registrationEnabled = true, pending = false, eventId }: { registered: boolean; onClick: () => void; compact?: boolean; registrationEnabled?: boolean; pending?: boolean; eventId: string }) {
  return <button type="button" onClick={onClick} disabled={!registrationEnabled || registered || pending} aria-pressed={registered} data-testid={`button-register-event-${eventId}`} className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground disabled:shadow-none ${compact ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'} ${registered ? 'border border-[#b9d5c5] bg-[#eef8f1] text-[#2f704d] hover:bg-[#e4f4e9]' : 'bg-primary text-primary-foreground shadow-sm hover:opacity-90'}`}>{pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : registrationEnabled && registered ? <Check className="h-3.5 w-3.5" /> : null}{!registrationEnabled ? 'Registration closed' : registered ? 'Registered' : pending ? 'Registering…' : 'Register'}</button>;
}

function MonthCalendar({ events, month, year, selectedDay, onSelectDay }: { events: Event[]; month: number; year: number; selectedDay: number; onSelectDay: (day: number) => void }) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstDay + daysInMonth) / 7) * 7 }, (_, index) => {
    const day = index - firstDay + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  return <div className="overflow-hidden rounded-2xl border border-border bg-card">
    <div className="grid grid-cols-7 border-b border-border bg-secondary/60">{weekdays.map((day) => <div key={day} className="px-1 py-3 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground sm:px-3">{day}</div>)}</div>
    <div className="grid grid-cols-7">{cells.map((day, index) => {
      const dayEvents = day ? events.filter((event) => getYear(event) === year && getMonth(event) === month && getDay(event) === day) : [];
      const selected = day === selectedDay;
      return <button key={`${day}-${index}`} type="button" disabled={!day} onClick={() => day && onSelectDay(day)} aria-label={day ? `${monthNames[month]} ${day}, ${dayEvents.length} events` : undefined} className={`relative min-h-[80px] border-b border-r border-border p-2 text-left transition-colors sm:min-h-[108px] sm:p-3 ${day ? 'bg-card hover:bg-secondary/50' : 'cursor-default bg-secondary/20'} ${selected ? 'bg-primary/5 ring-2 ring-inset ring-primary' : ''}`}>
         {day && <><span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${selected ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{day}</span><div className="mt-2 space-y-1">{dayEvents.map((event) => <span key={event.id} className="flex items-center gap-1.5 text-[10px] font-semibold leading-tight text-foreground sm:text-[11px]"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: (event.accent && accentColors[event.accent]) || event.accent }} /><span className="hidden truncate sm:block">{event.title}</span></span>)}</div></>}
      </button>;
    })}</div>
  </div>;
}

export default function EventsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [view, setView] = useState<ViewMode>('list');
  const [showPastEvents, setShowPastEvents] = useState(false);
  const [search, setSearch] = useState('');
  const [dateFromDraft, setDateFromDraft] = useState('');
  const [dateToDraft, setDateToDraft] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dateRangeError, setDateRangeError] = useState('');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [registered, setRegistered] = useState<Set<string>>(new Set());
  const registerMutation = useMutation({
    mutationFn: (eventId: string) => registerForEvent(eventId),
    onSuccess: async (confirmation) => {
      setRegistered((current) => new Set(current).add(confirmation.eventId));
      await queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
      toast({
        title: 'Registration confirmed',
        description: confirmation.message,
      });
    },
    onError: async (error, eventId) => {
      const message = error instanceof Error ? error.message : 'Please try again.';
      if (/already registered/i.test(message)) {
        setRegistered((current) => new Set(current).add(eventId));
        await queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
        toast({
          title: 'Already registered',
          description: 'Your registration for this event is already saved.',
        });
        return;
      }
      toast({
        title: 'Could not register',
        description: message,
        variant: 'destructive',
      });
    },
  });
  const eventQueryParams = useMemo(() => {
    const params: ListEventsParams = {};
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    return Object.keys(params).length ? params : undefined;
  }, [dateFrom, dateTo]);
  const { data: events, isLoading } = useListEvents(eventQueryParams);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const [calendarMonth, setCalendarMonth] = useState(today.getMonth());
  const [calendarYear, setCalendarYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const canHostEvents = user?.userType === 'INTERNAL'
    && ['SUPER_ADMIN', 'ADMIN', 'OPERATOR'].includes(user.applicationRole ?? '');
  const isInternalMember = user?.userType === 'INTERNAL';
  const isExternalMember = user?.userType === 'EXTERNAL';
  const applyDateRange = () => {
    if (dateFromDraft && dateToDraft && dateFromDraft > dateToDraft) {
      setDateRangeError('The end date must be on or after the start date.');
      return;
    }
    setDateRangeError('');
    setDateFrom(dateFromDraft);
    setDateTo(dateToDraft);
    setShowPastEvents(false);
  };
  const clearDateRange = () => {
    setDateFromDraft('');
    setDateToDraft('');
    setDateFrom('');
    setDateTo('');
    setDateRangeError('');
  };
  const eventList = useMemo(() => {
    const source = (events || []).map((event) => ({
      ...event,
      accent: event.accent ?? 'blue',
    }));
    const term = search.trim().toLowerCase();
    return source.filter((event) => {
      const eventDate = parseEventDate(event.date)?.getTime();
      const isPast = eventDate !== undefined && eventDate < todayStart;
      const matchesTimePeriod = !showPastEvents || isPast;
      const matchesSearch = !term || [event.title, event.type, event.description, event.location]
        .some((value) => value?.toLowerCase().includes(term));
      return matchesTimePeriod && matchesSearch;
    });
  }, [events, search, showPastEvents, todayStart]);
  const selectedEvents = useMemo(() => eventList.filter((event) => getYear(event) === calendarYear && getMonth(event) === calendarMonth && getDay(event) === selectedDay), [eventList, calendarYear, calendarMonth, selectedDay]);
  const groupedEvents = useMemo(() => eventList.reduce<Record<string, Event[]>>((groups, event) => {
    const date = parseEventDate(event.date);
    const label = date ? `${monthNames[date.getMonth()]} ${date.getFullYear()}` : 'Date unavailable';
    groups[label] = [...(groups[label] || []), event];
    return groups;
  }, {}), [eventList]);
  const changeMonth = (direction: number) => {
    const next = new Date(calendarYear, calendarMonth + direction, 1);
    const nextMonth = next.getMonth();
    const nextYear = next.getFullYear();
    setCalendarMonth(nextMonth);
    setCalendarYear(nextYear);
    const firstEvent = eventList.find((event) => getYear(event) === nextYear && getMonth(event) === nextMonth);
    setSelectedDay(firstEvent ? getDay(firstEvent) : 1);
  };

  return <main className="relative -m-6 min-h-[calc(100vh-76px)] overflow-hidden bg-[#f4f7fb] px-4 py-4 text-[#1c2c45] md:-m-10 md:px-8 md:py-6 lg:px-10">
    <div className="mx-auto max-w-[1440px]">
      <header className="mb-5 flex flex-col items-start justify-between gap-4 border-b border-[#cbd9e7] pb-5 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">JKCF member community</p><h1 className="font-display text-3xl font-medium tracking-tight">Events</h1><p className="mt-2 text-muted-foreground">Workshops, meetups, and community gatherings.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#cbd9e7] bg-card p-1" aria-label="Choose event view">
            <button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${view === 'list' ? 'bg-[#17344a] text-white shadow-sm' : 'text-muted-foreground hover:bg-secondary'}`}><CalendarDays className="h-3.5 w-3.5" /> List</button>
            <button type="button" onClick={() => setView('calendar')} aria-pressed={view === 'calendar'} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${view === 'calendar' ? 'bg-[#17344a] text-white shadow-sm' : 'text-muted-foreground hover:bg-secondary'}`}><CalendarDays className="h-3.5 w-3.5" /> Calendar</button>
          </div>
            <button
              type="button"
              onClick={() => {
                setShowPastEvents((showingPast) => !showingPast);
                setView('list');
              }}
              aria-pressed={showPastEvents}
              className={`rounded-full border px-4 py-2.5 text-xs font-bold transition-colors ${showPastEvents ? 'border-[#17344a] bg-[#17344a] text-white' : 'border-border bg-card text-muted-foreground hover:border-primary'}`}
            >
              {showPastEvents ? 'All Events' : 'Past Events'}
            </button>
          {canHostEvents && <button type="button" onClick={() => setCreateDialogOpen(true)} data-testid="button-host-event" className="inline-flex items-center gap-2 rounded-full bg-[#e3b84f] px-4 py-2.5 text-xs font-bold text-[#493815] hover:bg-[#d7a93e]"><Plus className="h-3.5 w-3.5" /> Host an Event</button>}
        </div>
      </header>

      <section className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#cbd9e7] bg-white p-3 shadow-[0_6px_20px_rgba(23,63,74,0.04)] lg:flex-row lg:items-center" aria-label="Filter events">
        <div className="relative min-w-0 flex-1 lg:w-[28%] lg:max-w-[360px] lg:flex-none">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7895ad]" />
          <label htmlFor="events-search" className="sr-only">Search events</label>
          <input id="events-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by event, type, description, or location" className="h-11 w-full rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] pl-10 pr-10 text-sm outline-none placeholder:text-[#7895ad] focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15" />
          {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#52708a] hover:bg-[#e4edf8]" aria-label="Clear event search"><X className="h-3.5 w-3.5" /></button>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 border-t border-[#e4ebf2] pt-3 sm:flex-row sm:items-center lg:border-0 lg:pt-0">
          <label htmlFor="events-date-from" className="grid min-w-0 flex-1 grid-cols-[42px_minmax(0,1fr)] items-center gap-2 text-xs font-semibold text-[#52708a]">
            <span>From</span>
            <input id="events-date-from" data-testid="input-event-date-from" type="date" value={dateFromDraft} max={dateToDraft || undefined} onChange={(event) => { setDateFromDraft(event.target.value); setDateRangeError(''); }} className="h-11 w-full min-w-0 rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] px-2 text-sm text-[#1c2c45] outline-none focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15" />
          </label>
          <label htmlFor="events-date-to" className="grid min-w-0 flex-1 grid-cols-[42px_minmax(0,1fr)] items-center gap-2 text-xs font-semibold text-[#52708a]">
            <span>To</span>
            <input id="events-date-to" data-testid="input-event-date-to" type="date" value={dateToDraft} min={dateFromDraft || undefined} onChange={(event) => { setDateToDraft(event.target.value); setDateRangeError(''); }} className="h-11 w-full min-w-0 rounded-xl border border-[#cbd9e7] bg-[#f4f7fb] px-2 text-sm text-[#1c2c45] outline-none focus:border-[#2756B4] focus:ring-2 focus:ring-[#2756B4]/15" />
          </label>
          <div className="flex items-center gap-2 sm:pb-0.5">
            <button type="button" data-testid="button-apply-event-date-range" onClick={applyDateRange} className="h-11 whitespace-nowrap rounded-xl bg-[#17344a] px-4 text-xs font-bold text-white hover:opacity-90">Apply dates</button>
            {(dateFrom || dateTo || dateFromDraft || dateToDraft) && <button type="button" data-testid="button-clear-event-date-range" onClick={clearDateRange} className="h-11 whitespace-nowrap rounded-xl border border-[#cbd9e7] bg-white px-3 text-xs font-semibold text-[#52708a] hover:bg-[#f4f7fb]">Clear</button>}
          </div>
        </div>
      </section>
      {(dateRangeError || dateFrom || dateTo) && <div className="mb-4 text-xs">
        {dateRangeError && <p role="alert" className="font-medium text-[#a64242]" data-testid="text-event-date-range-error">{dateRangeError}</p>}
        {(dateFrom || dateTo) && <p className="text-[#52708a]" aria-live="polite">
          {dateFrom && dateTo
            ? `Showing events from ${dateFrom} through ${dateTo}.`
            : dateFrom
              ? `Showing events from ${dateFrom} onward.`
              : `Showing events through ${dateTo}.`}
        </p>}
      </div>}

      {isLoading ? (
        <div className="mt-7 space-y-4">
          {[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-[22px] bg-secondary" />)}
        </div>
      ) : view === 'list' ? (
        <section className="mt-7 space-y-8" aria-label={showPastEvents ? 'Past events' : 'Events'}>
          {Object.entries(groupedEvents).length === 0 ? (
            <div
              className="rounded-2xl border border-dashed border-[#cbd9e7] bg-white px-6 py-12 text-center"
              data-testid={search.trim() ? 'status-event-search-empty' : 'status-events-empty'}
            >
              <CalendarDays className="mx-auto h-8 w-8 text-[#7895ad]" />
              <h2 className="mt-3 font-semibold">
                {search.trim()
                  ? 'No search results'
                  : showPastEvents
                    ? 'No past events found'
                    : 'No events available'}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {search.trim()
                  ? `No events match “${search.trim()}”. Try a different search.`
                  : showPastEvents
                    ? 'Past events will appear here.'
                    : dateFrom || dateTo
                      ? 'No events are scheduled in the selected date range.'
                      : 'Community events will appear here.'}
              </p>
            </div>
          ) : Object.entries(groupedEvents).map(([month, monthEvents]) => (
            <div key={month}>
              <div className="mb-3 flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{month}</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-3">
                {monthEvents.map((event) => {
                  const date = getDateLabels(event.date);
                  return (
                    <article key={event.id} className="group overflow-hidden rounded-[22px] border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
                      <div className="flex flex-col sm:flex-row">
                         <div className="flex shrink-0 items-center gap-3 px-5 py-4 text-white sm:w-[142px] sm:flex-col sm:justify-center sm:gap-0" style={{ backgroundColor: (event.accent && accentColors[event.accent]) || event.accent }}>
                          <span className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-90" data-testid={`event-month-${event.id}`}>{date.month}</span>
                          <span className="font-display text-4xl font-semibold leading-none sm:my-1" data-testid={`event-day-${event.id}`}>{date.day}</span>
                          <span className="text-xs opacity-90">{date.weekday}</span>
                        </div>
                         <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 px-5 py-5 sm:px-7 sm:py-6">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                            <div className="min-w-0">
                               <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{event.type}</span>
                              <h3 className="font-display text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{event.title}</h3>
                              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{event.description}</p>
                            </div>
                             <div className="flex flex-col items-stretch gap-2 lg:min-w-[176px]">
                               {isExternalMember && <RegisterButton
                                 registered={registered.has(event.id)}
                                 onClick={() => registerMutation.mutate(event.id)}
                                 registrationEnabled={event.registrationEnabled}
                                 pending={registerMutation.isPending && registerMutation.variables === event.id}
                                 eventId={event.id}
                               />}
                               {canHostEvents && <EventManagementActions event={event} />}
                             </div>
                          </div>
                          <EventMeta event={event} showRegistrationCount={isInternalMember} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      ) : (
        <section className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]" aria-label="Calendar view">
          <div className="rounded-[26px] border border-border bg-card p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Community calendar</p>
                <h3 className="mt-1 font-display text-2xl font-semibold">{monthNames[calendarMonth]} {calendarYear}</h3>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="rounded-full p-2 text-muted-foreground hover:bg-secondary"><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="rounded-full p-2 text-muted-foreground hover:bg-secondary"><ChevronRight className="h-5 w-5" /></button>
              </div>
            </div>
            <MonthCalendar events={eventList} month={calendarMonth} year={calendarYear} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
          </div>
          <aside className="space-y-5">
            <div className="rounded-[26px] bg-[#e8f0fa] p-5 sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{selectedEvents.length ? 'Selected day' : 'A quiet day'}</p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-[#183e75]">{monthNames[calendarMonth]} {selectedDay}, {calendarYear}</h3>
              {selectedEvents.length ? (
                <div className="mt-5 space-y-4">
                  {selectedEvents.map((event) => (
                    <div key={event.id} className="rounded-2xl bg-card p-4 shadow-sm">
                       <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: (event.accent && accentColors[event.accent]) || event.accent }}>{event.type}</span>
                      <h4 className="mt-1.5 font-display text-lg font-semibold leading-tight">{event.title}</h4>
                      <div className="mt-3 space-y-2 text-xs font-medium text-muted-foreground">
                        <div className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5" />{event.time}</div>
                        <div className="flex items-center gap-2">{event.isVirtual ? <Globe2 className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}{event.location}</div>
                      </div>
                       <div className="mt-4 flex items-start justify-between gap-3">
                         {isInternalMember && <span className="pt-2 text-xs font-semibold text-muted-foreground">{event.registrationCount ?? event.attendees ?? 0} registrations</span>}
                         <div className="flex flex-col items-end gap-2">
                           {isExternalMember && <RegisterButton compact registered={registered.has(event.id)} onClick={() => registerMutation.mutate(event.id)} registrationEnabled={event.registrationEnabled} pending={registerMutation.isPending && registerMutation.variables === event.id} eventId={event.id} />}
                           {canHostEvents && <EventManagementActions event={event} />}
                         </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">No event here yet. Pick a day with a colored dot to see what the community is planning.</p>
              )}
            </div>
            <div className="rounded-[26px] border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#c28e28]">Keep an eye out</p>
                  <h3 className="mt-1 font-display text-xl font-semibold">Coming up next</h3>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mt-4 divide-y divide-border">
                {eventList.map((event) => {
                  const date = getDateLabels(event.date);
                  const parsedDate = parseEventDate(event.date);
                  return (
                    <button
                      type="button"
                      key={event.id}
                      disabled={!parsedDate}
                      onClick={() => {
                        if (!parsedDate) return;
                        setCalendarMonth(parsedDate.getMonth());
                        setCalendarYear(parsedDate.getFullYear());
                        setSelectedDay(parsedDate.getDate());
                      }}
                      className="flex w-full items-center gap-3 py-3 text-left first:pt-0 last:pb-0 disabled:cursor-default"
                    >
                      <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-secondary text-primary">
                        <span className="text-[9px] font-bold uppercase">{date.month}</span>
                        <span className="font-display text-base font-semibold leading-none">{date.day}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{event.title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{event.time}</span>
                      </span>
                      <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </section>
      )}
      <EventFormDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
      <footer className="mt-8 flex flex-col gap-2 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span>Events are for JKCF scholars, alumni, and friends.</span><span className="inline-flex items-center gap-1.5 font-semibold"><UsersRound className="h-3.5 w-3.5" /> Come as you are.</span></footer>
    </div>
  </main>;
}