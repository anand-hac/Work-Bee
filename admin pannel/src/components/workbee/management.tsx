import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  HardHat,
  Users,
  ShieldCheck,
  UserCheck,
  UserX,
  CalendarDays,
  IndianRupee,
  CreditCard,
  CircleCheck,
  Clock,
  ArrowUpRight,
  Radio,
  MapPin,
  Plus,
  Send,
  Bell,
  Headphones,
  Star,
  Flag,
  Shapes,
  TrendingUp,
  Activity,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  assignJobWorker,
  moderateReview,
  sendAnnouncement,
  toggleCategoryStatus,
  updateCustomerStatus,
  updateJobStatus,
  updateSupportTicket,
  updateWorkerStatus,
  upsertCategory,
  verifyWorker,
  type AdminBooking,
  type AdminWorker,
} from '@/lib/workbee/api';
import { bookingStatuses, matchingWeights as defaultWeights } from '@/lib/workbee/config';
import {
  downloadCsv,
  formatBookingStatus,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  useAdmin,
} from '@/lib/workbee/store';
import {
  ConnectionBanner,
  DataTable,
  Distribution,
  EmptyChart,
  EmptyState,
  PageHeading,
  Stats,
  Tabs,
  type ChartPoint,
  type TableRowData,
} from './primitives';

function verificationLabel(w: AdminWorker) {
  if (w.verified || w.verificationStatus === 'verified') return 'Verified';
  if (w.verificationStatus === 'in_review') return 'Pending';
  if (w.verificationStatus === 'rejected') return 'Rejected';
  if (w.verificationStatus === 'docs_requested') return 'Additional documents requested';
  return 'Unverified';
}

function workerAvailabilityLabel(w: AdminWorker) {
  if (w.accountStatus === 'suspended') return 'Suspended';
  return w.isOnline ? 'Available' : 'Offline';
}

export function WorkersPage() {
  const { connected, data, refresh, inDateRange } = useAdmin();
  const [tab, setTab] = useState('Workers');
  const [busyId, setBusyId] = useState<string | null>(null);

  const workers = useMemo(() => (data?.workers ?? []).filter((w) => inDateRange(w.createdAt)), [data, inDateRange]);
  const pendingCount = workers.filter((w) => !w.verified && w.verificationStatus !== 'rejected').length;
  const verifiedCount = workers.filter((w) => w.verified || w.verificationStatus === 'verified').length;
  const availableCount = workers.filter((w) => w.accountStatus !== 'suspended' && w.isOnline).length;
  const offlineCount = workers.filter((w) => w.accountStatus !== 'suspended' && !w.isOnline).length;
  const suspendedCount = workers.filter((w) => w.accountStatus === 'suspended').length;

  async function toggleOnline(w: AdminWorker) {
    setBusyId(w.id);
    try {
      await updateWorkerStatus(w.id, { isOnline: !w.isOnline });
      await refresh();
      toast.success(`${w.name} marked ${!w.isOnline ? 'online' : 'offline'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleSuspend(w: AdminWorker) {
    const next = w.accountStatus === 'suspended' ? 'active' : 'suspended';
    setBusyId(w.id);
    try {
      await updateWorkerStatus(w.id, { accountStatus: next });
      await refresh();
      toast.success(`${w.name} is now ${next}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  const directoryRows = useMemo<TableRowData[]>(() => {
    return workers.map((w) => {
      const ver = verificationLabel(w);
      const avail = workerAvailabilityLabel(w);
      return {
        id: w.id,
        status: w.accountStatus === 'suspended' ? 'Suspended' : ver,
        searchText: `${w.id} ${w.name} ${w.profession} ${w.city} ${w.areas.join(' ')} ${w.email} ${w.phone}`,
        cells: [
          <span key="id" className="font-mono text-[11px] text-muted-foreground">{w.id.slice(0, 8)}</span>,
          <div key="nm" className="flex items-center gap-2.5">
            {w.photo ? (
              <img src={w.photo} alt={w.name} className="size-7 rounded-full object-cover border border-border" />
            ) : (
              <div className="size-7 rounded-full bg-muted grid place-items-center text-[10px] font-semibold">{w.name.slice(0, 2).toUpperCase()}</div>
            )}
            <div>
              <div className="font-medium text-xs">{w.name}</div>
              <div className="text-[10px] text-muted-foreground">{w.email || w.phone || 'Partner'}</div>
            </div>
          </div>,
          w.profession,
          w.areas[0] ? `${w.city} (${w.areas[0]})` : w.city,
          formatShortDate(w.createdAt),
          <span key="ver" className="wb-status">{ver}</span>,
          <span key="av" className="wb-status">{avail}</span>,
          <div key="act" className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busyId === w.id} onClick={() => void toggleOnline(w)}>
              {w.isOnline ? 'Set offline' : 'Set online'}
            </Button>
            <Button size="sm" variant={w.accountStatus === 'suspended' ? 'default' : 'ghost'} className="h-7 text-[11px]" disabled={busyId === w.id} onClick={() => void toggleSuspend(w)}>
              {w.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
            </Button>
          </div>,
        ],
        sortValues: [w.id, w.name, w.profession, w.city, w.createdAt, ver, avail, 0],
      };
    });
  }, [workers, busyId]);

  const scheduleRows = useMemo<TableRowData[]>(() => {
    return workers.map((w) => {
      const avail = workerAvailabilityLabel(w);
      return {
        id: w.id,
        status: avail,
        searchText: `${w.name} ${w.city} ${w.areas.join(' ')}`,
        cells: [
          w.name,
          <span key="av" className="wb-status">{avail}</span>,
          `${w.startTime} – ${w.endTime}`,
          w.areas.length > 0 ? `${w.city} · ${w.areas.join(', ')}` : w.city,
          `${w.serviceRadiusKm} km`,
          formatDateTime(w.updatedAt),
        ],
      };
    });
  }, [workers]);

  const performanceRows = useMemo<TableRowData[]>(() => {
    return workers.map((w) => {
      const cancelRate = w.jobsReceived > 0 ? `${Math.round((w.jobsCancelled / w.jobsReceived) * 100)}%` : '0%';
      return {
        id: w.id,
        searchText: `${w.name} ${w.profession}`,
        cells: [
          w.name,
          w.profession,
          w.jobsReceived,
          w.jobsAccepted,
          w.completedJobs,
          cancelRate,
          w.rating > 0 ? `${w.rating.toFixed(1)} ★` : 'New',
          `${Math.round(w.reliability * 100)}%`,
        ],
        sortValues: [w.name, w.profession, w.jobsReceived, w.jobsAccepted, w.completedJobs, cancelRate, w.rating, w.reliability],
      };
    });
  }, [workers]);

  const perfChart = useMemo<ChartPoint[]>(
    () => workers.slice(0, 7).map((w) => ({ label: w.name.split(' ')[0] || 'Worker', a: w.jobsAccepted, b: w.completedJobs })),
    [workers],
  );

  return (
    <main className="wb-content">
      <PageHeading
        title="Worker Partner Management"
        description="Your partner community, from first registration to every completed job."
        eyebrow="CHAMBER 01 / PARTNER APP"
        action={<Button asChild variant="default" className="text-xs"><Link to="/verification"><ShieldCheck />Review registrations</Link></Button>}
      />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total workers', value: connected ? workers.length : '—', icon: HardHat },
          { label: 'Pending verification', value: connected ? pendingCount : '—', icon: Clock, to: '/verification' },
          { label: 'Verified workers', value: connected ? verifiedCount : '—', icon: ShieldCheck },
          { label: 'Available workers', value: connected ? availableCount : '—', icon: UserCheck },
        ]}
      />
      <Tabs tabs={['Workers', 'Availability', 'Performance']} value={tab} onChange={setTab} />
      {tab === 'Workers' && (
        <DataTable
          title="Worker directory"
          subtitle="Live registrations synced from the WorkBee Partner app"
          record="workers"
          columns={['Worker ID', 'Full name', 'Profession', 'Location', 'Registered', 'Verification', 'Availability', 'Actions']}
          filters={['Pending', 'Verified', 'Rejected', 'Unverified', 'Suspended']}
          rows={directoryRows}
        />
      )}
      {tab === 'Availability' && (
        <>
          <div className="wb-chart-grid">
            <Distribution
              title="Worker availability"
              subtitle="Current availability across your workforce"
              labels={['Available', 'Offline', 'Suspended']}
              counts={connected ? [availableCount, offlineCount, suspendedCount] : undefined}
            />
            <section className="wb-panel">
              <div className="wb-panel-header">
                <div>
                  <h2>Worker locations</h2>
                  <p>Last known partner GPS coordinates stored in PostgreSQL</p>
                </div>
                <MapPin size={17} />
              </div>
              {workers.length === 0 ? (
                <div className="wb-map-empty"><EmptyState icon={MapPin} title="No worker locations yet" description="GPS coordinates update when partners save their profile or location." /></div>
              ) : (
                <div className="p-5 divide-y divide-border">
                  {workers.slice(0, 6).map((w) => (
                    <div key={w.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-medium">{w.name} · {w.profession}</div>
                        <div className="text-[10px] text-muted-foreground">{w.city} ({w.lat.toFixed(4)}, {w.lng.toFixed(4)})</div>
                      </div>
                      <span className="wb-status">{workerAvailabilityLabel(w)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          <DataTable
            title="Schedules & service areas"
            columns={['Worker', 'Availability', 'Working schedule', 'Service area', 'Service radius', 'Last update']}
            record="schedules"
            filters={['Available', 'Offline', 'Suspended']}
            rows={scheduleRows}
          />
        </>
      )}
      {tab === 'Performance' && (
        <>
          <div className="wb-chart-grid">
            <EmptyChart title="Worker performance" subtitle="Accepted and completed jobs per partner" legend={['Accepted', 'Completed']} series={perfChart} />
            <Distribution
              title="Workforce overview"
              subtitle="Verification split across partner registrations"
              labels={['Verified workers', 'Pending / Unverified', 'Suspended']}
              counts={connected ? [verifiedCount, Math.max(0, workers.length - verifiedCount - suspendedCount), suspendedCount] : undefined}
            />
          </div>
          <DataTable
            title="Performance report"
            columns={['Worker', 'Profession', 'Jobs received', 'Accepted', 'Completed', 'Cancellation rate', 'Average rating', 'Reliability']}
            record="workers"
            rows={performanceRows}
          />
        </>
      )}
    </main>
  );
}

export function VerificationPage() {
  const { connected, data, refresh } = useAdmin();
  const [tab, setTab] = useState('Pending review');
  const [rejectTarget, setRejectTarget] = useState<{ worker: AdminWorker; mode: 'rejected' | 'docs_requested' } | null>(null);
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const allWorkers = data?.workers ?? [];
  const pending = allWorkers.filter((w) => !w.verified && w.verificationStatus !== 'rejected' && w.accountStatus !== 'suspended');
  const approved = allWorkers.filter((w) => (w.verified || w.verificationStatus === 'verified') && w.accountStatus !== 'suspended');
  const rejected = allWorkers.filter((w) => w.verificationStatus === 'rejected');
  const suspended = allWorkers.filter((w) => w.accountStatus === 'suspended');
  const docsRequested = allWorkers.filter((w) => w.verificationStatus === 'docs_requested');

  const activeList = useMemo(() => {
    if (tab === 'Pending review') return pending;
    if (tab === 'Approved') return approved;
    if (tab === 'Rejected') return rejected;
    return suspended;
  }, [tab, pending, approved, rejected, suspended]);

  async function handleDecision(w: AdminWorker, status: 'verified' | 'rejected' | 'docs_requested', decisionNote = '') {
    setBusyId(w.id);
    try {
      await verifyWorker(w.id, status, decisionNote);
      await refresh();
      toast.success(status === 'verified' ? `${w.name} approved & verified` : `Updated verification for ${w.name}`);
      setRejectTarget(null);
      setNote('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification update failed');
    } finally {
      setBusyId(null);
    }
  }

  const rows = useMemo<TableRowData[]>(() => {
    return activeList.map((w) => {
      const label = verificationLabel(w);
      return {
        id: w.id,
        status: label,
        searchText: `${w.id} ${w.name} ${w.profession} ${w.city} ${w.email}`,
        cells: [
          <span key="id" className="font-mono text-[11px] text-muted-foreground">{w.id.slice(0, 8)}</span>,
          w.name,
          w.profession,
          w.city,
          formatShortDate(w.createdAt),
          w.verificationNote ? <span key="doc" className="text-xs text-muted-foreground">{w.verificationNote}</span> : 'Profile & skills',
          <span key="st" className="wb-status">{w.accountStatus === 'suspended' ? 'Suspended' : label}</span>,
          <div key="act" className="flex items-center gap-1.5">
            {!w.verified && (
              <Button size="sm" className="h-7 text-[11px]" disabled={busyId === w.id} onClick={() => void handleDecision(w, 'verified')}>
                Approve
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busyId === w.id} onClick={() => { setRejectTarget({ worker: w, mode: 'docs_requested' }); setNote(w.verificationNote || ''); }}>
              Request docs
            </Button>
            {w.verificationStatus !== 'rejected' && (
              <Button size="sm" variant="ghost" className="h-7 text-[11px] text-destructive" disabled={busyId === w.id} onClick={() => { setRejectTarget({ worker: w, mode: 'rejected' }); setNote(''); }}>
                Reject
              </Button>
            )}
          </div>,
        ],
      };
    });
  }, [activeList, busyId]);

  return (
    <main className="wb-content">
      <PageHeading title="Worker verification" description="Review partner applications, documents, and eligibility." eyebrow="CHAMBER 01 / VERIFICATION" />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Pending applications', value: connected ? pending.length : '—', icon: Clock },
          { label: 'Approved workers', value: connected ? approved.length : '—', icon: ShieldCheck },
          { label: 'Rejected applications', value: connected ? rejected.length : '—', icon: UserX },
          { label: 'Documents requested', value: connected ? docsRequested.length : '—', icon: FileText },
        ]}
      />
      <Tabs tabs={['Pending review', 'Approved', 'Rejected', 'Suspended']} value={tab} onChange={setTab} />
      <DataTable
        key={tab}
        title={`${tab} applications`}
        subtitle="Decisions immediately update the Worker Partner and Customer APKs"
        columns={['Worker ID', 'Worker', 'Profession', 'Location', 'Submitted', 'Notes', 'Review status', 'Actions']}
        filters={['Pending', 'Verified', 'Additional documents requested', 'Rejected', 'Unverified']}
        record="applications"
        rows={rows}
      />
      <div className="mt-5 flex items-center gap-2 text-[11px] text-muted-foreground">
        <ShieldCheck size={14} />Every approval or rejection notifies the partner and records an audit trail entry.
      </div>

      <Dialog open={rejectTarget !== null} onOpenChange={(o) => { if (!o) setRejectTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{rejectTarget?.mode === 'rejected' ? 'Reject partner application' : 'Request additional details'}</DialogTitle>
            <DialogDescription>Send a clear note to {rejectTarget?.worker.name}.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectTarget) {
                void handleDecision(rejectTarget.worker, rejectTarget.mode, note);
              }
            }}
          >
            <label htmlFor="ver-note" className="wb-field-label">Reason / instruction</label>
            <textarea id="ver-note" required className="wb-field min-h-24" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please upload clear photo or complete service areas" />
            <Button className="mt-4 w-full" type="submit" disabled={!rejectTarget || busyId === rejectTarget.worker.id}>
              Confirm decision
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export function CustomersPage() {
  const { connected, data, refresh, inDateRange } = useAdmin();
  const [tab, setTab] = useState('Customers');
  const [busyId, setBusyId] = useState<string | null>(null);

  const customers = useMemo(() => (data?.customers ?? []).filter((c) => inDateRange(c.createdAt)), [data, inDateRange]);
  const bookings = useMemo(() => (data?.bookings ?? []).filter((b) => inDateRange(b.createdAt)), [data, inDateRange]);

  const activeCount = customers.filter((c) => c.accountStatus !== 'suspended').length;
  const repeatCount = customers.filter((c) => c.totalBookings > 1).length;
  const suspendedCount = customers.filter((c) => c.accountStatus === 'suspended').length;

  async function toggleCustomer(id: string, curStatus: string) {
    const next = curStatus === 'suspended' ? 'active' : 'suspended';
    setBusyId(id);
    try {
      await updateCustomerStatus(id, next);
      await refresh();
      toast.success(`Customer marked ${next}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  const customerRows = useMemo<TableRowData[]>(() => {
    return customers.map((c) => {
      const statusLabel = c.accountStatus === 'suspended' ? 'Suspended' : 'Active';
      return {
        id: c.id,
        status: statusLabel,
        searchText: `${c.id} ${c.name} ${c.email} ${c.phone} ${c.location?.area ?? ''}`,
        cells: [
          <span key="id" className="font-mono text-[11px] text-muted-foreground">{c.id.slice(0, 8)}</span>,
          <div key="c">
            <div className="font-medium text-xs">{c.name}</div>
            <div className="text-[10px] text-muted-foreground">{c.email || c.phone || 'Customer'}</div>
          </div>,
          c.location?.area || c.location?.addressLine || '—',
          formatShortDate(c.createdAt),
          c.totalBookings,
          c.completedBookings,
          <span key="st" className="wb-status">{statusLabel}</span>,
          <Button key="btn" size="sm" variant={c.accountStatus === 'suspended' ? 'default' : 'ghost'} className="h-7 text-[11px]" disabled={busyId === c.id} onClick={() => void toggleCustomer(c.id, c.accountStatus)}>
            {c.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
          </Button>,
        ],
      };
    });
  }, [customers, busyId]);

  const bookingRows = useMemo<TableRowData[]>(() => {
    return bookings.map((b) => {
      const statusText = formatBookingStatus(b.status);
      return {
        id: b.id,
        status: statusText,
        searchText: `${b.code} ${b.customerName} ${b.workerName} ${b.category}`,
        cells: [
          <span key="c" className="font-mono text-xs">{b.code}</span>,
          b.customerName,
          `${b.category}${b.skill ? ` · ${b.skill}` : ''}`,
          b.date ? `${b.date} ${b.slot}`.trim() : formatShortDate(b.createdAt),
          b.workerName,
          formatCurrency(b.amount || b.estimate),
          <span key="s" className="wb-status">{statusText}</span>,
        ],
      };
    });
  }, [bookings]);

  const activityChart = useMemo<ChartPoint[]>(() => {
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
        a: (data?.customers ?? []).filter((c) => c.createdAt >= start && c.createdAt < end).length,
        b: (data?.bookings ?? []).filter((b) => b.createdAt >= start && b.createdAt < end).length,
      });
    }
    return days;
  }, [data]);

  return (
    <main className="wb-content">
      <PageHeading
        title="Customers & Work Assignments"
        description="Customer relationships and service operations, connected in one chamber."
        eyebrow="CHAMBER 02 / CUSTOMER APP"
        action={<Button asChild className="text-xs"><Link to="/assignments"><Radio />Assignment control</Link></Button>}
      />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total customers', value: connected ? customers.length : '—', icon: Users },
          { label: 'Active customers', value: connected ? activeCount : '—', icon: UserCheck },
          { label: 'With bookings', value: connected ? customers.filter((c) => c.totalBookings > 0).length : '—', icon: TrendingUp },
          { label: 'Repeat customers', value: connected ? repeatCount : '—', icon: CalendarDays },
        ]}
      />
      <Tabs tabs={['Customers', 'Bookings', 'Customer activity']} value={tab} onChange={setTab} />
      {tab === 'Customers' && (
        <DataTable
          title="Customer directory"
          subtitle="Accounts synced from the WorkBee Customer app"
          record="customers"
          columns={['Customer ID', 'Customer', 'Location', 'Registered', 'Total bookings', 'Completed', 'Account status', 'Actions']}
          filters={['Active', 'Suspended']}
          rows={customerRows}
        />
      )}
      {tab === 'Bookings' && (
        <DataTable
          title="Customer bookings"
          record="bookings"
          columns={['Booking ID', 'Customer', 'Service', 'Date & time', 'Assigned worker', 'Amount', 'Status']}
          filters={bookingStatuses}
          rows={bookingRows}
        />
      )}
      {tab === 'Customer activity' && (
        <div className="wb-chart-grid">
          <EmptyChart title="Customer activity" subtitle="New customers vs bookings created" legend={['Customers', 'Bookings']} series={activityChart} />
          <Distribution
            title="Customer accounts"
            subtitle="Account status across your customer base"
            labels={['Active', 'Repeat bookers', 'Suspended']}
            counts={connected ? [activeCount, repeatCount, suspendedCount] : undefined}
          />
        </div>
      )}
    </main>
  );
}

export function BookingsPage() {
  const { connected, data, refresh, inDateRange } = useAdmin();
  const [selectedJob, setSelectedJob] = useState<AdminBooking | null>(null);
  const [nextWorkerId, setNextWorkerId] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [saving, setSaving] = useState(false);

  const bookings = useMemo(() => (data?.bookings ?? []).filter((b) => inDateRange(b.createdAt)), [data, inDateRange]);
  const pendingCount = bookings.filter((b) => b.status === 'request_sent' || b.status === 'pending').length;
  const ongoingCount = bookings.filter((b) => ['accepted', 'on_the_way', 'arrived', 'verifying', 'in_progress', 'ongoing'].includes(b.status)).length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  function openManage(b: AdminBooking) {
    setSelectedJob(b);
    setNextWorkerId(b.workerId);
    setNextStatus(b.status);
  }

  async function saveBookingChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    try {
      if (nextWorkerId && nextWorkerId !== selectedJob.workerId) {
        await assignJobWorker(selectedJob.id, nextWorkerId, nextStatus === 'accepted');
      }
      if (nextStatus && nextStatus !== selectedJob.status) {
        await updateJobStatus(selectedJob.id, nextStatus, nextStatus === 'cancelled' ? 'Cancelled by administrator' : '');
      }
      await refresh();
      toast.success(`Updated booking ${selectedJob.code}`);
      setSelectedJob(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update booking');
    } finally {
      setSaving(false);
    }
  }

  const rows = useMemo<TableRowData[]>(() => {
    return bookings.map((b) => {
      const statusText = formatBookingStatus(b.status);
      return {
        id: b.id,
        status: statusText,
        searchText: `${b.code} ${b.customerName} ${b.workerName} ${b.category} ${b.skill} ${b.area}`,
        cells: [
          <span key="c" className="font-mono text-xs font-semibold">{b.code}</span>,
          b.customerName,
          b.category,
          b.skill || '—',
          b.area || b.addressLabel || '—',
          b.date ? `${b.date} ${b.slot}`.trim() : formatShortDate(b.createdAt),
          b.workerName,
          formatCurrency(b.amount || b.estimate),
          <span key="st" className="wb-status">{statusText}</span>,
          <Button key="m" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => openManage(b)}>
            Manage
          </Button>,
        ],
      };
    });
  }, [bookings]);

  return (
    <main className="wb-content">
      <PageHeading
        title="All bookings"
        description="Every service request, from booking to completion."
        action={<Button asChild variant="outline" className="text-xs"><Link to="/assignments"><Radio />Assignment control</Link></Button>}
      />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total bookings', value: connected ? bookings.length : '—', icon: CalendarDays },
          { label: 'Pending requests', value: connected ? pendingCount : '—', icon: Clock },
          { label: 'Ongoing jobs', value: connected ? ongoingCount : '—', icon: Activity },
          { label: 'Completed jobs', value: connected ? completedCount : '—', icon: CircleCheck },
        ]}
      />
      <DataTable
        title="Booking directory"
        subtitle="Shared booking records from the customer and partner applications"
        record="bookings"
        columns={['Booking ID', 'Customer', 'Service category', 'Required skills', 'Location', 'Date & time', 'Assigned worker', 'Amount', 'Status', 'Action']}
        filters={bookingStatuses}
        rows={rows}
      />

      <Dialog open={selectedJob !== null} onOpenChange={(o) => { if (!o) setSelectedJob(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Manage booking {selectedJob?.code}</DialogTitle>
            <DialogDescription>Reassign partner or override booking status in PostgreSQL.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveBookingChanges}>
            <label htmlFor="bk-worker" className="wb-field-label">Assigned worker</label>
            <select id="bk-worker" className="wb-field" value={nextWorkerId} onChange={(e) => setNextWorkerId(e.target.value)}>
              {(data?.workers ?? []).map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.profession}{w.isOnline ? ' · Online' : ' · Offline'})</option>
              ))}
            </select>
            <label htmlFor="bk-status" className="wb-field-label">Booking status</label>
            <select id="bk-status" className="wb-field" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
              <option value="request_sent">Request sent</option>
              <option value="accepted">Accepted</option>
              <option value="on_the_way">On the way</option>
              <option value="verifying">Verification pending</option>
              <option value="in_progress">Work started</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="rejected">Rejected</option>
            </select>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSelectedJob(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export function AssignmentsPage() {
  const { connected, data, refresh } = useAdmin();
  const [tab, setTab] = useState('Assignment queue');
  const [assignJob, setAssignJob] = useState<AdminBooking | null>(null);
  const [workerId, setWorkerId] = useState('');
  const [saving, setSaving] = useState(false);

  const bookings = data?.bookings ?? [];
  const awaitingCount = bookings.filter((b) => b.status === 'pending').length;
  const sentCount = bookings.filter((b) => b.status === 'request_sent').length;
  const acceptedCount = bookings.filter((b) => ['accepted', 'on_the_way', 'verifying', 'in_progress', 'completed'].includes(b.status)).length;
  const failedCount = bookings.filter((b) => b.status === 'rejected' || b.status === 'cancelled').length;

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignJob || !workerId) return;
    setSaving(true);
    try {
      await assignJobWorker(assignJob.id, workerId, false);
      await refresh();
      toast.success(`Dispatched ${assignJob.code}`);
      setAssignJob(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assignment failed');
    } finally {
      setSaving(false);
    }
  }

  const queueRows = useMemo<TableRowData[]>(() => {
    return bookings.map((b) => {
      const statusText = formatBookingStatus(b.status);
      return {
        id: b.id,
        status: statusText,
        searchText: `${b.code} ${b.customerName} ${b.workerName} ${b.category}`,
        cells: [
          <span key="c" className="font-mono text-xs">{b.code}</span>,
          b.customerName,
          b.category,
          <span key="st" className="wb-status">{statusText}</span>,
          b.workerName,
          b.step + 1,
          formatDateTime(b.createdAt),
          <Button key="act" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => { setAssignJob(b); setWorkerId(b.workerId); }}>
            Assign
          </Button>,
        ],
      };
    });
  }, [bookings]);

  const weights = data?.settings.matchingWeights ?? defaultWeights;

  return (
    <main className="wb-content">
      <PageHeading title="Assignment control center" description="Monitor matching, worker requests, and active service assignments." eyebrow="CHAMBER 02 / OPERATIONS" />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Awaiting workers', value: connected ? awaitingCount : '—', icon: Clock },
          { label: 'Requests sent', value: connected ? sentCount : '—', icon: Send },
          { label: 'Accepted assignments', value: connected ? acceptedCount : '—', icon: CircleCheck },
          { label: 'Rejected / Cancelled', value: connected ? failedCount : '—', icon: Flag },
        ]}
      />
      <Tabs tabs={['Assignment queue', 'Live tracking', 'Matching configuration']} value={tab} onChange={setTab} />
      {tab === 'Assignment queue' && (
        <DataTable
          title="Assignment queue"
          subtitle="Dispatch or reassign workers directly into PostgreSQL"
          record="assignments"
          columns={['Booking ID', 'Customer', 'Service', 'Matching status', 'Assigned worker', 'Step', 'Requested time', 'Actions']}
          filters={['Request sent', 'Accepted', 'On the way', 'Verification pending', 'Work started', 'Completed', 'Rejected', 'Cancelled']}
          rows={queueRows}
        />
      )}
      {tab === 'Live tracking' && (
        <section className="wb-panel">
          <div className="wb-panel-header">
            <div>
              <h2>Live operations coordinates</h2>
              <p>Active bookings and partner GPS positions stored in PostgreSQL</p>
            </div>
            <span className="wb-status">{connected ? `${data?.workers.length ?? 0} partners tracked` : 'Not connected'}</span>
          </div>
          {bookings.length === 0 ? (
            <div className="wb-map-empty"><EmptyState icon={MapPin} title="No active dispatches" description="Bookings created in the Customer APK will show coordinates here." /></div>
          ) : (
            <div className="p-5 divide-y divide-border">
              {bookings.slice(0, 10).map((b) => (
                <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold">{b.code} · {b.title}</div>
                    <div className="text-muted-foreground">{b.customerName} ({b.lat.toFixed(4)}, {b.lng.toFixed(4)}) → {b.workerName} · {b.distanceKm.toFixed(1)} km</div>
                  </div>
                  <span className="wb-status">{formatBookingStatus(b.status)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {tab === 'Matching configuration' && (
        <div className="wb-settings-grid">
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Required matching weights</h2><p>Saved in platform_settings table</p></div></div>
            <div className="wb-setting-body">
              {Object.entries(weights).map(([key, value]) => (
                <div className="wb-setting-row" key={key}>
                  <span className="capitalize">{key}</span>
                  <div className="flex items-center gap-3">
                    <div className="wb-weight-bar"><progress max={100} value={value} /></div>
                    <strong className="w-9 text-right">{value}%</strong>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Assignment safeguards</h2><p>Active platform enforcement rules</p></div><ShieldCheck size={18} /></div>
            <div className="wb-setting-body">
              {[
                'Suspended workers excluded from catalog',
                'Service radius tracked per worker',
                'Customer arrival 4-digit OTP enforcement',
                'Backend-confirmed worker acceptance',
                'Audited manual admin interventions',
              ].map((text) => (
                <div className="wb-setting-row" key={text}><span>{text}</span><span className="wb-status">Active</span></div>
              ))}
            </div>
          </section>
        </div>
      )}

      <Dialog open={assignJob !== null} onOpenChange={(o) => { if (!o) setAssignJob(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Dispatch {assignJob?.code}</DialogTitle>
            <DialogDescription>Select a partner to receive this job request immediately.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssign}>
            <label htmlFor="assign-w" className="wb-field-label">Select worker partner</label>
            <select id="assign-w" className="wb-field" value={workerId} onChange={(e) => setWorkerId(e.target.value)} required>
              {(data?.workers ?? []).map((w) => (
                <option key={w.id} value={w.id}>{w.name} · {w.profession} ({w.city})</option>
              ))}
            </select>
            <Button className="mt-4 w-full" type="submit" disabled={saving}>{saving ? 'Assigning…' : 'Send job request'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export function PaymentsPage() {
  const { connected, data, inDateRange } = useAdmin();
  const [tab, setTab] = useState('Transactions');

  const bookings = useMemo(() => (data?.bookings ?? []).filter((b) => inDateRange(b.createdAt)), [data, inDateRange]);
  const totalAmount = bookings.reduce((s, b) => s + Number(b.amount || b.estimate || 0), 0);
  const settled = bookings.filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'cash_due' || b.status === 'completed');
  const pending = bookings.filter((b) => b.paymentStatus === 'unpaid' && b.status !== 'cancelled' && b.status !== 'rejected');
  const cancelled = bookings.filter((b) => b.status === 'cancelled');

  const txRows = useMemo<TableRowData[]>(() => {
    return bookings.map((b) => {
      const label = b.paymentStatus === 'paid' || b.paymentStatus === 'cash_due' || b.status === 'completed'
        ? 'Successful'
        : b.status === 'cancelled' || b.status === 'rejected'
          ? 'Failed'
          : 'Pending';
      return {
        id: b.id,
        status: label,
        searchText: `${b.code} ${b.customerName} ${b.paymentMethod || 'cash'}`,
        cells: [
          <span key="tx" className="font-mono text-[11px]">TX-{b.code.replace('WB-', '')}</span>,
          b.code,
          b.customerName,
          b.paymentMethod || 'Cash on service',
          formatCurrency(b.amount || b.estimate),
          formatShortDate(b.paidAt || b.createdAt),
          <span key="s" className="wb-status">{label}</span>,
          <Button
            key="inv"
            variant="ghost"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() =>
              downloadCsv(
                `${b.code}-invoice.csv`,
                ['Booking', 'Customer', 'Worker', 'Amount', 'Status'],
                [[b.code, b.customerName, b.workerName, b.amount || b.estimate, label]],
              )
            }
          >
            Download
          </Button>,
        ],
      };
    });
  }, [bookings]);

  const refundRows = useMemo<TableRowData[]>(() => {
    return cancelled.map((b) => ({
      id: b.id,
      status: 'Completed',
      searchText: `${b.code} ${b.customerName} ${b.cancelReason || ''}`,
      cells: [
        `RF-${b.code.replace('WB-', '')}`,
        `TX-${b.code.replace('WB-', '')}`,
        b.code,
        b.customerName,
        formatCurrency(b.amount || b.estimate),
        b.cancelReason || 'Cancelled before settlement',
        formatShortDate(b.updatedAt),
        <span key="st" className="wb-status">Completed</span>,
      ],
    }));
  }, [cancelled]);

  const revChart = useMemo<ChartPoint[]>(
    () => bookings.slice(0, 7).map((b) => ({ label: b.code.slice(0, 6), a: b.amount || b.estimate, b: Math.round((b.amount || b.estimate) * ((data?.settings.platformFeePercent ?? 10) / 100)) })),
    [bookings, data],
  );

  return (
    <main className="wb-content">
      <PageHeading title="Payments & finance" description="A clear view of transactions, refunds, and platform revenue." />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total booking value', value: connected ? formatCurrency(totalAmount) : '—', icon: IndianRupee },
          { label: 'Settled / Cash due', value: connected ? settled.length : '—', icon: CircleCheck },
          { label: 'Pending payments', value: connected ? pending.length : '—', icon: Clock },
          { label: 'Cancelled / Void', value: connected ? cancelled.length : '—', icon: CreditCard },
        ]}
      />
      <Tabs tabs={['Transactions', 'Refunds', 'Revenue']} value={tab} onChange={setTab} />
      {tab === 'Transactions' && (
        <DataTable
          title="All transactions"
          subtitle="Live payment and cash-collection states from shared bookings"
          columns={['Transaction ID', 'Booking ID', 'Customer', 'Payment method', 'Amount', 'Date', 'Status', 'Invoice']}
          record="transactions"
          filters={['Successful', 'Pending', 'Failed']}
          rows={txRows}
        />
      )}
      {tab === 'Refunds' && (
        <DataTable
          title="Cancelled & void tracking"
          columns={['Refund ID', 'Transaction ID', 'Booking ID', 'Customer', 'Amount', 'Reason', 'Requested', 'Status']}
          record="refunds"
          filters={['Requested', 'Processing', 'Completed', 'Failed']}
          rows={refundRows}
        />
      )}
      {tab === 'Revenue' && (
        <div className="wb-chart-grid">
          <EmptyChart title="Revenue trends" subtitle="Booking amount vs estimated platform fee" legend={['Booking value', 'Platform fee']} series={revChart} />
          <Distribution
            title="Payment breakdown"
            subtitle="Transaction status across shared bookings"
            labels={['Settled / Cash due', 'Pending', 'Cancelled']}
            counts={connected ? [settled.length, pending.length, cancelled.length] : undefined}
          />
        </div>
      )}
    </main>
  );
}

export function ReportsPage() {
  const { connected, data } = useAdmin();
  const [tab, setTab] = useState('Platform growth');
  const [locFilter, setLocFilter] = useState('All locations');
  const [profFilter, setProfFilter] = useState('All professions');

  const workers = data?.workers ?? [];
  const customers = data?.customers ?? [];
  const bookings = data?.bookings ?? [];

  const locations = useMemo(() => Array.from(new Set(workers.map((w) => w.city).filter(Boolean))), [workers]);
  const professions = useMemo(() => Array.from(new Set(workers.map((w) => w.profession).filter(Boolean))), [workers]);

  const filteredBookings = useMemo(
    () =>
      bookings.filter((b) => {
        if (profFilter !== 'All professions' && b.category.toLowerCase() !== profFilter.toLowerCase()) return false;
        if (locFilter !== 'All locations' && !b.area.toLowerCase().includes(locFilter.toLowerCase())) return false;
        return true;
      }),
    [bookings, profFilter, locFilter],
  );

  const completed = filteredBookings.filter((b) => b.status === 'completed').length;
  const accepted = filteredBookings.filter((b) => ['accepted', 'on_the_way', 'verifying', 'in_progress', 'completed'].includes(b.status)).length;
  const revenue = filteredBookings.reduce((s, b) => s + Number(b.amount || b.estimate || 0), 0);
  const assignSuccess = filteredBookings.length > 0 ? `${Math.round((accepted / filteredBookings.length) * 100)}%` : '0%';
  const completionRate = filteredBookings.length > 0 ? `${Math.round((completed / filteredBookings.length) * 100)}%` : '0%';
  const retentionRate = customers.length > 0 ? `${Math.round((customers.filter((c) => c.totalBookings > 1).length / customers.length) * 100)}%` : '0%';

  const demandRows = useMemo<TableRowData[]>(() => {
    const groups = new Map<string, { loc: string; prof: string; req: number; acc: number; comp: number; rev: number }>();
    for (const b of filteredBookings) {
      const key = `${b.area || 'Bengaluru'}|${b.category}`;
      const cur = groups.get(key) ?? { loc: b.area || 'Bengaluru', prof: b.category, req: 0, acc: 0, comp: 0, rev: 0 };
      cur.req += 1;
      if (['accepted', 'on_the_way', 'verifying', 'in_progress', 'completed'].includes(b.status)) cur.acc += 1;
      if (b.status === 'completed') cur.comp += 1;
      cur.rev += Number(b.amount || b.estimate || 0);
      groups.set(key, cur);
    }
    return Array.from(groups.entries()).map(([k, g]) => ({
      id: k,
      searchText: `${g.loc} ${g.prof}`,
      cells: [g.loc, g.prof, g.req, g.acc, g.comp, formatCurrency(g.rev)],
    }));
  }, [filteredBookings]);

  return (
    <main className="wb-content">
      <PageHeading title="Reports & analytics" description="Business performance grounded in live PostgreSQL records." />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Assignment success rate', value: connected ? assignSuccess : '—', icon: Radio },
          { label: 'Job completion rate', value: connected ? completionRate : '—', icon: CircleCheck },
          { label: 'Customer retention', value: connected ? retentionRate : '—', icon: Users },
          { label: 'Booking volume', value: connected ? formatCurrency(revenue) : '—', icon: IndianRupee },
        ]}
      />
      <Tabs tabs={['Platform growth', 'Service demand', 'Operations', 'Financial']} value={tab} onChange={setTab} />
      <div className="flex justify-end gap-2 mb-5">
        <select className="wb-field w-auto" aria-label="Report location" value={locFilter} onChange={(e) => setLocFilter(e.target.value)}>
          <option>All locations</option>
          {locations.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select className="wb-field w-auto" aria-label="Report profession" value={profFilter} onChange={(e) => setProfFilter(e.target.value)}>
          <option>All professions</option>
          {professions.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      {tab === 'Platform growth' && (
        <div className="wb-chart-grid">
          <EmptyChart
            title="Registration overview"
            subtitle="Workers and customers in database"
            series={[{ label: 'Platform', a: workers.length, b: customers.length }]}
          />
          <Distribution
            title="Account distribution"
            subtitle="Verified partners vs total accounts"
            labels={['Workers', 'Customers', 'Verified workers']}
            counts={connected ? [workers.length, customers.length, workers.filter((w) => w.verified).length] : undefined}
          />
        </div>
      )}
      {tab === 'Service demand' && (
        <DataTable title="Demand by location & profession" record="reports" columns={['Location', 'Profession', 'Requested jobs', 'Accepted jobs', 'Completed jobs', 'Revenue']} rows={demandRows} />
      )}
      {tab === 'Operations' && (
        <Distribution
          title="Operations summary"
          subtitle="Filtered booking outcomes"
          labels={['Accepted/Ongoing', 'Completed', 'Pending']}
          counts={connected ? [accepted, completed, filteredBookings.filter((b) => b.status === 'request_sent').length] : undefined}
        />
      )}
      {tab === 'Financial' && (
        <DataTable title="Financial summary" record="reports" columns={['Location', 'Profession', 'Requested jobs', 'Accepted jobs', 'Completed jobs', 'Revenue']} rows={demandRows} />
      )}
    </main>
  );
}

export function SupportPage() {
  const { connected, data, refresh } = useAdmin();
  const [tab, setTab] = useState('Worker support');
  const [busyId, setBusyId] = useState<string | null>(null);

  const tickets = data?.tickets ?? [];
  const visible = tickets.filter((t) => (tab === 'Worker support' ? t.userKind === 'Worker' : t.userKind !== 'Worker'));

  async function resolveTicket(id: string, nextStatus: string) {
    setBusyId(id);
    try {
      await updateSupportTicket(id, { status: nextStatus });
      await refresh();
      toast.success(`Ticket marked ${nextStatus}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ticket update failed');
    } finally {
      setBusyId(null);
    }
  }

  const rows = useMemo<TableRowData[]>(() => {
    return visible.map((t) => ({
      id: t.id,
      status: t.status,
      searchText: `${t.id} ${t.userName} ${t.subject} ${t.description}`,
      cells: [
        <span key="id" className="font-mono text-[11px]">{t.id.slice(0, 10)}</span>,
        t.userName,
        t.subject || t.type,
        t.bookingId || '—',
        <span key="pr" className="wb-status capitalize">{t.priority}</span>,
        t.assignedAgent || 'Unassigned',
        formatDateTime(t.updatedAt),
        <div key="st" className="flex items-center gap-2">
          <span className="wb-status capitalize">{t.status}</span>
          {t.status !== 'resolved' && (
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busyId === t.id} onClick={() => void resolveTicket(t.id, 'resolved')}>
              Resolve
            </Button>
          )}
        </div>,
      ],
    }));
  }, [visible, busyId]);

  return (
    <main className="wb-content">
      <PageHeading title="Support center" description="One place to resolve issues across both WorkBee applications." />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Open tickets', value: connected ? tickets.filter((t) => t.status === 'open').length : '—', icon: Headphones },
          { label: 'In progress', value: connected ? tickets.filter((t) => t.status === 'in_progress').length : '—', icon: Clock },
          { label: 'Total tickets', value: connected ? tickets.length : '—', icon: Send },
          { label: 'Resolved tickets', value: connected ? tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length : '—', icon: CircleCheck },
        ]}
      />
      <Tabs tabs={['Worker support', 'Customer support']} value={tab} onChange={setTab} />
      <DataTable
        key={tab}
        title={tab}
        subtitle="Tickets submitted from the WorkBee Android apps"
        record="tickets"
        columns={['Ticket ID', 'User', 'Issue', 'Booking ID', 'Priority', 'Assigned agent', 'Updated', 'Status']}
        filters={['open', 'in_progress', 'resolved', 'closed']}
        rows={rows}
      />
    </main>
  );
}

export function ReviewsPage() {
  const { connected, data, refresh } = useAdmin();
  const [tab, setTab] = useState('All reviews');
  const [busyId, setBusyId] = useState<string | null>(null);

  const reviews = data?.reviews ?? [];
  const avg = reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '0.0';
  const filtered = tab === 'Reported reviews' ? reviews.filter((r) => r.status === 'reported' || r.status === 'under_review') : reviews;

  async function setReviewStatus(id: string, status: string) {
    setBusyId(id);
    try {
      await moderateReview(id, status, `Moderated to ${status}`);
      await refresh();
      toast.success(`Review marked ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Moderation failed');
    } finally {
      setBusyId(null);
    }
  }

  const reviewRows = useMemo<TableRowData[]>(() => {
    return filtered.map((r) => ({
      id: r.id,
      status: r.status,
      searchText: `${r.authorName} ${r.workerName} ${r.body}`,
      cells: [
        <span key="id" className="font-mono text-[11px]">{r.id.slice(0, 10)}</span>,
        r.authorName,
        r.workerName,
        r.jobId.slice(0, 10),
        `${r.rating} ★`,
        <span key="b" className="max-w-xs truncate block">{r.body || '—'}</span>,
        formatShortDate(r.createdAt),
        <div key="s" className="flex items-center gap-1.5">
          <span className="wb-status capitalize">{r.status}</span>
          {r.status !== 'removed' && (
            <Button size="sm" variant="ghost" className="h-7 text-[11px] text-destructive" disabled={busyId === r.id} onClick={() => void setReviewStatus(r.id, 'removed')}>
              Remove
            </Button>
          )}
        </div>,
      ],
    }));
  }, [filtered, busyId]);

  const modLogs = useMemo<TableRowData[]>(() => {
    return (data?.auditLogs ?? [])
      .filter((l) => l.recordType === 'review')
      .map((l) => ({
        id: l.id,
        searchText: `${l.actor} ${l.recordId}`,
        cells: [l.id.slice(0, 8), l.recordId.slice(0, 10), l.actor, l.action, `${l.previousValue} -> ${l.newValue}`, formatDateTime(l.createdAt)],
      }));
  }, [data]);

  return (
    <main className="wb-content">
      <PageHeading title="Reviews & ratings" description="Customer feedback and partner reputation, managed with integrity." />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total reviews', value: connected ? reviews.length : '—', icon: Star },
          { label: 'Average rating', value: connected ? `${avg} ★` : '—', icon: TrendingUp },
          { label: 'Reported reviews', value: connected ? reviews.filter((r) => r.status === 'reported').length : '—', icon: Flag },
          { label: 'Removed', value: connected ? reviews.filter((r) => r.status === 'removed').length : '—', icon: Clock },
        ]}
      />
      <Tabs tabs={['All reviews', 'Reported reviews', 'Moderation history']} value={tab} onChange={setTab} />
      <DataTable
        key={tab}
        title={tab}
        subtitle="Moderation actions update the live customer catalog"
        record="reviews"
        columns={tab === 'Moderation history' ? ['Action ID', 'Review ID', 'Moderator', 'Action', 'Transition', 'Date'] : ['Review ID', 'Customer', 'Worker', 'Booking ID', 'Rating', 'Feedback', 'Date', 'Status']}
        filters={['published', 'reported', 'under_review', 'removed']}
        rows={tab === 'Moderation history' ? modLogs : reviewRows}
      />
    </main>
  );
}

export function ServicesPage() {
  const { connected, data, refresh } = useAdmin();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [skills, setSkills] = useState('');
  const [price, setPrice] = useState('299');
  const [saving, setSaving] = useState(false);

  const categories = data?.categories ?? [];
  const totalSkills = categories.reduce((s, c) => s + c.skills.length, 0);

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await upsertCategory({ name, skills, startingPrice: Number(price || 299) });
      await refresh();
      setOpen(false);
      setName('');
      setSkills('');
      toast.success('Service category saved to PostgreSQL');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save category');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: string, active: boolean) {
    try {
      await toggleCategoryStatus(id, !active);
      await refresh();
      toast.success(`Category ${!active ? 'activated' : 'paused'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  }

  const rows = useMemo<TableRowData[]>(() => {
    return categories.map((c) => {
      const status = c.active ? 'Active' : 'Inactive';
      return {
        id: c.id,
        status,
        searchText: `${c.name} ${c.skills.join(' ')}`,
        cells: [
          <span key="n" className="font-medium">{c.name}</span>,
          <span key="sk" className="text-xs text-muted-foreground">{c.skills.join(', ') || 'General'}</span>,
          formatCurrency(c.startingPrice),
          c.active ? 'Enabled in APKs' : 'Hidden',
          c.workerCount,
          <span key="st" className="wb-status">{status}</span>,
          <Button key="t" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => void handleToggle(c.id, c.active)}>
            {c.active ? 'Disable' : 'Enable'}
          </Button>,
        ],
      };
    });
  }, [categories]);

  return (
    <main className="wb-content">
      <PageHeading
        title="Service categories"
        description="The shared service catalog for your partner and customer apps."
        action={<Button className="text-xs" disabled={!connected} onClick={() => setOpen(true)}><Plus />Add category</Button>}
      />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total categories', value: connected ? categories.length : '—', icon: Shapes },
          { label: 'Active categories', value: connected ? categories.filter((c) => c.active).length : '—', icon: CircleCheck },
          { label: 'Inactive categories', value: connected ? categories.filter((c) => !c.active).length : '—', icon: Clock },
          { label: 'Defined skills', value: connected ? totalSkills : '—', icon: HardHat },
        ]}
      />
      <DataTable
        title="Service catalog"
        record="categories"
        columns={['Category', 'Skills', 'Starting price', 'Service availability', 'Workers', 'Status', 'Actions']}
        filters={['Active', 'Inactive']}
        rows={rows}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add service category</DialogTitle>
            <DialogDescription>Saved directly into the shared PostgreSQL service_categories table.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory}>
            <label htmlFor="category-name" className="wb-field-label">Category name</label>
            <input id="category-name" className="wb-field" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Electrician" />
            <label htmlFor="category-skills" className="wb-field-label">Skills (comma separated)</label>
            <input id="category-skills" className="wb-field" required value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="e.g. Wiring, installation, repair" />
            <label htmlFor="category-price" className="wb-field-label">Starting price (₹)</label>
            <input id="category-price" className="wb-field" type="number" min="0" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="299" />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export function NotificationsPage() {
  const { connected, data, refresh } = useAdmin();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('All announcements');
  const [audience, setAudience] = useState('All eligible workers');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [sending, setSending] = useState(false);

  const announcements = data?.announcements ?? [];
  const sentCount = announcements.filter((a) => a.status === 'sent').length;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await sendAnnouncement({ title, message, audience, scheduledFor });
      await refresh();
      setOpen(false);
      setTitle('');
      setMessage('');
      setScheduledFor('');
      toast.success(`Announcement delivered to ${res.deliveredCount} user(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send announcement');
    } finally {
      setSending(false);
    }
  }

  const rows = useMemo<TableRowData[]>(() => {
    return announcements.map((a) => ({
      id: a.id,
      status: a.status,
      searchText: `${a.title} ${a.message} ${a.audience}`,
      cells: [
        a.title,
        a.audience,
        'Broadcast',
        a.scheduledFor || 'Immediate',
        formatDateTime(a.createdAt),
        a.deliveredCount,
        <span key="s" className="wb-status capitalize">{a.status}</span>,
      ],
    }));
  }, [announcements]);

  return (
    <main className="wb-content">
      <PageHeading
        title="Notification control center"
        description="Announcements and live alerts pushed to WorkBee Partner and Customer apps."
        action={<Button className="text-xs" disabled={!connected} onClick={() => setOpen(true)}><Plus />Create announcement</Button>}
      />
      <ConnectionBanner />
      <Stats
        items={[
          { label: 'Total announcements', value: connected ? announcements.length : '—', icon: Bell },
          { label: 'Scheduled', value: connected ? announcements.filter((a) => Boolean(a.scheduledFor)).length : '—', icon: Clock },
          { label: 'Delivered', value: connected ? sentCount : '—', icon: CircleCheck },
          { label: 'Delivery failures', value: connected ? 0 : '—', icon: Flag },
        ]}
      />
      <Tabs tabs={['All announcements', 'Scheduled', 'Delivery status']} value={tab} onChange={setTab} />
      <DataTable
        title={tab}
        subtitle="Broadcasting writes notifications directly into each matching user’s feed"
        record="announcements"
        columns={['Title', 'Audience', 'Type', 'Scheduled for', 'Sent at', 'Delivered', 'Status']}
        filters={['sent', 'scheduled', 'draft', 'failed']}
        rows={rows}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create announcement</DialogTitle>
            <DialogDescription>Delivers immediately to matching WorkBee Partner and/or Customer accounts.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSend}>
            <label className="wb-field-label" htmlFor="audience">Audience</label>
            <select id="audience" className="wb-field" value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option>All eligible workers</option>
              <option>All customers</option>
              <option>All workers and customers</option>
            </select>
            <label htmlFor="notice-title" className="wb-field-label">Title</label>
            <input id="notice-title" className="wb-field" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" />
            <label htmlFor="notice-message" className="wb-field-label">Message</label>
            <textarea id="notice-message" className="wb-field min-h-24" required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your announcement…" />
            <label htmlFor="notice-date" className="wb-field-label">Schedule note (optional)</label>
            <input id="notice-date" className="wb-field" type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={sending}><Send />{sending ? 'Sending…' : 'Send announcement'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
