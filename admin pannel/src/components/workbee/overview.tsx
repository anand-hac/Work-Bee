import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { HardHat, Users, CalendarDays, IndianRupee, ArrowRight, ArrowUpRight, Plus, Activity, Radio, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ConnectionBanner, PageHeading, Stats, EmptyChart, Distribution, DataTable, EmptyState, type ChartPoint, type TableRowData } from './primitives';
import { RequestAdvisor } from './advisor';
import { formatBookingStatus, formatCurrency, formatDateTime, useAdmin } from '@/lib/workbee/store';

export function Overview() {
  const [quick, setQuick] = useState(false);
  const { connected, data, inDateRange } = useAdmin();

  const workers = useMemo(() => (data?.workers ?? []).filter((w) => inDateRange(w.createdAt)), [data, inDateRange]);
  const customers = useMemo(() => (data?.customers ?? []).filter((c) => inDateRange(c.createdAt)), [data, inDateRange]);
  const bookings = useMemo(() => (data?.bookings ?? []).filter((b) => inDateRange(b.createdAt)), [data, inDateRange]);

  const totalRevenue = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'rejected').reduce((sum, b) => sum + Number(b.amount || b.estimate || 0), 0),
    [bookings],
  );
  const collectedRevenue = useMemo(
    () => bookings.filter((b) => b.status === 'completed' || b.paymentStatus === 'paid').reduce((sum, b) => sum + Number(b.amount || b.estimate || 0), 0),
    [bookings],
  );

  const breakdown = useMemo(() => {
    let completed = 0;
    let ongoing = 0;
    let pending = 0;
    let cancelled = 0;
    for (const b of bookings) {
      if (b.status === 'completed') completed += 1;
      else if (['accepted', 'on_the_way', 'arrived', 'verifying', 'in_progress', 'ongoing'].includes(b.status)) ongoing += 1;
      else if (['cancelled', 'rejected'].includes(b.status)) cancelled += 1;
      else pending += 1;
    }
    return [completed, ongoing, pending, cancelled];
  }, [bookings]);

  const chartSeries = useMemo<ChartPoint[]>(() => {
    const days: ChartPoint[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      const label = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
      days.push({
        label,
        a: (data?.workers ?? []).filter((w) => w.createdAt >= start && w.createdAt < end).length,
        b: (data?.customers ?? []).filter((c) => c.createdAt >= start && c.createdAt < end).length,
      });
    }
    return days;
  }, [data]);

  const latestRows = useMemo<TableRowData[]>(() => {
    return bookings.slice(0, 6).map((b) => ({
      id: b.id,
      status: formatBookingStatus(b.status),
      searchText: `${b.code} ${b.customerName} ${b.workerName} ${b.category}`,
      cells: [
        <span key="c" className="font-mono text-xs font-semibold">{b.code}</span>,
        b.customerName,
        `${b.category}${b.skill ? ` · ${b.skill}` : ''}`,
        b.workerName,
        <span key="s" className="wb-status">{formatBookingStatus(b.status)}</span>,
        formatCurrency(b.amount || b.estimate),
      ],
      sortValues: [b.code, b.customerName, b.category, b.workerName, b.status, b.amount || b.estimate],
    }));
  }, [bookings]);

  const recentEvents = useMemo(() => {
    if (!data) return [];
    const items: { id: string; title: string; detail: string; at: number }[] = [];
    for (const l of data.auditLogs.slice(0, 4)) {
      items.push({ id: l.id, title: `${l.action.replace(/_/g, ' ')}`, detail: `${l.recordType} · ${l.recordId}`, at: l.createdAt });
    }
    for (const w of data.workers.slice(0, 3)) {
      items.push({ id: `w-${w.id}`, title: `Partner registered: ${w.name}`, detail: `${w.profession} · ${w.city}`, at: w.createdAt });
    }
    for (const b of data.bookings.slice(0, 3)) {
      items.push({ id: `b-${b.id}`, title: `Booking ${b.code}`, detail: `${b.customerName} -> ${b.workerName} (${formatBookingStatus(b.status)})`, at: b.updatedAt });
    }
    return items.sort((a, b) => b.at - a.at).slice(0, 6);
  }, [data]);

  return (
    <main className="wb-content">
      <PageHeading
        title="Business overview"
        description="The complete picture of your WorkBee platform, all in one place."
        action={<Button className="text-xs" onClick={() => setQuick(true)}><Plus />Quick actions<Chevron /></Button>}
      />
      <ConnectionBanner />
      <div className="wb-section-heading">
        <h2>Platform at a glance</h2>
        <p className="flex items-center gap-1.5">
          <span className="wb-dot" style={connected ? { background: 'var(--wb-teal)' } : undefined} />
          {connected ? 'Connected to PostgreSQL' : 'Sign in required'}
        </p>
      </div>
      <Stats
        items={[
          { label: 'Total workers', value: connected ? workers.length : '—', note: `${workers.filter((w) => w.isOnline).length} online now`, icon: HardHat, to: '/workers' },
          { label: 'Total customers', value: connected ? customers.length : '—', note: `${customers.filter((c) => c.totalBookings > 0).length} active bookers`, icon: Users, to: '/customers' },
          { label: 'Total bookings', value: connected ? bookings.length : '—', note: `${breakdown[0]} completed · ${breakdown[1]} ongoing`, icon: CalendarDays, to: '/bookings' },
          { label: 'Platform volume', value: connected ? formatCurrency(totalRevenue) : '—', note: `${formatCurrency(collectedRevenue)} collected · ${data?.settings.platformFeePercent ?? 10}% fee`, icon: IndianRupee, to: '/payments' },
        ]}
      />
      <div className="wb-section-heading">
        <h2>Your management chambers</h2>
        <p>One platform. Two connected experiences.</p>
      </div>
      <div className="wb-chambers">
        <section className="wb-chamber worker">
          <div className="wb-chamber-top">
            <div className="wb-chamber-symbol"><HardHat size={22} /></div>
            <div>
              <div className="wb-chamber-number">CHAMBER 01 · PARTNER APP</div>
              <h3>Worker Partner Management</h3>
            </div>
          </div>
          <p>Registrations, verifications, availability & performance ({data?.workers.length ?? 0} partners).</p>
          <div className="wb-chamber-bottom">
            <span className="flex gap-1.5 items-center"><ShieldCheck size={12} />{data ? `${data.workers.filter((w) => !w.verified).length} pending review` : 'Worker operations'}</span>
            <Button asChild variant="ghost" size="sm" className="h-6 p-0 text-[10px] font-semibold">
              <Link to="/workers">Open chamber <ArrowRight size={13} /></Link>
            </Button>
          </div>
        </section>
        <section className="wb-chamber customer">
          <div className="wb-chamber-top">
            <div className="wb-chamber-symbol"><Users size={22} /></div>
            <div>
              <div className="wb-chamber-number">CHAMBER 02 · CUSTOMER APP</div>
              <h3>Customers & Work Assignments</h3>
            </div>
          </div>
          <p>Customer accounts, bookings, matching & live operations ({data?.customers.length ?? 0} customers).</p>
          <div className="wb-chamber-bottom">
            <span className="flex gap-1.5 items-center"><Radio size={12} />{data ? `${data.bookings.length} total bookings` : 'Customer operations'}</span>
            <Button asChild variant="ghost" size="sm" className="h-6 p-0 text-[10px] font-semibold">
              <Link to="/customers">Open chamber <ArrowRight size={13} /></Link>
            </Button>
          </div>
        </section>
      </div>
      <RequestAdvisor />
      <div className="wb-chart-grid">
        <EmptyChart series={connected ? chartSeries : undefined} />
        <Distribution counts={connected ? breakdown : undefined} />
      </div>
      <div className="wb-bottom-grid">
        <DataTable
          title="Latest bookings"
          subtitle="The most recent service requests across your platform"
          columns={['Booking ID', 'Customer', 'Service', 'Worker', 'Status', 'Amount']}
          record="bookings"
          rows={latestRows}
          compact
          action={<Button variant="ghost" size="sm" asChild className="h-6 p-0 text-[10px]"><Link to="/bookings">View all <ArrowUpRight /></Link></Button>}
        />
        <section className="wb-panel">
          <div className="wb-panel-header">
            <div>
              <h2>Recent activity</h2>
              <p>Updates from both management chambers</p>
            </div>
            <Activity size={15} className="text-muted-foreground" />
          </div>
          {recentEvents.length === 0 ? (
            <EmptyState icon={Activity} title="Your platform timeline starts here" description={connected ? 'Registrations, bookings, and admin actions will appear here.' : 'Sign in to stream live activity from PostgreSQL.'} />
          ) : (
            <div className="px-5 py-3 divide-y divide-border">
              {recentEvents.map((ev) => (
                <div key={ev.id} className="py-2.5 text-xs">
                  <div className="font-medium capitalize">{ev.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{ev.detail}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{formatDateTime(ev.at)}</div>
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-border px-5 py-3 text-[10px] text-muted-foreground flex items-center gap-2">
            <ShieldCheck size={12} />Administrative actions are audit logged in PostgreSQL
          </div>
        </section>
      </div>
      <footer className="wb-footer">
        <span>© {new Date().getFullYear()} WorkBee. All rights reserved.</span>
        <span className="flex items-center gap-1.5">
          <span className="wb-dot" style={connected ? { background: 'var(--wb-teal)' } : undefined} />
          Shared PostgreSQL · {connected ? 'Connected' : 'Not signed in'}
        </span>
      </footer>
      <Dialog open={quick} onOpenChange={setQuick}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Quick actions</DialogTitle>
            <DialogDescription>Jump into your daily operations.</DialogDescription>
          </DialogHeader>
          <Button variant="outline" asChild onClick={() => setQuick(false)}><Link to="/verification"><ShieldCheck />Review registrations<ArrowUpRight className="ml-auto" /></Link></Button>
          <Button variant="outline" asChild onClick={() => setQuick(false)}><Link to="/assignments"><Radio />Assignment control<ArrowUpRight className="ml-auto" /></Link></Button>
          <Button variant="outline" asChild onClick={() => setQuick(false)}><Link to="/notifications"><Plus />Create announcement<ArrowUpRight className="ml-auto" /></Link></Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function Chevron() {
  return <ArrowUpRight className="size-3" />;
}
