import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Activity, AlertCircle, ArrowDownToLine, Check, ChevronRight, CircleHelp, Clock3,
  Database, FileJson2, HardDrive, Info, Laptop, ListFilter,
  LockKeyhole, Network, Plus, RefreshCw, Search, Server, Shield, Trash2, Upload,
  UserRound, X,
} from 'lucide-react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();
const STORAGE_KEY = 'veklom.endpoint-bouncer.snapshot.v1';
const LOCATIONS_KEY = 'veklom.endpoint-bouncer.locations.v1';
const ACCESS_NOTES_KEY = 'veklom.endpoint-bouncer.access-notes.v1';
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_ROWS_PER_GROUP = 10_000;

type Snapshot = {
  schemaVersion?: string | number;
  collectedAt?: string;
  deviceName?: string;
  operatingSystem?: string;
  processes?: Record<string, unknown>[];
  services?: Record<string, unknown>[];
  scheduledTasks?: Record<string, unknown>[];
  startupEntries?: Record<string, unknown>[];
  networkEndpoints?: Record<string, unknown>[];
  localAccounts?: Record<string, unknown>[];
  collectionWarnings?: string[];
  [key: string]: unknown;
};
type ProtectedLocation = { id: string; label: string; path: string };
type AccessNote = {
  id: string;
  name: string;
  category: string;
  state: string;
  source: string;
};
type Group = { key: keyof Snapshot; label: string; icon: typeof Activity; fields: { key: string; label: string }[] };

const groups: Group[] = [
  { key: 'processes', label: 'Processes', icon: Activity, fields: [
    { key: 'pid', label: 'PID' }, { key: 'parentPid', label: 'Parent PID' }, { key: 'name', label: 'Name' },
    { key: 'executablePath', label: 'Executable path' }, { key: 'user', label: 'User' },
    { key: 'privilege', label: 'Privilege' }, { key: 'signerStatus', label: 'Signer status' },
  ] },
  { key: 'services', label: 'Services', icon: Server, fields: [
    { key: 'name', label: 'Name' }, { key: 'displayName', label: 'Display name' }, { key: 'state', label: 'State' },
    { key: 'startType', label: 'Start type' }, { key: 'account', label: 'Account' },
    { key: 'executablePath', label: 'Executable path' }, { key: 'signerStatus', label: 'Signer status' },
  ] },
  { key: 'scheduledTasks', label: 'Scheduled tasks', icon: Clock3, fields: [
    { key: 'name', label: 'Name' }, { key: 'taskPath', label: 'Task path' }, { key: 'state', label: 'State' },
    { key: 'principal', label: 'Principal' }, { key: 'executablePath', label: 'Executable path' },
  ] },
  { key: 'startupEntries', label: 'Startup', icon: RefreshCw, fields: [
    { key: 'name', label: 'Name' }, { key: 'source', label: 'Source' }, { key: 'executablePath', label: 'Executable path' },
  ] },
  { key: 'networkEndpoints', label: 'Network', icon: Network, fields: [
    { key: 'protocol', label: 'Protocol' }, { key: 'localAddress', label: 'Local address' }, { key: 'localPort', label: 'Local port' },
    { key: 'remoteAddress', label: 'Remote address' }, { key: 'remotePort', label: 'Remote port' },
    { key: 'state', label: 'State' }, { key: 'pid', label: 'PID' }, { key: 'processName', label: 'Process' },
  ] },
  { key: 'localAccounts', label: 'Accounts', icon: UserRound, fields: [
    { key: 'name', label: 'Name' }, { key: 'enabled', label: 'Enabled' }, { key: 'groups', label: 'Groups' },
  ] },
];

function readStored<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) as T : fallback;
  } catch {
    return fallback;
  }
}

function normalizeSnapshot(value: unknown): Snapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The file must contain a JSON object.');
  }
  const raw = value as Record<string, unknown>;
  if (raw.schemaVersion !== 1) {
    throw new Error('Unsupported snapshot schemaVersion. This app accepts version 1 only.');
  }
  const normalized: Snapshot = { schemaVersion: 1 };
  for (const key of ['collectedAt', 'deviceName', 'operatingSystem', 'collector'] as const) {
    const candidate = raw[key];
    if (candidate === undefined || candidate === null) continue;
    if (typeof candidate !== 'string' || candidate.length > 4096) {
      throw new Error(`${key} must be a short text value.`);
    }
    if (key === 'collectedAt' && Number.isNaN(Date.parse(candidate))) {
      throw new Error('collectedAt must be a valid date and time.');
    }
    normalized[key] = candidate;
  }
  if (raw.collectionWarnings !== undefined) {
    if (!Array.isArray(raw.collectionWarnings) || raw.collectionWarnings.length > 100 ||
      raw.collectionWarnings.some((item) => typeof item !== 'string' || item.length > 500)) {
      throw new Error('collectionWarnings must be a list of at most 100 short text messages.');
    }
    normalized.collectionWarnings = raw.collectionWarnings as string[];
  }
  for (const group of groups) {
    if (raw[group.key] === undefined) continue;
    const records = raw[group.key];
    if (!Array.isArray(records)) throw new Error(`${group.label} must be an array when provided.`);
    if (records.length > MAX_ROWS_PER_GROUP) {
      throw new Error(`${group.label} exceeds the ${MAX_ROWS_PER_GROUP.toLocaleString()} record limit.`);
    }
    normalized[group.key] = records.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`${group.label} record ${index + 1} must be an object.`);
      }
      const source = item as Record<string, unknown>;
      const safeRecord: Record<string, unknown> = {};
      for (const { key } of group.fields) {
        const field = source[key];
        if (field === undefined) continue;
        if (field === null) {
          safeRecord[key] = null;
          continue;
        }
        if (key === 'groups') {
          if (!Array.isArray(field) || field.length > 50 ||
            field.some((entry) => typeof entry !== 'string' || entry.length > 500)) {
            throw new Error(`${group.label} record ${index + 1} has an invalid groups list.`);
          }
          safeRecord[key] = field;
        } else if (['pid', 'parentPid', 'localPort', 'remotePort'].includes(key)) {
          const max = key.toLowerCase().includes('port') ? 65535 : 2147483647;
          if (typeof field !== 'number' || !Number.isInteger(field) || field < 0 || field > max) {
            throw new Error(`${group.label} record ${index + 1} has an invalid ${key}.`);
          }
          safeRecord[key] = field;
        } else if (key === 'enabled') {
          if (typeof field !== 'boolean') {
            throw new Error(`${group.label} record ${index + 1} has an invalid enabled value.`);
          }
          safeRecord[key] = field;
        } else {
          if (typeof field !== 'string' || field.length > 4096) {
            throw new Error(`${group.label} record ${index + 1} has an invalid ${key}.`);
          }
          safeRecord[key] = field;
        }
      }
      return safeRecord;
    });
  }
  return normalized;
}

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (Array.isArray(value)) return value.map((item) => typeof item === 'object' ? JSON.stringify(item) : String(item)).join(', ') || '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function AppHome() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => readStored(STORAGE_KEY, null));
  const [locations, setLocations] = useState<ProtectedLocation[]>(() => readStored(LOCATIONS_KEY, []));
  const [accessNotes, setAccessNotes] = useState<AccessNote[]>(() => readStored(ACCESS_NOTES_KEY, []));
  const [activeGroup, setActiveGroup] = useState<keyof Snapshot>('processes');
  const [query, setQuery] = useState('');
  const [label, setLabel] = useState('');
  const [path, setPath] = useState('');
  const [accessName, setAccessName] = useState('');
  const [accessCategory, setAccessCategory] = useState('Remote access');
  const [accessState, setAccessState] = useState('Unknown');
  const [accessSource, setAccessSource] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const currentGroup = groups.find((group) => group.key === activeGroup) ?? groups[0];

  useEffect(() => {
    try {
      if (snapshot) localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      setError('Browser storage is unavailable or full. Your latest import may not persist after closing this page.');
    }
  }, [snapshot]);
  useEffect(() => {
    try { localStorage.setItem(LOCATIONS_KEY, JSON.stringify(locations)); } catch { /* locations remain available for this session */ }
  }, [locations]);
  useEffect(() => {
    try { localStorage.setItem(ACCESS_NOTES_KEY, JSON.stringify(accessNotes)); } catch { /* notes remain available for this session */ }
  }, [accessNotes]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    if (!confirmClear) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmClear(false);
    };
    window.addEventListener('keydown', onKeyDown);
    clearButtonRef.current?.focus();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClear]);

  const rows = (snapshot?.[activeGroup] as Record<string, unknown>[] | undefined) ?? [];
  const filteredRows = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return term ? rows.filter((row) => JSON.stringify(row).toLocaleLowerCase().includes(term)) : rows;
  }, [rows, query]);
  const presentCount = groups.filter((group) => Array.isArray(snapshot?.[group.key])).length;
  const totalRows = groups.reduce((sum, group) => sum + ((snapshot?.[group.key] as unknown[] | undefined)?.length ?? 0), 0);

  async function handleImport(event: FormEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setError('');
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        throw new Error('This file exceeds the 10 MB import limit.');
      }
      const parsed: unknown = JSON.parse(await file.text());
      setSnapshot(normalizeSnapshot(parsed));
      setQuery('');
      setToast('Snapshot imported to this browser.');
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'Could not read this file as JSON. Your existing snapshot was left unchanged.' :
        `${cause instanceof Error ? cause.message : 'This snapshot could not be read.'} Your existing snapshot was left unchanged.`);
    }
  }

  function addLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanLabel = label.trim();
    const cleanPath = path.trim();
    if (!cleanLabel || !cleanPath) return;
    setLocations((current) => [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, label: cleanLabel, path: cleanPath }, ...current]);
    setLabel('');
    setPath('');
    setToast('Protected location label saved locally.');
  }

  function addAccessNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = accessName.trim();
    const cleanSource = accessSource.trim();
    if (!cleanName) return;
    setAccessNotes((current) => [{
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      category: accessCategory,
      state: accessState,
      source: cleanSource,
    }, ...current]);
    setAccessName('');
    setAccessSource('');
    setToast('Access note saved locally.');
  }

  function exportSnapshot() {
    if (!snapshot) return;
    const fileBlob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(fileBlob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `veklom-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('Snapshot downloaded.');
  }

  function clearData() {
    setSnapshot(null);
    setQuery('');
    setConfirmClear(false);
    setToast('Imported snapshot cleared from this browser.');
  }

  const collectedDate = snapshot?.collectedAt ? new Date(snapshot.collectedAt) : null;
  const collectedDisplay = collectedDate && !Number.isNaN(collectedDate.getTime())
    ? collectedDate.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : snapshot?.collectedAt ? String(snapshot.collectedAt) : null;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Shield size={19} strokeWidth={2.2} /></div>
          <div><div className="brand-name">veklom</div><div className="brand-sub">Endpoint Bouncer</div></div>
        </div>
        <div className="side-label">Workspace</div>
        <nav aria-label="Workspace navigation">
          <a className="nav-item active" href="#inventory"><Laptop /><span>Device inventory</span></a>
          <a className="nav-item" href="#locations"><LockKeyhole /><span>Protected locations</span></a>
          <a className="nav-item" href="#access-notes"><Network /><span>Access notes</span></a>
          <a className="nav-item" href="#coverage"><ListFilter /><span>Collection coverage</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="side-label">Privacy by design</div>
          <div className="privacy-card">
            <strong><LockKeyhole size={14} /> This stays on your device</strong>
            <p>Imported metadata and labels are stored in this browser only. Nothing is uploaded or monitored live.</p>
          </div>
        </div>
        <div className="mobile-menu"><HardDrive size={15} /> Owner workspace</div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumb">Owner workspace <ChevronRight size={13} /> Inventory</div>
          <div className="top-actions"><span className="local-badge"><span aria-hidden="true">●</span> Local-only storage</span><span className="mono">V 1.0</span></div>
        </header>
        <div className="page">
          <section className="hero">
            <div>
              <div className="eyebrow">Endpoint inventory / owner view</div>
              <h1>Know what was collected.</h1>
              <p>A clear, owner-controlled view of metadata from your imported Windows snapshot.</p>
            </div>
            <div className="hero-actions">
              <button className="btn" type="button" onClick={exportSnapshot} disabled={!snapshot} data-testid="button-export-snapshot"><ArrowDownToLine /> Export snapshot</button>
              <button className="btn primary" type="button" onClick={() => inputRef.current?.click()} data-testid="button-import-snapshot"><Upload /> Import snapshot</button>
              <input ref={inputRef} type="file" accept=".json,application/json" onChange={handleImport} hidden aria-label="Choose a JSON snapshot" data-testid="input-import-snapshot" />
            </div>
          </section>

          <div className="banner" role="note">
            <AlertCircle className="banner-icon" size={17} />
            <div><strong>Inventory only. Not a live guard or enforcement tool.</strong><p>Veklom displays only metadata present in the file you choose. It does not block, test, monitor, or change anything on your device.</p></div>
          </div>
          {error && <div className="banner" role="alert"><AlertCircle className="banner-icon" size={17} /><div><strong>Import issue</strong><p>{error}</p></div><button className="icon-btn" type="button" onClick={() => setError('')} aria-label="Dismiss import issue" data-testid="button-dismiss-error"><X /></button></div>}
          {!!snapshot?.collectionWarnings?.length && <div className="banner" role="status"><Info className="banner-icon" size={17} /><div><strong>Some sources may be incomplete</strong><p>{snapshot.collectionWarnings.join(' ')}</p></div></div>}

          <section className="authority-section" aria-label="Authority status">
            <div className="section-head"><div><h2>Authority status</h2><p>Inventory, policy, and enforcement are tracked separately.</p></div><span className="section-side">DENY BY DEFAULT</span></div>
            <div className="authority-grid">
              <div className="authority-card">
                <span className="authority-label">Inventory available</span>
                <strong className="authority-value">{snapshot ? 'Imported snapshot' : 'Not available'}</strong>
                <span className={`tag ${snapshot ? 'good' : ''}`}>{snapshot ? 'AVAILABLE' : 'NOT AVAILABLE'}</span>
                <p>Owner-selected metadata only; its completeness is not verified.</p>
              </div>
              <div className="authority-card">
                <span className="authority-label">Policy configured</span>
                <strong className="authority-value">Not configured</strong>
                <span className="tag">NOT CONFIGURED</span>
                <p>No policy broker or approved operation is connected.</p>
              </div>
              <div className="authority-card">
                <span className="authority-label">Enforcement verified</span>
                <strong className="authority-value">Not verified</strong>
                <span className="tag">NOT VERIFIED</span>
                <p>No OS-backed access control is installed or tested by this app.</p>
              </div>
            </div>
            <div className="authority-rule" role="note">
              <Shield size={16} />
              <p><strong>Deny by default for any future agent action.</strong> No local agent is connected and this app grants no endpoint authority. A future model may explain only owner-shared metadata; it must never approve or override policy. Unknown identity, approval, target, or enforcement state must remain denied or unverified at the actual resource boundary.</p>
            </div>
          </section>

          <section aria-label="Snapshot overview">
            <div className="overview-grid">
              <div className="overview-card"><div className="overview-label">Snapshot status</div><div className="overview-value">{snapshot ? 'Imported' : 'No snapshot'}</div><div className="overview-note">{snapshot ? 'Owner-selected JSON file' : 'Waiting for owner import'}</div></div>
              <div className="overview-card"><div className="overview-label">Metadata groups</div><div className="overview-value">{presentCount} <span style={{ color: '#9aa29b', fontSize: 13, fontWeight: 500 }}>/ 6</span></div><div className="overview-note">{snapshot ? 'Provided in this snapshot' : 'NOT PROVIDED'}</div></div>
              <div className="overview-card"><div className="overview-label">Inventory records</div><div className="overview-value">{totalRows.toLocaleString()}</div><div className="overview-note">{snapshot ? 'Across provided groups' : 'NOT TESTED'}</div></div>
              <div className="overview-card"><div className="overview-label">Schema version</div><div className="overview-value mono" style={{ fontSize: 18 }}>{snapshot ? displayValue(snapshot.schemaVersion) : '—'}</div><div className="overview-note">{snapshot ? 'As stated in file' : 'NOT PROVIDED'}</div></div>
            </div>
            <div className="meta-row">
              <div className="meta-card"><span className="meta-label">Device name</span><span className={`meta-value ${snapshot?.deviceName ? '' : 'dim'}`}>{snapshot?.deviceName ? displayValue(snapshot.deviceName) : 'NOT PROVIDED'}</span></div>
              <div className="meta-card"><span className="meta-label">Operating system</span><span className={`meta-value ${snapshot?.operatingSystem ? '' : 'dim'}`}>{snapshot?.operatingSystem ? displayValue(snapshot.operatingSystem) : 'NOT PROVIDED'}</span></div>
              <div className="meta-card"><span className="meta-label">Collected at</span><span className={`meta-value ${collectedDisplay ? '' : 'dim'}`}>{collectedDisplay ?? 'NOT PROVIDED'}</span></div>
              <div className="meta-card"><span className="meta-label">Source</span><span className="meta-value">{snapshot ? 'Owner-imported JSON' : 'No imported file'}</span></div>
            </div>
          </section>

          <section id="inventory">
            <div className="section-head"><div><h2>Inventory records</h2><p>Browse only the fields supplied in the imported snapshot.</p></div><span className="section-side">{snapshot ? 'OBSERVATIONAL DATA' : 'NO SNAPSHOT LOADED'}</span></div>
            <div className="panel">
              <div className="tabs" role="tablist" aria-label="Inventory metadata groups">
                {groups.map((group) => {
                  const Icon = group.icon;
                  const count = (snapshot?.[group.key] as unknown[] | undefined)?.length;
                  return <button key={group.key} role="tab" aria-selected={activeGroup === group.key} className={`tab ${activeGroup === group.key ? 'active' : ''}`} onClick={() => { setActiveGroup(group.key); setQuery(''); }} data-testid={`tab-${group.key}`}><Icon size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />{group.label}<span className="tab-count">{count === undefined ? '—' : count}</span></button>;
                })}
              </div>
              <div className="table-toolbar">
                <div className="search-wrap"><Search /><input className="search-input" type="search" placeholder={`Search ${currentGroup.label.toLowerCase()}…`} value={query} onChange={(event) => setQuery(event.target.value)} aria-label={`Search ${currentGroup.label}`} data-testid="input-search-inventory" /></div>
                <span className="table-count">{snapshot ? `${filteredRows.length} of ${rows.length} records` : 'Awaiting import'}</span>
              </div>
              {!snapshot ? <div className="empty-state"><div className="empty-icon"><FileJson2 size={18} /></div><strong>No snapshot imported</strong><p>Choose a versioned JSON snapshot from your own Windows machine to review its collected metadata here.</p><button className="btn primary" type="button" style={{ marginTop: 15 }} onClick={() => inputRef.current?.click()} data-testid="button-import-empty"><Upload /> Choose JSON file</button></div>
                : !Array.isArray(snapshot[currentGroup.key]) ? <div className="empty-state"><div className="empty-icon"><CircleHelp size={18} /></div><strong>{currentGroup.label} not provided</strong><p>This snapshot does not include this metadata group. No check was performed here.</p><span className="tag warn" style={{ marginTop: 12 }}>NOT PROVIDED</span></div>
                  : rows.length === 0 ? <div className="empty-state"><div className="empty-icon"><Database size={18} /></div><strong>No {currentGroup.label.toLowerCase()} in this snapshot</strong><p>The group was included, but contains no records in the imported file.</p><span className="tag" style={{ marginTop: 12 }}>0 RECORDS</span></div>
                    : filteredRows.length === 0 ? <div className="empty-state"><div className="empty-icon"><Search size={18} /></div><strong>No matching records</strong><p>Try a different search term or clear the search field.</p></div>
                      : <div className="table-scroll"><table><thead><tr>{currentGroup.fields.map((field) => <th key={field.key}>{field.label}</th>)}</tr></thead><tbody>{filteredRows.map((row, index) => <tr key={`${currentGroup.key}-${index}`} data-testid={`row-${currentGroup.key}-${index}`}>{currentGroup.fields.map((field) => <td key={field.key} title={displayValue(row[field.key])}>{displayValue(row[field.key])}</td>)}</tr>)}</tbody></table></div>}
            </div>
          </section>

          <div className="lower-grid">
            <section className="panel lower-panel" id="locations">
              <div className="panel-title"><div><h3>Protected locations</h3><p>Your private reference list. Labels are saved in this browser; no paths are scanned or checked.</p></div><span className="small-count">{locations.length} SAVED</span></div>
              <form className="location-form" onSubmit={addLocation}>
                <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Owner label" aria-label="Protected location label" required maxLength={60} data-testid="input-location-label" />
                <input value={path} onChange={(event) => setPath(event.target.value)} placeholder="Example: D:\Archive" aria-label="Protected location path" required maxLength={260} data-testid="input-location-path" />
                <button className="btn" type="submit" data-testid="button-add-location"><Plus /> Add label</button>
              </form>
              {locations.length === 0 ? <div className="location-empty">No locations labeled yet. Add a label and path as a local reminder.</div> : <div className="location-list">{locations.map((location) => <div className="location-row" key={location.id} data-testid={`location-${location.id}`}><div className="location-text"><strong>{location.label}</strong><span>{location.path}</span></div><button className="icon-btn" type="button" aria-label={`Remove ${location.label}`} onClick={() => { setLocations((current) => current.filter((item) => item.id !== location.id)); setToast('Protected location label removed.'); }} data-testid={`button-remove-location-${location.id}`}><Trash2 /></button></div>)}</div>}
            </section>

            <section className="panel lower-panel" id="coverage">
              <div className="panel-title"><div><h3>Collection coverage</h3><p>Presence in a file is not a test, verdict, or live status.</p></div><span className="small-count">6 GROUPS</span></div>
              <div className="coverage-list">{groups.map((group) => {
                const provided = !!snapshot && Array.isArray(snapshot[group.key]);
                const Icon = group.icon;
                return <div className="coverage-row" key={group.key}><Icon /><span className="coverage-name">{group.label}</span><span className={`coverage-status ${provided ? 'tag good' : 'tag'}`}>{provided ? `${(snapshot?.[group.key] as unknown[]).length} PROVIDED` : snapshot ? 'NOT PROVIDED' : 'NOT TESTED'}</span></div>;
              })}</div>
              <div className="note-box"><Info /><p><strong>What this view means:</strong> “Provided” means the imported file contains the group. “Not provided” means it does not. No live collection, verification, or enforcement happens here.</p></div>
            </section>
          </div>

          <section className="panel lower-panel access-panel" id="access-notes">
            <div className="panel-title"><div><h3>Access tools & connector notes</h3><p>Owner-entered labels only. No configuration files or credential stores are scanned.</p></div><span className="small-count">{accessNotes.length} SAVED</span></div>
            <form className="access-form" onSubmit={addAccessNote}>
              <input value={accessName} onChange={(event) => setAccessName(event.target.value)} placeholder="Tool or connector name" aria-label="Tool or connector name" required maxLength={100} data-testid="input-access-name" />
              <select value={accessCategory} onChange={(event) => setAccessCategory(event.target.value)} aria-label="Access note category" data-testid="select-access-category">
                <option>Remote access</option><option>AI / MCP connector</option><option>Credential source label</option><option>Other</option>
              </select>
              <select value={accessState} onChange={(event) => setAccessState(event.target.value)} aria-label="Owner-reported status" data-testid="select-access-state">
                <option>Unknown</option><option>Enabled</option><option>Disabled</option>
              </select>
              <input value={accessSource} onChange={(event) => setAccessSource(event.target.value)} placeholder="Optional location or source label" aria-label="Optional location or source label" maxLength={240} data-testid="input-access-source" />
              <button className="btn" type="submit" data-testid="button-add-access-note"><Plus /> Add note</button>
            </form>
            {accessNotes.length === 0 ? <div className="location-empty">No access notes yet. Add labels for tools or connectors you want to review. Do not enter passwords, tokens, or other secret values.</div> : <div className="access-list">{accessNotes.map((note) => <div className="access-row" key={note.id} data-testid={`access-note-${note.id}`}><div className="location-text"><strong>{note.name}<span className="access-category">{note.category}</span></strong><span>{note.source || 'No source label provided'} · Owner-reported: {note.state}</span></div><button className="icon-btn" type="button" aria-label={`Remove note for ${note.name}`} onClick={() => { setAccessNotes((current) => current.filter((item) => item.id !== note.id)); setToast('Access note removed.'); }} data-testid={`button-remove-access-note-${note.id}`}><Trash2 /></button></div>)}</div>}
          </section>

          <section className="section-head" style={{ marginTop: 28, marginBottom: 12 }}><div><h2>Local data controls</h2><p>Manage the imported snapshot stored by this browser.</p></div></section>
          <div className="panel lower-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div className="panel-title" style={{ margin: 0 }}><div><h3>Clear imported snapshot</h3><p>This removes snapshot metadata from this browser. Your protected-location labels remain.</p></div></div>
            <button className="btn danger" type="button" disabled={!snapshot} onClick={() => setConfirmClear(true)} data-testid="button-clear-snapshot"><Trash2 /> Clear local snapshot</button>
          </div>
          <footer className="footer"><span>Veklom Endpoint Bouncer <span className="mono">· v1</span></span><span>Local browser storage only · Inventory is observational</span></footer>
        </div>
      </main>
      {confirmClear && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmClear(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="clear-title" aria-describedby="clear-description"><h2 id="clear-title">Clear this snapshot?</h2><p id="clear-description">The imported snapshot will be removed from this browser. Protected-location labels will stay. This cannot be undone unless you import the file again.</p><div className="modal-actions"><button className="btn" type="button" onClick={() => setConfirmClear(false)} data-testid="button-cancel-clear">Keep snapshot</button><button ref={clearButtonRef} className="btn danger" type="button" onClick={clearData} data-testid="button-confirm-clear">Clear snapshot</button></div></section></div>}
      {toast && <div className="toast" role="status" aria-live="polite" data-testid="status-toast"><Check size={14} style={{ verticalAlign: '-3px', marginRight: 7 }} />{toast}</div>}
    </div>
  );
}

function Router() {
  return <RoutedErrorBoundary><Switch><Route path="/" component={AppHome} /><Route component={NotFound} /></Switch></RoutedErrorBoundary>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
