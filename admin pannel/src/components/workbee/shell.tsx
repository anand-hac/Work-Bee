import { useState, useEffect, useMemo, type ReactNode } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { Bell, Search, ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, Menu, X, Hexagon, ArrowUpRight, Shield, Plus, Radio, LogOut, HardHat, Users, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { navigation, searchPages } from '@/lib/workbee/config';
import { formatDateTime, formatBookingStatus, useAdmin } from '@/lib/workbee/store';
import { Brand } from './brand';
import { ConnectionAction, EmptyState } from './primitives';

export function WorkbeeShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { connected, session, data, signOut } = useAdmin();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [dialog, setDialog] = useState<'search' | 'notifications' | 'profile' | 'quick' | null>(null);
  const [query, setQuery] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    setDate(new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date()));
  }, []);
  useEffect(() => {
    setMobile(false);
    setDialog(null);
  }, [pathname]);

  const recordMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return [];
    const items: { key: string; title: string; subtitle: string; to: '/workers' | '/customers' | '/bookings'; kind: 'worker' | 'customer' | 'booking' }[] = [];
    for (const w of data.workers) {
      if (w.name.toLowerCase().includes(q) || w.profession.toLowerCase().includes(q) || w.city.toLowerCase().includes(q)) {
        items.push({ key: `w-${w.id}`, title: w.name, subtitle: `${w.profession} · ${w.city}`, to: '/workers', kind: 'worker' });
      }
    }
    for (const c of data.customers) {
      if (c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)) {
        items.push({ key: `c-${c.id}`, title: c.name, subtitle: c.email || 'Customer', to: '/customers', kind: 'customer' });
      }
    }
    for (const b of data.bookings) {
      if (b.code.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q) || b.workerName.toLowerCase().includes(q)) {
        items.push({ key: `b-${b.id}`, title: `${b.code} · ${b.title}`, subtitle: `${b.customerName} -> ${b.workerName} (${formatBookingStatus(b.status)})`, to: '/bookings', kind: 'booking' });
      }
    }
    return items.slice(0, 8);
  }, [query, data]);

  const recentFeed = useMemo(() => {
    if (!data) return [];
    const items: { id: string; title: string; body: string; at: number }[] = [];
    for (const a of data.announcements.slice(0, 5)) {
      items.push({ id: a.id, title: `Announcement: ${a.title}`, body: `${a.audience} · ${a.deliveredCount} recipients`, at: a.createdAt });
    }
    for (const b of data.bookings.slice(0, 5)) {
      items.push({ id: b.id, title: `Booking ${b.code}`, body: `${b.customerName} · ${b.category} (${formatBookingStatus(b.status)})`, at: b.updatedAt });
    }
    return items.sort((x, y) => y.at - x.at).slice(0, 8);
  }, [data]);

  const page = searchPages.find((n) => n.to === pathname)?.label ?? 'WorkBee Admin';
  if (pathname === '/auth' || pathname === '/reset-password') return children;

  return (
    <div className={`wb-app ${collapsed ? 'wb-collapsed' : ''}`}>
      {mobile && <div className="wb-menu-overlay" onClick={() => setMobile(false)} />}
      <aside className={`wb-sidebar ${mobile ? 'mobile-open' : ''}`}>
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="WorkBee Admin home"><Brand /></Link>
          {mobile && <Button variant="navigation" size="icon" aria-label="Close navigation" onClick={() => setMobile(false)}><X /></Button>}
        </div>
        <nav className="wb-nav" aria-label="Main navigation">
          {navigation.map((item, index) => {
            const previous = navigation[index - 1];
            const active = pathname === item.to || (item.to === '/workers' && pathname === '/verification') || (item.to === '/customers' && pathname === '/assignments');
            return (
              <div key={item.to}>
                {previous?.group !== item.group && <div className="wb-nav-label">{item.group}</div>}
                <Link to={item.to} title={item.label} className={`wb-nav-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                  <item.icon />
                  <span>{item.label}</span>
                  {'chamber' in item && <ChevronRight className="nav-arrow" />}
                </Link>
              </div>
            );
          })}
        </nav>
        <div className="wb-sidebar-bottom">
          <div className="wb-workspace">
            <div className="wb-workspace-icon"><Hexagon size={18} /></div>
            <div className="workspace-copy">
              <div className="text-xs font-medium">WorkBee workspace</div>
              <div className="mt-1 text-[9px] text-wb-sidebar-muted flex items-center gap-1.5">
                <span className={`inline-block size-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                {connected ? 'Cloud PostgreSQL live' : 'Sign in to connect'}
              </div>
            </div>
          </div>
          <Button
            variant="navigation"
            size="sm"
            className="wb-desktop-collapse mt-3 w-full justify-start text-[11px]"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}{!collapsed && 'Collapse sidebar'}
          </Button>
        </div>
      </aside>
      <div className="wb-main">
        <header className="wb-topbar">
          <div className="wb-top-left">
            <Button variant="ghost" size="icon" className="wb-mobile-menu" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu /></Button>
            <span className="wb-top-title">{page}</span>
            <div className="wb-top-divider" />
            <Button variant="ghost" className="wb-search h-8 px-0" aria-label="Search platform" onClick={() => { setQuery(''); setDialog('search'); }}>
              <Search size={15} /><span>Search anything…</span>
            </Button>
          </div>
          <div className="wb-top-right">
            <span className="wb-top-date text-[11px] text-muted-foreground">{date}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8 relative" aria-label="Notification center" onClick={() => setDialog('notifications')}>
              <Bell />
              {recentFeed.length > 0 && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />}
            </Button>
            <div className="wb-top-divider" />
            <Button variant="ghost" className="h-auto px-0 gap-9" aria-label="Admin account" onClick={() => setDialog('profile')}>
              <div className="flex items-center gap-9">
                <div className="wb-avatar"><Shield size={16} /></div>
                <div className="wb-top-profile-copy text-left">
                  <p className="text-xs font-semibold">{session ? session.name : 'Admin workspace'}</p>
                  <p className="mt-1 text-[9px] font-normal text-muted-foreground">{session ? session.role : 'Not signed in'}</p>
                </div>
              </div>
              <ChevronDown className="size-3" />
            </Button>
          </div>
        </header>
        {children}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(o) => { if (!o) setDialog(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialog === 'search' ? 'Search WorkBee' : dialog === 'notifications' ? 'Notification center' : dialog === 'profile' ? 'Admin account' : 'Quick actions'}
            </DialogTitle>
            <DialogDescription>
              {dialog === 'search'
                ? 'Search pages, workers, customers, and booking codes'
                : dialog === 'notifications'
                  ? 'Recent announcements and live platform activity'
                  : dialog === 'profile'
                    ? 'Administrator access to your WorkBee workspace'
                    : 'Choose a management center'}
            </DialogDescription>
          </DialogHeader>

          {dialog === 'search' && (
            <>
              <div className="wb-search-field w-full">
                <Search size={17} />
                <input autoFocus aria-label="Search pages and records" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages, worker names, WB codes…" />
              </div>
              <div className="max-h-80 overflow-y-auto space-y-1">
                {searchPages.filter((n) => n.label.toLowerCase().includes(query.toLowerCase())).map((n) => (
                  <Button key={n.to} variant="ghost" asChild className="w-full justify-start">
                    <Link to={n.to} onClick={() => setDialog(null)}><n.icon />{n.label}<ArrowUpRight className="ml-auto" /></Link>
                  </Button>
                ))}
                {recordMatches.map((m) => (
                  <Button key={m.key} variant="ghost" asChild className="w-full justify-start h-auto py-2">
                    <Link to={m.to} onClick={() => setDialog(null)}>
                      {m.kind === 'worker' ? <HardHat /> : m.kind === 'customer' ? <Users /> : <CalendarDays />}
                      <div className="text-left">
                        <div className="text-xs font-medium">{m.title}</div>
                        <div className="text-[10px] text-muted-foreground">{m.subtitle}</div>
                      </div>
                      <ArrowUpRight className="ml-auto" />
                    </Link>
                  </Button>
                ))}
                {!searchPages.some((n) => n.label.toLowerCase().includes(query.toLowerCase())) && recordMatches.length === 0 && (
                  <EmptyState title="No matching results" description="Try worker names, WB booking codes, payments, or assignments." />
                )}
              </div>
            </>
          )}

          {dialog === 'notifications' && (
            <>
              {recentFeed.length === 0 ? (
                <EmptyState title="No notifications yet" description={connected ? 'Announcements and booking updates will appear here.' : 'Sign in to view live activity.'} />
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {recentFeed.map((item) => (
                    <div key={item.id} className="py-3 text-xs">
                      <div className="font-semibold">{item.title}</div>
                      <div className="text-muted-foreground mt-0.5">{item.body}</div>
                      <div className="text-[10px] text-muted-foreground mt-1">{formatDateTime(item.at)}</div>
                    </div>
                  ))}
                </div>
              )}
              <Button variant="outline" asChild onClick={() => setDialog(null)}>
                <Link to="/notifications">Open notifications <ArrowUpRight /></Link>
              </Button>
            </>
          )}

          {dialog === 'profile' && (
            <>
              {session ? (
                <>
                  <div className="rounded-md bg-muted p-4 text-xs leading-6 space-y-1">
                    <div><strong>Name:</strong> {session.name}</div>
                    <div><strong>Email:</strong> {session.email}</div>
                    <div><strong>Role:</strong> {session.role}</div>
                    <div><strong>Database:</strong> {connected ? 'Connected to PostgreSQL' : 'Syncing…'}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild onClick={() => setDialog(null)}>
                      <Link to="/reset-password">Change password</Link>
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        signOut();
                        setDialog(null);
                        void navigate({ to: '/auth' });
                      }}
                    >
                      <LogOut className="size-3.5" /> Sign out
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-md bg-muted p-4 text-xs leading-6">
                    This workspace is not signed in. Sign in with your administrator credentials to manage live WorkBee records.
                  </div>
                  <Button asChild onClick={() => setDialog(null)}>
                    <Link to="/auth">Admin sign in <ArrowUpRight /></Link>
                  </Button>
                  <ConnectionAction />
                </>
              )}
            </>
          )}

          {dialog === 'quick' && (
            <>
              {([
                { to: '/verification', label: 'Review worker registrations', icon: Shield },
                { to: '/assignments', label: 'Open assignment control', icon: Radio },
                { to: '/notifications', label: 'Create announcement', icon: Plus },
              ] as const).map((item) => (
                <Button key={item.to} asChild variant="outline" onClick={() => setDialog(null)}>
                  <Link to={item.to}><item.icon />{item.label}<ArrowUpRight className="ml-auto" /></Link>
                </Button>
              ))}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
