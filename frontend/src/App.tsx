import { useCallback, useEffect, useMemo, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import clsx from 'clsx';
import { FileText, Link2, List, Loader2, Network } from 'lucide-react';
import { loadCatalog, loadDescriptions, type Campus, type Catalog } from './catalog';
import type { GraphOptions } from './graph';
import { readTargetsFromUrl, useProgress, writeUrl } from './useProgress';
import { suggestNext } from './suggest';
import { Sidebar } from './components/Sidebar';
import { GraphView } from './components/GraphView';
import { Inspector } from './components/Inspector';

const EXAMPLES = ['CSC263H1', 'CSC373H1', 'MAT224H1', 'CSC311H5', 'CSCC63H3', 'ECE345H1', 'STA261H1', 'PSL300H1'];

/** Narrow screens show one panel at a time (bottom tabs); from `lg` up, all three side by side. */
type View = 'courses' | 'map' | 'details';

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const { done, toggle, clear } = useProgress();
  const [targets, setTargets] = useState<string[]>(readTargetsFromUrl);
  const [selected, setSelected] = useState(() => targets[targets.length - 1] ?? '');
  const [campus, setCampus] = useState<Campus | 'ALL'>('ALL');
  const [opts, setOpts] = useState<GraphOptions>({
    depth: 2,
    otherCampuses: false,
    showUnlocks: true,
    unlockOverrides: new Map(),
    expanded: new Set(),
    collapsed: new Set(),
    showRecommended: false,
    showSuggestions: false,
  });
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<View>(() => (targets.length ? 'map' : 'courses'));
  // course whose fastest route is highlighted; only meaningful while it's on the map
  const [routeFor, setRouteFor] = useState<string | null>(null);
  const activeRoute = routeFor && targets.includes(routeFor) ? routeFor : null;

  // course descriptions: null while loading, empty if they couldn't be loaded
  const [descriptions, setDescriptions] = useState<Map<string, string> | null>(null);

  useEffect(() => {
    loadCatalog()
      .then((c) => {
        setCatalog(c);
        loadDescriptions()
          .then(setDescriptions)
          .catch(() => setDescriptions(new Map()));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  /** Put a course on the map (keeps the others) and inspect it. */
  const addTarget = useCallback((code: string) => {
    setTargets((t) => (t.includes(code) ? t : [...t, code]));
    setSelected(code);
  }, []);

  const removeTarget = useCallback(
    (code: string) => {
      const next = targets.filter((c) => c !== code);
      setTargets(next);
      if (selected === code) setSelected(next[next.length - 1] ?? '');
    },
    [targets, selected],
  );

  const showRoute = useCallback((code: string | null) => {
    if (code) {
      setTargets((t) => (t.includes(code) ? t : [...t, code]));
      setSelected(code);
    }
    setRouteFor(code);
  }, []);

  const showOnly = useCallback((code: string) => {
    setTargets([code]);
    setSelected(code);
    setOpts((o) => ({ ...o, expanded: new Set(), collapsed: new Set() }));
  }, []);

  const clearTargets = useCallback(() => {
    setTargets([]);
    setSelected('');
    setOpts((o) => ({ ...o, expanded: new Set(), collapsed: new Set() }));
  }, []);

  useEffect(() => {
    window.history.replaceState(null, '', writeUrl(targets));
  }, [targets]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(writeUrl(targets, done));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt('Copy this link:', writeUrl(targets, done));
    }
  };

  // what to take next, given what's done and what's on the map (sidebar tab + map stars)
  const suggestions = useMemo(() => (catalog ? suggestNext(catalog, done, targets, { campus }) : []), [catalog, done, targets, campus]);

  // On narrow screens: adding a course shows the map, picking one from a list shows its details.
  const addAndShow = useCallback(
    (code: string) => {
      addTarget(code);
      setView('map');
    },
    [addTarget],
  );
  const selectAndShow = useCallback((code: string) => {
    setSelected(code);
    setView('details');
  }, []);

  if (error)
    return (
      <FullScreen>
        Couldn't load course data: {error}.{' '}
        <button onClick={() => window.location.reload()} className="text-indigo-300 underline">
          Try again
        </button>
      </FullScreen>
    );
  if (!catalog)
    return (
      <FullScreen>
        <Loader2 className="h-5 w-5 animate-spin text-indigo-400" /> Loading UofT courses…
      </FullScreen>
    );

  const header = (
    <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
      <div className="flex items-center gap-2.5">
        <div className="rounded-lg bg-indigo-600 p-1.5">
          <Network className="h-4 w-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold leading-tight">UofT PrereqTree</h1>
          <p className="text-[11px] text-slate-500">See what you need, and what it opens up</p>
        </div>
      </div>
      <button
        onClick={share}
        title="Copy a link to this tree and your completed courses"
        className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
      >
        <Link2 className="h-3.5 w-3.5" />
        {copied ? 'Copied!' : 'Share'}
      </button>
    </header>
  );

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-slate-950 font-sans text-slate-100 lg:flex-row">
      <div className="shrink-0 bg-slate-900 lg:hidden">{header}</div>

      <aside
        className={clsx(
          'min-h-0 flex-1 flex-col bg-slate-900 lg:flex lg:w-[290px] xl:w-[340px] lg:flex-none lg:shrink-0 lg:border-r lg:border-slate-800',
          view === 'courses' ? 'flex' : 'hidden',
        )}
      >
        <div className="hidden lg:block">{header}</div>
        <div className="min-h-0 flex-1">
          <Sidebar
            catalog={catalog}
            done={done}
            targets={targets}
            campus={campus}
            setCampus={setCampus}
            onToggle={toggle}
            onAdd={addAndShow}
            onClear={clear}
            selected={selected}
            onSelect={selectAndShow}
            onRemove={removeTarget}
            onClearTargets={clearTargets}
            suggestions={suggestions}
          />
        </div>
        <DataNote catalog={catalog} />
      </aside>

      <main className={clsx('relative min-h-0 min-w-0 flex-1 lg:block', view === 'map' ? 'block' : 'hidden')}>
        {targets.length > 0 ? (
          <ReactFlowProvider>
            <GraphView
              catalog={catalog}
              targets={targets}
              done={done}
              opts={opts}
              setOpts={setOpts}
              selected={selected}
              onSelect={setSelected}
              onAdd={addTarget}
              onRemove={removeTarget}
              onClearTargets={clearTargets}
              routeFor={activeRoute}
              onShowRoute={showRoute}
              suggestions={suggestions}
            />
          </ReactFlowProvider>
        ) : (
          <Welcome catalog={catalog} onFocus={addTarget} />
        )}
      </main>

      {selected && (
        <aside
          className={clsx(
            'min-h-0 flex-1 overflow-y-auto bg-slate-900 lg:block lg:w-[310px] xl:w-[360px] lg:flex-none lg:shrink-0 lg:border-l lg:border-slate-800',
            view === 'details' ? 'block' : 'hidden',
          )}
        >
          <Inspector
            catalog={catalog}
            code={selected}
            targets={targets}
            done={done}
            onToggle={toggle}
            onSelect={setSelected}
            onAdd={addTarget}
            onRemove={removeTarget}
            onShowOnly={showOnly}
            routeFor={activeRoute}
            onShowRoute={showRoute}
            suggestions={suggestions}
            descriptions={descriptions}
          />
        </aside>
      )}
      {view === 'details' && !selected && (
        <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500 lg:hidden">
          Pick a course from the list or the map to see its details.
        </div>
      )}

      <nav className="grid shrink-0 grid-cols-3 border-t border-slate-800 bg-slate-900 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <TabButton active={view === 'courses'} onClick={() => setView('courses')} icon={<List className="h-4 w-4" />}>
          Courses
        </TabButton>
        <TabButton active={view === 'map'} onClick={() => setView('map')} icon={<Network className="h-4 w-4" />}>
          Map{targets.length > 0 && ` (${targets.length})`}
        </TabButton>
        <TabButton active={view === 'details'} onClick={() => setView('details')} icon={<FileText className="h-4 w-4" />}>
          {selected ? <span className="font-mono">{selected}</span> : 'Details'}
        </TabButton>
      </nav>
    </div>
  );
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx('flex flex-col items-center gap-0.5 py-2 text-[11px] transition', active ? 'text-indigo-300' : 'text-slate-500 hover:text-slate-300')}
    >
      {icon}
      <span className="max-w-full truncate px-1">{children}</span>
    </button>
  );
}

/** Where the data comes from, and how current it is. */
function DataNote({ catalog }: { catalog: Catalog }) {
  const date = catalog.fetchedAt
    ? new Date(catalog.fetchedAt).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })
    : null;
  return (
    <footer className="shrink-0 border-t border-slate-800 px-4 py-2.5 text-[10px] leading-relaxed text-slate-500">
      {catalog.list.length.toLocaleString('en-CA')} courses from the UofT academic calendars{date && `, collected ${date}`}. Always confirm
      requirements in the official calendar. Not affiliated with UofT.{' '}
      <a href="https://github.com/doduoduoniaodo/UofT-PrereqTree" target="_blank" rel="noreferrer" className="underline hover:text-slate-300">
        Source
      </a>
    </footer>
  );
}

function Welcome({ catalog, onFocus }: { catalog: Catalog; onFocus: (c: string) => void }) {
  const examples = EXAMPLES.filter((c) => catalog.courses.has(c));
  return (
    <div className="flex h-full flex-col items-center justify-center p-8 text-center">
      <Network className="mb-4 h-10 w-10 text-indigo-400/60" />
      <h2 className="text-lg font-semibold text-slate-200">Pick a course to map its prerequisites</h2>
      <p className="mt-1 max-w-md text-sm text-slate-500">
        The tree shows every course you need, with “one of” groups where any option works. Mark what you've taken and it'll show what you can
        take next.
      </p>
      <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
        {examples.map((c) => (
          <button
            key={c}
            onClick={() => onFocus(c)}
            className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-left hover:border-indigo-500"
          >
            <div className="font-mono text-xs font-semibold text-indigo-300">{c}</div>
            <div className="max-w-[160px] truncate text-[11px] text-slate-500">{catalog.courses.get(c)?.title}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="flex h-dvh items-center justify-center gap-3 bg-slate-950 p-6 text-center text-sm text-slate-400">{children}</div>;
}
