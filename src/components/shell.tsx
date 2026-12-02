import { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { 
  LayoutDashboard, 
  Users, 
  CalendarDays, 
  Briefcase, 
  LogOut, 
  Menu,
  X,
  Bookmark,
  ClipboardList,
} from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { useAuth } from '../authentication/auth-context';
import { useGetProfile, useListRegistrations } from '../api-client';
import { brandingConfig, resolveBrandAsset } from '../branding/branding';
import { resolveFullName } from '../lib/profile-name';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
  { icon: Users, label: 'Directory', href: '/directory' },
  { icon: CalendarDays, label: 'Events', href: '/events' },
  { icon: Briefcase, label: 'Jobs', href: '/jobs' },
  { icon: Bookmark, label: 'Saved', href: '/jobs/saved' },
];

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const profileQuery = useGetProfile({
    query: {
      enabled: Boolean(user),
      retry: false,
    },
  });
  const displayName = resolveFullName(
    profileQuery.data?.name,
    user?.firstName,
    user?.lastName,
    user?.userType === 'INTERNAL' ? 'Team member' : 'Member',
  );
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const canReviewApplications = user?.userType === 'INTERNAL'
    && ['SUPER_ADMIN', 'ADMIN', 'REVIEWER'].includes(user.applicationRole ?? '');
  const canManageOpportunities = user?.userType === 'INTERNAL'
    && ['SUPER_ADMIN', 'ADMIN'].includes(user.applicationRole ?? '');
  const canBrowseDirectory = user?.userType === 'EXTERNAL'
    ? user.approvalStatus === 'APPROVED' && user.registrationComplete && user.isActive
    : ['SUPER_ADMIN', 'ADMIN', 'SUPPORT'].includes(user?.applicationRole ?? '');
  const pendingApplications = useListRegistrations(
    { status: 'PENDING' },
    {
      query: {
        enabled: canReviewApplications,
        staleTime: 15_000,
        refetchInterval: canReviewApplications ? 60_000 : false,
      },
    },
  );
  const applicationNavItem = { icon: ClipboardList, label: 'Applications', href: '/admin/registrations' };
  const opportunitiesNavItem = { icon: Briefcase, label: 'Manage opportunities', href: '/admin/opportunities' };
  const visibleNavItems = [
    navItems[0],
    ...(canReviewApplications ? [applicationNavItem] : []),
    ...(canBrowseDirectory ? [navItems[1]] : []),
    navItems[2],
    ...(canManageOpportunities ? [opportunitiesNavItem] : []),
    ...navItems.slice(3),
  ];

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      setSignOutFailed(true);
    }
  };

  const NavLinks = () => (
    <>
      {visibleNavItems.map((item) => (
        <Link
          key={item.href} 
          href={item.href}
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200",
            (location === item.href
              || (item.href === '/jobs' && location.startsWith('/jobs/') && location !== '/jobs/saved'))
              ? "bg-primary/10 text-primary" 
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
          data-testid={item.href === '/admin/opportunities' ? 'link-nav-manage-opportunities' : undefined}
          aria-current={location === item.href
            || (item.href === '/jobs' && location.startsWith('/jobs/') && location !== '/jobs/saved')
            ? 'page'
            : undefined}
        >
          <item.icon className="w-5 h-5" />
          <span className="relative">
            {item.label}
            {item.href === '/admin/registrations' && (pendingApplications.data?.length ?? 0) > 0 && (
              <span
                aria-label={`${pendingApplications.data?.length} pending applications`}
                title={`${pendingApplications.data?.length} pending applications`}
                className="absolute -right-3 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-none text-white"
              >
                {(pendingApplications.data?.length ?? 0) > 9 ? '9+' : pendingApplications.data?.length}
              </span>
            )}
          </span>
        </Link>
      ))}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between border-b bg-card px-4 py-3 sticky top-0 z-40">
        <Link href="/dashboard" className="flex items-center">
          <img src={resolveBrandAsset(brandingConfig.logoPath)} alt={brandingConfig.organizationName} className="h-7 w-auto max-w-[170px] object-contain object-left" />
        </Link>
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </Button>
      </div>

      {/* Desktop Top Navigation */}
      <header className="hidden md:flex h-[76px] items-center justify-between border-b bg-card px-8 sticky top-0 z-40">
        <Link href="/dashboard" className="flex shrink-0 items-center">
          <img src={resolveBrandAsset(brandingConfig.logoPath)} alt={brandingConfig.organizationName} className="h-9 w-auto max-w-[210px] object-contain object-left" />
        </Link>
        <nav className="flex items-center gap-1.5">
          <NavLinks />
        </nav>
        <div className="flex items-center gap-4">
          <Link href="/profile" className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-secondary transition-colors">
            <Avatar className="h-9 w-9 border border-border">
              <AvatarFallback className="bg-primary/10 text-primary text-sm">
                {initials || 'M'}
              </AvatarFallback>
            </Avatar>
            <div className="hidden lg:flex flex-col min-w-0">
              <span className="text-sm font-medium truncate max-w-[120px]" data-testid="text-header-user-name">{displayName}</span>
              <span className="text-xs text-muted-foreground">{user?.applicationRole || 'Profile'}</span>
            </div>
          </Link>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => void handleSignOut()}>
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-[65px] bg-background z-30 p-4 flex flex-col gap-2">
          <NavLinks />
          <div className="mt-auto border-t pt-4">
            <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary transition-colors mb-2">
              <Avatar className="w-10 h-10 border border-border">
                <AvatarFallback className="bg-primary/10 text-primary">
                  {initials || 'M'}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium truncate">{displayName}</span>
                <span className="text-xs text-muted-foreground">View profile</span>
              </div>
            </Link>
            <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => void handleSignOut()}>
              <LogOut className="w-4 h-4 mr-3" />
              Sign Out
            </Button>
            {signOutFailed && <p role="alert" className="mt-2 text-xs text-destructive">Could not sign out. Try again.</p>}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 p-4 md:p-8 max-w-[1440px] mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  );
}