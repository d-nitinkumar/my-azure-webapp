import { useGetProfile, useListEvents, useListJobs } from '../api-client';
import { Link } from 'wouter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { ArrowRight, MapPin, Calendar, Briefcase, ChevronRight, UserCircle, Globe } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { format } from 'date-fns';
import { useAuth } from '../authentication/auth-context';
import { resolveFullName } from '../lib/profile-name';

const staffDashboardLinks: Record<string, { title: string; description: string; href: string; icon: typeof UserCircle }[]> = {
  SUPER_ADMIN: [
    { title: 'Profile', description: 'View your account details.', href: '/profile', icon: UserCircle },
    { title: 'Directory', description: 'Browse the member directory.', href: '/directory', icon: Globe },
    { title: 'Events', description: 'View community events.', href: '/events', icon: Calendar },
    { title: 'Jobs', description: 'Browse community opportunities.', href: '/jobs', icon: Briefcase },
  ],
  ADMIN: [
    { title: 'Profile', description: 'View your account details.', href: '/profile', icon: UserCircle },
    { title: 'Directory', description: 'Browse the member directory.', href: '/directory', icon: Globe },
    { title: 'Events', description: 'View community events.', href: '/events', icon: Calendar },
    { title: 'Jobs', description: 'Browse community opportunities.', href: '/jobs', icon: Briefcase },
  ],
  OPERATOR: [
    { title: 'Profile', description: 'View your account details.', href: '/profile', icon: UserCircle },
    { title: 'Events', description: 'View community events.', href: '/events', icon: Calendar },
  ],
  REVIEWER: [
    { title: 'Profile', description: 'View your account details.', href: '/profile', icon: UserCircle },
  ],
  SUPPORT: [
    { title: 'Profile', description: 'View your account details.', href: '/profile', icon: UserCircle },
    { title: 'Directory', description: 'Browse the member directory.', href: '/directory', icon: Globe },
  ],
};

function StaffDashboardPage() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useGetProfile({
    query: { enabled: Boolean(user) },
  });
  const displayName = resolveFullName(
    profile?.name,
    user?.firstName,
    user?.lastName,
    'Team member',
  );
  const links = staffDashboardLinks[user?.applicationRole ?? ''] ?? staffDashboardLinks.REVIEWER;

  if (profileLoading) {
    return <div className="h-12 w-64 animate-pulse rounded-lg bg-secondary" />;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Staff workspace</p>
        <h1 className="text-4xl font-display font-medium tracking-tight" data-testid="text-dashboard-greeting">Welcome back, {displayName}.</h1>
        <p className="text-muted-foreground text-lg">Choose a workspace to continue.</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Available workspaces">
        {links.map(({ title, description, href, icon: Icon }) => (
          <Link href={href} key={href} className="block">
            <Card className="h-full border-none shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-4 p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-6 w-6" /></span>
                <span>
                  <span className="block font-display text-lg font-medium">{title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{description}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>
    </div>
  );
}

function MemberDashboardPage() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useGetProfile({
    query: { enabled: Boolean(user) },
  });
  const { data: events, isLoading: eventsLoading } = useListEvents();
  const { data: jobs, isLoading: jobsLoading } = useListJobs();

  if (profileLoading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-12 w-64 bg-secondary rounded-lg" />
        <div className="grid md:grid-cols-3 gap-6">
          <div className="h-64 bg-secondary rounded-2xl md:col-span-2" />
          <div className="h-64 bg-secondary rounded-2xl" />
        </div>
      </div>
    );
  }

  const upcomingEvents = events?.slice(0, 3) || [];
  const recentJobs = jobs?.items.slice(0, 3) || [];
  const displayName = resolveFullName(
    profile?.name,
    user?.firstName,
    user?.lastName,
    'Scholar',
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-display font-medium tracking-tight" data-testid="text-dashboard-greeting">
          Welcome back, {displayName}.
        </h1>
        <p className="text-muted-foreground text-lg">
          Here's what's happening in your community today.
        </p>
      </header>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Quick Actions */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="border-none shadow-sm bg-primary/5 hover:bg-primary/10 transition-colors">
              <CardContent className="p-6">
                <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center text-primary mb-4">
                  <UserCircle className="w-6 h-6" />
                </div>
                <h3 className="font-display font-medium text-lg mb-1">Complete your profile</h3>
                <p className="text-sm text-muted-foreground mb-4">Help other scholars find and connect with you.</p>
                <Link href="/profile" className="text-primary font-medium text-sm flex items-center gap-1 group">
                  Update profile <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </CardContent>
            </Card>
            
            <Card className="border-none shadow-sm bg-secondary hover:bg-secondary/80 transition-colors">
              <CardContent className="p-6">
                <div className="w-12 h-12 rounded-xl bg-background flex items-center justify-center text-foreground mb-4">
                  <Briefcase className="w-6 h-6" />
                </div>
                <h3 className="font-display font-medium text-lg mb-1">Explore opportunities</h3>
                <p className="text-sm text-muted-foreground mb-4">New roles posted by alumni and partners.</p>
                <Link href="/jobs" className="text-foreground font-medium text-sm flex items-center gap-1 group">
                  View job board <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Recent Jobs */}
          <div>
            <div className="flex items-center justify-between gap-4 mb-4 md:mb-5">
              <h2 className="text-2xl font-display font-medium">Recent Opportunities</h2>
              <Link href="/jobs" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground h-9 px-3 text-muted-foreground">
                  View all <ChevronRight className="w-4 h-4 ml-1" />
              </Link>
            </div>
            
            <div className="space-y-3">
              {jobsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-24 bg-secondary rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : recentJobs.length > 0 ? (
                recentJobs.map(job => (
                  <Link href={`/jobs/${job.id}`} key={job.id} className="block">
                    <Card className="border-none shadow-sm hover:shadow-md transition-shadow cursor-pointer group">
                      <CardContent className="p-4 md:p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center font-display font-bold text-muted-foreground shrink-0">
                          {job.logo || job.company.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-foreground truncate group-hover:text-primary transition-colors">{job.title}</h4>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground mt-1">
                            <span className="truncate">{job.company}</span>
                            <span className="flex items-center gap-1 shrink-0"><MapPin className="w-3 h-3" /> {job.location}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))
              ) : (
                <div className="text-center p-8 bg-secondary/50 rounded-xl text-muted-foreground">
                  No recent opportunities.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar / Events */}
        <div className="space-y-8">
          <Card className="border-none shadow-sm bg-card overflow-hidden">
            <CardHeader className="bg-primary/5 pb-6 border-b border-primary/10">
              <CardTitle className="font-display text-xl">Upcoming Events</CardTitle>
              <CardDescription>Join your community</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {eventsLoading ? (
                <div className="p-6 space-y-4">
                  {[1, 2].map(i => (
                    <div key={i} className="h-16 bg-secondary rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : upcomingEvents.length > 0 ? (
                <div className="divide-y divide-border">
                  {upcomingEvents.map(event => (
                    <Link href={`/events`} key={event.id} className="block p-5 hover:bg-secondary/50 transition-colors group">
                      <div className="flex gap-4">
                        <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary shrink-0">
                          <span className="text-xs font-semibold uppercase">{format(new Date(event.date), 'MMM')}</span>
                          <span className="text-lg font-display font-bold leading-none">{format(new Date(event.date), 'd')}</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-sm line-clamp-2 group-hover:text-primary transition-colors mb-1">
                            {event.title}
                          </h4>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            {event.isVirtual ? <Globe className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                            {event.isVirtual ? 'Virtual' : event.location}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center p-6 text-sm text-muted-foreground">
                  No upcoming events right now.
                </div>
              )}
              <div className="p-4 border-t border-border bg-secondary/30">
                <Link href="/events" className="inline-flex items-center justify-center rounded-md text-xs font-medium transition-colors border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 w-full">
                  See all events
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Profile Card Summary */}
          <Card className="border-none shadow-sm">
            <CardContent className="p-6 flex flex-col items-center text-center">
              <Avatar className="w-20 h-20 mb-4 border-4 border-background shadow-sm">
                <AvatarImage src={profile?.avatarUrl || ''} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {profile?.name?.charAt(0) || 'U'}
                </AvatarFallback>
              </Avatar>
              <h3 className="font-display font-medium text-lg">{profile?.name}</h3>
              <p className="text-sm text-muted-foreground mb-4">{profile?.role}</p>
              
              <Link href="/profile" className="inline-flex items-center justify-center rounded-full text-sm font-medium transition-colors bg-secondary text-secondary-foreground hover:bg-secondary/80 h-9 px-4 py-2 w-full">
                View Profile
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  return user?.userType === 'INTERNAL' ? <StaffDashboardPage /> : <MemberDashboardPage />;
}