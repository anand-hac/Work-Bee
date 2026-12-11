import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Database, ShieldCheck, SlidersHorizontal, Bell, CreditCard, HardHat, Lock, Check, Plus, KeyRound, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { API_BASE_URL, changeAdminPassword, savePlatformSetting, upsertAdminAccount } from '@/lib/workbee/api';
import { matchingWeights as defaultWeights } from '@/lib/workbee/config';
import { formatDateTime, useAdmin } from '@/lib/workbee/store';
import { Brand } from './brand';
import { ConnectionAction, ConnectionBanner, DataTable, PageHeading, Tabs, type TableRowData } from './primitives';

export function SettingsPage() {
  const { connected, session, data, refresh } = useAdmin();
  const [tab, setTab] = useState('General');
  const [weights, setWeights] = useState<Record<string, number>>({ ...defaultWeights });
  const [feePercent, setFeePercent] = useState(10);
  const [timeoutSec, setTimeoutSec] = useState(120);
  const [retryLimit, setRetryLimit] = useState(3);
  const [saving, setSaving] = useState(false);

  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRole, setAdminRole] = useState('Worker manager');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    if (!data?.settings) return;
    setWeights({ ...data.settings.matchingWeights });
    setFeePercent(data.settings.platformFeePercent ?? 10);
    setTimeoutSec(data.settings.assignmentControls.requestTimeoutSec ?? 120);
    setRetryLimit(data.settings.assignmentControls.retryLimit ?? 3);
  }, [data]);

  const adminRows = useMemo<TableRowData[]>(() => {
    return (data?.admins ?? []).map((a) => ({
      id: a.id,
      status: a.role,
      searchText: `${a.name} ${a.email} ${a.role}`,
      cells: [
        a.name,
        a.email,
        <span key="r" className="wb-status">{a.role}</span>,
        formatDateTime(a.lastActiveAt),
        <span key="st" className="wb-status">{a.active ? 'Active' : 'Disabled'}</span>,
        a.id === session?.id ? <span key="me" className="text-[11px] text-muted-foreground">Current</span> : 'Active',
      ],
    }));
  }, [data, session]);

  const auditRows = useMemo<TableRowData[]>(() => {
    return (data?.auditLogs ?? []).map((l) => ({
      id: l.id,
      status: l.action,
      searchText: `${l.actor} ${l.action} ${l.recordType} ${l.recordId}`,
      cells: [
        formatDateTime(l.createdAt),
        l.actor,
        l.action,
        `${l.recordType}:${l.recordId}`,
        l.previousValue || '—',
        l.newValue || '—',
      ],
    }));
  }, [data]);

  async function handleSaveWeights() {
    setSaving(true);
    try {
      await savePlatformSetting('matchingWeights', weights);
      await refresh();
      toast.success('Matching weights saved to PostgreSQL');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save weights');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveControls() {
    setSaving(true);
    try {
      await savePlatformSetting('assignmentControls', {
        ...(data?.settings.assignmentControls ?? {}),
        requestTimeoutSec: timeoutSec,
        retryLimit,
      });
      await savePlatformSetting('platformFeePercent', feePercent);
      await refresh();
      toast.success('Platform controls saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await upsertAdminAccount({ name: adminName, email: adminEmail, role: adminRole, password: adminPassword });
      await refresh();
      setAddAdminOpen(false);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      toast.success('Administrator account saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add administrator');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="wb-content">
      <PageHeading
        title="Platform settings"
        description="Configuration, shared connections, and secure administration."
        action={<ConnectionAction variant="outline"><Database />Connection details</ConnectionAction>}
      />
      <ConnectionBanner />
      <Tabs tabs={['General', 'Workers', 'Assignments', 'Payments', 'Notifications', 'Security']} value={tab} onChange={setTab} />

      {tab === 'General' && (
        <div className="wb-settings-grid">
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Platform identity</h2><p>WorkBee centralized administration</p></div></div>
            <div className="wb-setting-body">
              <div className="wb-setting-row"><span>Platform name</span><strong>WorkBee Admin</strong></div>
              <div className="wb-setting-row"><span>Primary accent</span><span className="flex gap-2 items-center"><i className="h-4 w-4 rounded bg-primary" />Golden yellow</span></div>
              <div className="wb-setting-row"><span>Connected applications</span><span className="text-muted-foreground text-[11px]">Partner APK · Customer APK</span></div>
              <div className="wb-setting-row"><span>Workspace mode</span><span className="wb-status">{connected ? 'Live Cloud PostgreSQL' : 'Sign in required'}</span></div>
            </div>
          </section>
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Shared platform connection</h2><p>One cloud database for Admin, Partner, and Customer apps</p></div><Database size={19} /></div>
            <div className="wb-setting-body">
              <div className="wb-setting-row"><span>API Endpoint</span><span className="text-xs font-mono">{API_BASE_URL}</span></div>
              <div className="wb-setting-row"><span>Database status</span><span className="wb-status">{connected ? 'Connected (Neon Postgres)' : 'Not signed in'}</span></div>
              <div className="wb-setting-row"><span>Polling sync</span><span className="wb-status">{connected ? 'Every 10 seconds' : 'Paused'}</span></div>
              <div className="mt-4"><ConnectionAction variant="default">Inspect connection</ConnectionAction></div>
            </div>
          </section>
        </div>
      )}

      {tab === 'Workers' && (
        <section className="wb-panel">
          <div className="wb-panel-header"><div><h2>Worker requirements</h2><p>Partner eligibility and verification rules enforced across WorkBee</p></div><HardHat size={18} /></div>
          <div className="wb-setting-body">
            {[
              ['Verification flow', 'Partner submits profile -> Admin verifies in Chamber 01'],
              ['Profile persistence', 'PostgreSQL workers & uploaded_files tables'],
              ['Default service radius', '15 km (configurable per partner in Partner APK)'],
              ['Availability toggle', 'Real-time online/offline synced via /api/partner/online'],
              ['Account suspension', 'Immediately hides partner from Customer catalog'],
            ].map(([k, v]) => (
              <div className="wb-setting-row" key={k}><span>{k}</span><span className="text-[11px] text-muted-foreground text-right">{v}</span></div>
            ))}
          </div>
        </section>
      )}

      {tab === 'Assignments' && (
        <div className="wb-settings-grid">
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Matching weights</h2><p>Editable platform configuration stored in PostgreSQL</p></div><SlidersHorizontal size={18} /></div>
            <div className="wb-setting-body">
              {Object.entries(weights).map(([key, value]) => (
                <div className="wb-setting-row" key={key}>
                  <span className="capitalize">{key}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="wb-field w-20 text-right"
                      value={value}
                      onChange={(e) => setWeights((prev) => ({ ...prev, [key]: Number(e.target.value || 0) }))}
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
              ))}
              <div className="mt-4 flex justify-end">
                <Button size="sm" disabled={!connected || saving} onClick={() => void handleSaveWeights()}>
                  {saving ? <LoaderCircle className="animate-spin size-3.5" /> : null} Save weights
                </Button>
              </div>
            </div>
          </section>
          <section className="wb-panel">
            <div className="wb-panel-header"><div><h2>Assignment controls</h2><p>Stored in platform_settings table</p></div><ShieldCheck size={18} /></div>
            <div className="wb-setting-body">
              <div className="wb-setting-row">
                <span>Request timeout (seconds)</span>
                <input type="number" className="wb-field w-24 text-right" value={timeoutSec} onChange={(e) => setTimeoutSec(Number(e.target.value || 60))} />
              </div>
              <div className="wb-setting-row">
                <span>Candidate retry limit</span>
                <input type="number" className="wb-field w-24 text-right" value={retryLimit} onChange={(e) => setRetryLimit(Number(e.target.value || 1))} />
              </div>
              <div className="wb-setting-row">
                <span>Platform fee (%)</span>
                <input type="number" className="wb-field w-24 text-right" value={feePercent} onChange={(e) => setFeePercent(Number(e.target.value || 0))} />
              </div>
              <div className="mt-4 flex justify-end">
                <Button size="sm" disabled={!connected || saving} onClick={() => void handleSaveControls()}>Save controls</Button>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'Payments' && (
        <section className="wb-panel">
          <div className="wb-panel-header"><div><h2>Payment configuration</h2><p>Cash & in-person settlement tracking across Customer and Partner APKs</p></div><CreditCard size={18} /></div>
          <div className="wb-setting-body">
            <div className="wb-setting-row"><span>Active payment methods</span><span className="text-xs text-muted-foreground">Cash / UPI on completion</span></div>
            <div className="wb-setting-row"><span>Configured platform fee</span><strong>{feePercent}%</strong></div>
            <div className="wb-setting-row"><span>Arrival OTP protection</span><span className="wb-status">4-digit OTP (10m expiry, max 3 tries)</span></div>
          </div>
        </section>
      )}

      {tab === 'Notifications' && (
        <section className="wb-panel">
          <div className="wb-panel-header"><div><h2>Notification delivery</h2><p>Shared PostgreSQL notifications feed polled live by both APKs</p></div><Bell size={18} /></div>
          <div className="wb-setting-body">
            <div className="wb-setting-row"><span>Delivery channel</span><span className="text-xs text-muted-foreground">PostgreSQL notifications table</span></div>
            <div className="wb-setting-row"><span>Job & verification alerts</span><span className="wb-status">Automatic</span></div>
            <div className="wb-setting-row"><span>Broadcast announcements</span><span className="wb-status">Enabled via Notifications page</span></div>
          </div>
        </section>
      )}

      {tab === 'Security' && (
        <>
          <section className="wb-panel">
            <div className="wb-panel-header">
              <div><h2>Access & security</h2><p>HMAC-signed administrator sessions stored in PostgreSQL</p></div>
              <Button size="sm" variant="outline" disabled={!connected} onClick={() => setAddAdminOpen(true)}><Plus />Add administrator</Button>
            </div>
            <div className="wb-setting-body">
              <div className="wb-setting-row"><span>Authentication</span><span className="wb-status">{connected ? 'Signed in' : 'Signed out'}</span></div>
              <div className="wb-setting-row"><span>Current admin session</span><span className="text-xs text-muted-foreground">{session ? `${session.email} (${session.role})` : 'None'}</span></div>
              <div className="wb-setting-row"><span>Audit logging</span><span className="wb-status">Active ({data?.auditLogs.length ?? 0} recent entries)</span></div>
            </div>
          </section>
          <div className="mt-5">
            <DataTable
              title="Administrators & roles"
              record="administrators"
              columns={['Administrator', 'Email', 'Role', 'Last active', 'Status', 'Access']}
              filters={['Super admin', 'Worker manager', 'Customer manager', 'Finance manager', 'Support manager']}
              rows={adminRows}
            />
          </div>
          <div className="mt-5">
            <DataTable
              title="Admin audit log"
              record="actions"
              columns={['Timestamp', 'Administrator', 'Action', 'Record', 'Previous value', 'New value']}
              rows={auditRows}
            />
          </div>
        </>
      )}

      <Dialog open={addAdminOpen} onOpenChange={setAddAdminOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add or update administrator</DialogTitle>
            <DialogDescription>Creates a PostgreSQL admin account with hashed credentials.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddAdmin}>
            <label className="wb-field-label" htmlFor="adm-name">Full name</label>
            <input id="adm-name" className="wb-field" required value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="e.g. Operations Lead" />
            <label className="wb-field-label" htmlFor="adm-email">Email</label>
            <input id="adm-email" type="email" className="wb-field" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="lead@workbee.com" />
            <label className="wb-field-label" htmlFor="adm-role">Role</label>
            <select id="adm-role" className="wb-field" value={adminRole} onChange={(e) => setAdminRole(e.target.value)}>
              <option>Worker manager</option>
              <option>Customer manager</option>
              <option>Finance manager</option>
              <option>Support manager</option>
              <option>Super admin</option>
            </select>
            <label className="wb-field-label" htmlFor="adm-pass">Initial password</label>
            <input id="adm-pass" type="password" className="wb-field" required minLength={6} value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Minimum 6 characters" />
            <Button className="mt-5 w-full" type="submit" disabled={saving}>Save administrator</Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

export function AuthPage({ reset = false }: { reset?: boolean }) {
  const { signIn, session } = useAdmin();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@workbee.com');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (reset) {
        await changeAdminPassword(currentPassword, newPassword);
        toast.success('Admin password updated');
        void navigate({ to: '/' });
      } else {
        await signIn(email, password);
        toast.success('Signed in to WorkBee Admin');
        void navigate({ to: '/' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wb-login">
      <section className="wb-login-brand">
        <Brand />
        <div>
          <div className="mb-8 text-primary"><ShieldCheck size={58} strokeWidth={1.3} /></div>
          <h1>One platform.<br />Two chambers.<br /><span className="text-primary">Total clarity.</span></h1>
          <p>The command center for your WorkBee workforce, customers, and daily operations.</p>
        </div>
        <div className="flex gap-2 items-center text-[11px] text-wb-sidebar-muted"><Lock size={14} />Secure WorkBee administration</div>
      </section>
      <section className="wb-login-form">
        <div className="wb-empty-icon"><ShieldCheck size={21} /></div>
        <h2>{reset ? 'Update admin password' : 'Welcome to WorkBee'}</h2>
        <p>{reset ? 'Set a new password for your signed-in administrator account.' : 'Sign in to manage your live PostgreSQL database.'}</p>

        <form onSubmit={handleSubmit}>
          {reset ? (
            <>
              {!session && (
                <div className="rounded-md border border-border bg-yellow-soft p-3 text-[11px] leading-6 mb-3">
                  Sign in first before updating your password.
                </div>
              )}
              <label htmlFor="auth-current" className="wb-field-label">Current password</label>
              <input id="auth-current" className="wb-field" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Enter current password" required />
              <label htmlFor="auth-new" className="wb-field-label">New password</label>
              <input id="auth-new" className="wb-field" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required />
            </>
          ) : (
            <>
              <label htmlFor="auth-email" className="wb-field-label">Email address</label>
              <input id="auth-email" className="wb-field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@workbee.com" required />
              <label htmlFor="auth-password" className="wb-field-label">Password</label>
              <input id="auth-password" className="wb-field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required />
            </>
          )}

          {error && <p className="mt-3 text-xs text-destructive">{error}</p>}

          <Button disabled={busy || (reset && !session)} type="submit" className="mt-5 w-full">
            {busy ? <LoaderCircle className="animate-spin size-4" /> : <KeyRound className="size-4" />}
            {reset ? 'Update password' : 'Sign in to WorkBee Admin'}
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between">
          <ConnectionAction variant="outline">Connection info</ConnectionAction>
          <Button variant="ghost" size="sm" onClick={() => void navigate({ to: '/' })}>Back to dashboard</Button>
        </div>
        <p className="mt-5 flex gap-2 items-center text-[10px] text-muted-foreground"><Check size={13} />Connected to {API_BASE_URL}</p>
      </section>
    </main>
  );
}
