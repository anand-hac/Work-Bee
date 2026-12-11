import { useMemo, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, ChevronDown, ArrowUpRight, Database, Download, Inbox, Search, ChevronLeft, ChevronRight, SlidersHorizontal, ChartNoAxesCombined, RefreshCw, CheckCircle2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { API_BASE_URL } from '@/lib/workbee/api';
import { buildPresetRange, downloadCsv, formatDateTime, useAdmin } from '@/lib/workbee/store';

export interface TableRowData {
  id: string;
  status?: string;
  searchText?: string;
  cells: ReactNode[];
  sortValues?: (string | number)[];
}

export function ConnectionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { connected, session, data, refresh, signOut } = useAdmin();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="wb-empty-icon"><Database size={21} /></div>
          <DialogTitle>{connected ? 'WorkBee PostgreSQL Connected' : 'Connect to WorkBee Database'}</DialogTitle>
          <DialogDescription>
            {connected
              ? 'Live synchronization is active with the shared PostgreSQL backend used by both Android apps.'
              : 'Sign in with your administrator credentials to manage live workers, customers, and bookings.'}
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border border-border bg-muted p-4 text-xs leading-6 space-y-1">
          <div><strong>API Endpoint:</strong> {API_BASE_URL}</div>
          <div><strong>Database:</strong> Cloud PostgreSQL (Neon)</div>
          <div><strong>Admin Session:</strong> {session ? `${session.name} (${session.email})` : 'Not signed in'}</div>
          {data && (
            <div><strong>Records Loaded:</strong> {data.workers.length} workers · {data.customers.length} customers · {data.bookings.length} bookings</div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          {connected ? (
            <>
              <Button variant="outline" size="sm" onClick={() => { void refresh(); onOpenChange(false); }}>
                <RefreshCw className="size-3.5" /> Sync now
              </Button>
              <Button variant="outline" size="sm" onClick={() => { signOut(); onOpenChange(false); }}>
                Sign out
              </Button>
              <Button size="sm" onClick={() => onOpenChange(false)}>Done</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Close</Button>
              <Button size="sm" asChild onClick={() => onOpenChange(false)}>
                <Link to="/auth">Admin sign in <ArrowUpRight className="size-3.5" /></Link>
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ConnectionAction({ children = 'Connection details', variant = 'outline', size = 'sm' }: { children?: ReactNode; variant?: 'outline' | 'default' | 'ghost'; size?: 'sm' | 'default' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>{children}</Button>
      <ConnectionDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ConnectionBanner() {
  const { connected, session, data, loading, error, lastSyncedAt, refresh } = useAdmin();
  if (connected && data) {
    return (
      <div className="wb-connection" style={{ background: 'var(--wb-teal-soft)', borderColor: 'color-mix(in oklch, var(--wb-teal) 25%, var(--border))' }}>
        <CheckCircle2 size={16} />
        <div className="wb-connection-text">
          <strong>PostgreSQL live sync active.</strong>
          <span>{data.workers.length} workers · {data.customers.length} customers · {data.bookings.length} bookings · Synced {formatDateTime(lastSyncedAt)}</span>
        </div>
        <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>
    );
  }
  return (
    <div className="wb-connection">
      <Database size={16} />
      <div className="wb-connection-text">
        <strong>{session ? (error || 'Connecting to WorkBee PostgreSQL…') : 'Admin sign-in required.'}</strong>
        <span>{session ? 'Attempting to sync with live database.' : 'Sign in to view and manage live Partner and Customer records.'}</span>
      </div>
      {session ? (
        <Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Retry
        </Button>
      ) : (
        <Button variant="ghost" size="sm" asChild>
          <Link to="/auth">Sign in <ArrowUpRight size={13} /></Link>
        </Button>
      )}
    </div>
  );
}

export function DateFilter() {
  const { dateRange, setDateRange } = useAdmin();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');

  return (
    <>
      <Button variant="outline" className="text-xs" onClick={() => setOpen(true)}>
        <CalendarDays />{dateRange.label}<ChevronDown className="size-3" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Date range</DialogTitle>
            <DialogDescription>Filter records and analytics across this reporting period.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1">
            {['Today', 'Last 7 days', 'Last 30 days', 'Last 90 days', 'All time', 'Custom range'].map((label) => (
              <Button
                key={label}
                variant={dateRange.label === label ? 'secondary' : 'ghost'}
                className="justify-start"
                onClick={() => {
                  if (label === 'Custom range') {
                    setCustom(true);
                  } else {
                    setDateRange(buildPresetRange(label));
                    setOpen(false);
                    setCustom(false);
                  }
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          {custom && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!start || !end || start > end) {
                  setError('Choose an end date on or after the start date.');
                  return;
                }
                const startMs = new Date(`${start}T00:00:00`).getTime();
                const endMs = new Date(`${end}T23:59:59`).getTime();
                setDateRange({ label: `${start} – ${end}`, startMs, endMs });
                setOpen(false);
                setError('');
              }}
            >
              <label className="wb-field-label" htmlFor="range-start">Start date</label>
              <input className="wb-field" id="range-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
              <label className="wb-field-label" htmlFor="range-end">End date</label>
              <input className="wb-field" id="range-end" type="date" required value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
              {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
              <Button className="mt-4 w-full" type="submit">Apply range</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PageHeading({ title, description, eyebrow, action, onExport }: { title: string; description: string; eyebrow?: string; action?: ReactNode; onExport?: () => void }) {
  const { data, connected } = useAdmin();
  const handleExport = () => {
    if (onExport) {
      onExport();
      return;
    }
    if (!data) return;
    downloadCsv(
      'workbee-bookings-report.csv',
      ['Code', 'Customer', 'Worker', 'Category', 'Skill', 'Area', 'Status', 'Amount', 'Created At'],
      data.bookings.map((b) => [b.code, b.customerName, b.workerName, b.category, b.skill, b.area, b.status, b.amount, new Date(b.createdAt).toISOString()]),
    );
  };
  return (
    <div className="wb-page-heading">
      <div>
        {eyebrow && <div className="wb-eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="wb-actions">
        <DateFilter />
        {action ?? (
          connected ? (
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download />Export report
            </Button>
          ) : (
            <ConnectionAction variant="outline"><Download />Export report</ConnectionAction>
          )
        )}
      </div>
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value?: string | number; note?: string; icon: LucideIcon; to?: '/' | '/workers' | '/customers' | '/bookings' | '/payments' | '/assignments' | '/verification' }[] }) {
  const { connected } = useAdmin();
  return (
    <div className="wb-stats">
      {items.map(({ label, value, note, icon: Icon, to }) => (
        <div className="wb-stat" key={label}>
          <div className="wb-stat-label">
            <span>{label}</span>
            {to ? (
              <Link to={to} className="wb-stat-icon" aria-label={`View ${label.toLowerCase()}`}><Icon size={16} /></Link>
            ) : (
              <div className="wb-stat-icon"><Icon size={16} /></div>
            )}
          </div>
          <div className="wb-stat-value">{value !== undefined ? value : (connected ? 0 : '—')}</div>
          <div className="wb-stat-bottom"><Database size={11} />{note ?? (connected ? 'Live PostgreSQL' : 'Awaiting sign-in')}</div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title = 'No records available', description = 'No matching records found in the database.', icon: Icon = Inbox }: { title?: string; description?: string; icon?: LucideIcon }) {
  return (
    <div className="wb-empty">
      <div className="wb-empty-icon"><Icon size={20} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export interface ChartPoint {
  label: string;
  a: number;
  b: number;
}

export function EmptyChart({
  title = 'Platform activity',
  subtitle = 'Worker and customer registrations',
  legend = ['Workers', 'Customers'],
  series,
}: {
  title?: string;
  subtitle?: string;
  legend?: string[];
  series?: ChartPoint[] | undefined;
}) {
  const [mode, setMode] = useState<'Daily' | 'Weekly'>('Daily');
  const activeSeries = useMemo(() => {
    if (!series || series.length === 0) return [];
    if (mode === 'Daily') return series.slice(-7);
    const chunkSize = Math.max(1, Math.ceil(series.length / 4));
    const grouped: ChartPoint[] = [];
    for (let i = 0; i < series.length; i += chunkSize) {
      const slice = series.slice(i, i + chunkSize);
      grouped.push({
        label: `Week ${grouped.length + 1}`,
        a: slice.reduce((s, p) => s + p.a, 0),
        b: slice.reduce((s, p) => s + p.b, 0),
      });
    }
    return grouped;
  }, [series, mode]);

  const maxVal = useMemo(() => {
    const m = activeSeries.reduce((acc, p) => Math.max(acc, p.a, p.b), 0);
    return m > 0 ? Math.max(4, Math.ceil(m / 4) * 4) : 4;
  }, [activeSeries]);

  const hasData = activeSeries.some((p) => p.a > 0 || p.b > 0);

  return (
    <section className="wb-panel">
      <div className="wb-panel-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className="wb-segment">
          {(['Daily', 'Weekly'] as const).map((m) => (
            <Button key={m} variant="ghost" size="sm" className={`h-6 px-2 text-[9px] ${m === mode ? 'selected' : ''}`} onClick={() => setMode(m)}>
              {m}
            </Button>
          ))}
        </div>
      </div>
      <div className="wb-chart">
        <div className="wb-chart-lines">
          {[maxVal, Math.round(maxVal * 0.75), Math.round(maxVal * 0.5), Math.round(maxVal * 0.25), 0].map((n, idx) => (
            <div className="wb-chart-line" key={idx}><span>{hasData ? n : '—'}</span></div>
          ))}
        </div>
        {hasData ? (
          <div className="absolute inset-0 left-9 bottom-6 flex items-end justify-between gap-2 px-2">
            {activeSeries.map((pt) => (
              <div key={pt.label} className="flex-1 h-full flex items-end justify-center gap-1 group" title={`${pt.label}: ${pt.a} / ${pt.b}`}>
                <div
                  className="w-3 rounded-t bg-primary transition-all"
                  style={{ height: `${Math.max(4, Math.round((pt.a / maxVal) * 100))}%` }}
                />
                <div
                  className="w-3 rounded-t bg-[var(--wb-teal)] transition-all"
                  style={{ height: `${Math.max(4, Math.round((pt.b / maxVal) * 100))}%` }}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="wb-chart-empty">
            <div className="chart-empty-icon"><ChartNoAxesCombined size={23} /></div>
            <strong>No activity in selected range</strong>
            <span>New {mode.toLowerCase()} records will plot automatically</span>
          </div>
        )}
        <div className="wb-chart-labels">
          {(activeSeries.length > 0
            ? activeSeries.map((p) => p.label)
            : mode === 'Daily'
              ? ['Day 1', 'Day 5', 'Day 10', 'Day 15', 'Day 20', 'Day 25', 'Day 30']
              : ['Week 1', 'Week 2', 'Week 3', 'Week 4']
          ).map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </div>
      <div className="wb-chart-legend">
        {legend.map((l) => <span key={l}><i />{l}</span>)}
      </div>
    </section>
  );
}

export function Distribution({
  title = 'Booking breakdown',
  subtitle = 'Status distribution across all bookings',
  labels = ['Completed', 'Ongoing', 'Pending', 'Cancelled'],
  counts,
  centerValue,
  centerLabel,
}: {
  title?: string;
  subtitle?: string;
  labels?: string[];
  counts?: number[] | undefined;
  centerValue?: string | number | undefined;
  centerLabel?: string | undefined;
}) {
  const total = counts ? counts.reduce((s, n) => s + n, 0) : 0;
  const ringColors = ['var(--wb-success)', 'var(--wb-teal)', 'var(--primary)', '#94a3b8'];
  const ringBackground = useMemo(() => {
    if (!counts || total <= 0) return 'var(--muted)';
    let cursor = 0;
    const stops: string[] = [];
    counts.forEach((cnt, idx) => {
      if (cnt <= 0) return;
      const pct = (cnt / total) * 100;
      const color = ringColors[idx % ringColors.length] ?? 'var(--muted)';
      stops.push(`${color} ${cursor.toFixed(2)}% ${(cursor + pct).toFixed(2)}%`);
      cursor += pct;
    });
    return stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : 'var(--muted)';
  }, [counts, total]);

  return (
    <section className="wb-panel">
      <div className="wb-panel-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <SlidersHorizontal size={14} className="text-muted-foreground" />
      </div>
      <div className="wb-donut" style={{ background: ringBackground }}>
        <div className="wb-donut-inner">
          <strong>{centerValue !== undefined ? centerValue : (counts ? total : '—')}</strong>
          <small>{centerLabel ?? (counts ? 'Total records' : 'No live data')}</small>
        </div>
      </div>
      <div className="wb-category-list">
        {labels.map((label, i) => {
          const cnt = counts?.[i];
          return (
            <div key={label} className="wb-category-row">
              <i className={`wb-dot ${i === 0 ? 'bg-success' : i === 1 ? 'bg-teal' : i === 2 ? 'bg-primary' : ''}`} />
              <span>{label}</span>
              <span className="font-medium text-foreground">{cnt !== undefined ? cnt : '—'}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DataTable({
  title,
  subtitle,
  columns,
  filters = ['All statuses'],
  record = 'records',
  compact = false,
  action,
  rows,
}: {
  title: string;
  subtitle?: string;
  columns: string[];
  filters?: readonly string[];
  record?: string;
  compact?: boolean;
  action?: ReactNode;
  rows?: TableRowData[] | undefined;
}) {
  const { connected } = useAdmin();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All statuses');
  const [sortColIdx, setSortColIdx] = useState<number>(-1);
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = compact ? 6 : 10;

  const filtered = useMemo(() => {
    const base = rows ?? [];
    const q = query.trim().toLowerCase();
    const res = base.filter((row) => {
      if (filter !== 'All statuses' && row.status && row.status.toLowerCase() !== filter.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = (row.searchText || row.id).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortColIdx >= 0) {
      return [...res].sort((a, b) => {
        const av = a.sortValues?.[sortColIdx] ?? '';
        const bv = b.sortValues?.[sortColIdx] ?? '';
        if (typeof av === 'number' && typeof bv === 'number') {
          return ascending ? av - bv : bv - av;
        }
        return ascending
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
    }
    return res;
  }, [rows, filter, query, sortColIdx, ascending]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <section className="wb-panel">
      <div className="wb-panel-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {!compact && (
        <div className="wb-table-tools">
          <div className="wb-search-field">
            <Search size={14} />
            <input
              aria-label={`Search ${record}`}
              placeholder={`Search ${record}…`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label={`Filter ${record} by status`}
            className="wb-field w-auto max-w-full"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option>All statuses</option>
            {filters.filter((f) => f !== 'All statuses').map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
      )}
      <div className="wb-table-scroll">
        <table className="wb-table">
          <thead>
            <tr>
              {columns.map((c, idx) => (
                <th key={c} aria-sort={sortColIdx === idx ? (ascending ? 'ascending' : 'descending') : 'none'}>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 text-[9px] font-medium hover:bg-transparent"
                    onClick={() => {
                      setAscending(sortColIdx === idx ? !ascending : true);
                      setSortColIdx(idx);
                    }}
                  >
                    {c}{sortColIdx === idx && <ChevronDown className={ascending ? 'rotate-180' : ''} />}
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState
                    title={query ? `No results for “${query}”` : filter !== 'All statuses' ? `No ${filter.toLowerCase()} ${record} found` : `No ${record} recorded yet`}
                    description={connected ? 'Records matching this view will appear here automatically.' : 'Sign in to load live records from PostgreSQL.'}
                  />
                </td>
              </tr>
            ) : (
              paged.map((row) => (
                <tr key={row.id} className="border-b border-border/60 hover:bg-muted/40 transition-colors">
                  {row.cells.map((cell, ci) => (
                    <td key={`${row.id}-${ci}`}>{cell}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {!compact && (
        <div className="wb-table-footer">
          <span>
            {filtered.length === 0
              ? '0 records'
              : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} of ${filtered.length}`}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft />
            </Button>
            <span>{safePage} / {totalPages}</span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="wb-tabs" role="tablist">
      {tabs.map((t) => (
        <Button role="tab" aria-selected={t === value} key={t} variant="ghost" className={`wb-tab ${value === t ? 'selected' : ''}`} onClick={() => onChange(t)}>
          {t}
        </Button>
      ))}
    </div>
  );
}
