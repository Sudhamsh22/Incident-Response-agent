"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleHelp,
  Clock3,
  Code2,
  Command,
  Copy,
  Database,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  Layers3,
  LayoutDashboard,
  Lightbulb,
  LoaderCircle,
  Menu,
  Network,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Terminal,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api, post } from "@/lib/api";
import type {
  Analysis,
  Evaluation,
  Health,
  Incident,
  Reflection,
} from "@/lib/types";

type View = "workspace" | "history" | "memory" | "patterns" | "evaluation";
type Modal = "alert" | "verdict" | "settings" | "guide" | "search" | null;
const NAV: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "workspace", label: "Workspace", icon: LayoutDashboard },
  { id: "history", label: "Incident history", icon: History },
  { id: "memory", label: "Memory bank", icon: Database },
  { id: "patterns", label: "Failure patterns", icon: Network },
  { id: "evaluation", label: "Evaluation", icon: FlaskConical },
];
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
const time = (value: string) =>
  new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
const duration = (ms: number) =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;

function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <span className="brand-symbol">
        <Layers3 size={small ? 17 : 22} strokeWidth={2.3} />
      </span>
      {!small && (
        <span>
          retrace<span className="brand-period">.</span>
        </span>
      )}
    </div>
  );
}

function Empty({
  icon: Icon = Search,
  title,
  text,
}: {
  icon?: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={25} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("workspace");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [selectedId, setSelectedId] = useState("INC-1041");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [memoryOn, setMemoryOn] = useState(true);
  const [tab, setTab] = useState("investigation");
  const [modal, setModal] = useState<Modal>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reflection, setReflection] = useState<Reflection | null>(null);
  const [reflectBusy, setReflectBusy] = useState(false);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [activity, setActivity] = useState<Analysis[]>([]);
  const [copied, setCopied] = useState("");
  const [notifications, setNotifications] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [savedAnalyses, setSavedAnalyses] = useState<string[]>([]);
  const requestId = useRef(0);
  const initialized = useRef(false);
  const selected = incidents.find((i) => i.id === selectedId);
  const active = incidents.filter((i) => i.status === "investigating");
  const visibleActive = [...active]
    .sort((a, b) => {
      if (a.id === selectedId) return -1;
      if (b.id === selectedId) return 1;
      const severityOrder = { critical: 0, high: 1, medium: 2 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    })
    .slice(0, 3);
  const memories = incidents.filter((i) => i.fixes.length > 0);
  const failedCount = memories.reduce(
    (sum, i) => sum + i.fixes.filter((f) => f.outcome === "failed").length,
    0,
  );
  const learnedCount = memories.filter((i) => i.learned).length;

  const notify = useCallback((message: string) => setToast(message), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [items, status] = await Promise.all([
        api<Incident[]>("/incidents"),
        api<Health>("/health"),
      ]);
      setIncidents(items);
      setHealth(status);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const investigate = useCallback(async (id: string, enabled: boolean) => {
    const current = ++requestId.current;
    setBusy(true);
    setAnalysis(null);
    setError("");
    try {
      const result = await post<Analysis>(`/incidents/${id}/analyze`, {
        memory_enabled: enabled,
      });
      if (current === requestId.current) setAnalysis(result);
    } catch (e) {
      if (current === requestId.current) setError((e as Error).message);
    } finally {
      if (current === requestId.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (incidents.length && !initialized.current) {
      initialized.current = true;
      const id =
        incidents.find((i) => i.id === "INC-1041")?.id || incidents[0].id;
      setSelectedId(id);
      void investigate(id, true);
    }
  }, [incidents, investigate]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setModal("search");
        setQuery("");
      }
      if (e.key === "Escape") {
        setModal(null);
        setDetail(null);
        setNotifications(false);
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (modal === "settings") {
      api<Health>("/health")
        .then(setHealth)
        .catch((e) => notify(e.message));
    }
  }, [modal, notify]);
  useEffect(() => {
    if (!modal && !detail) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previous = document.activeElement as HTMLElement;
    const id = setTimeout(
      () =>
        (
          document.querySelector<HTMLElement>(".modal input") ||
          document.querySelector<HTMLElement>(".modal button, .modal select")
        )?.focus(),
      30,
    );
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const nodes = document.querySelectorAll<HTMLElement>(
        ".modal button:not(:disabled), .modal input, .modal select, .modal textarea, .modal a[href]",
      );
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      clearTimeout(id);
      document.body.style.overflow = old;
      document.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [modal, detail]);
  useEffect(() => {
    if (tab === "activity" && selectedId)
      api<Analysis[]>(`/incidents/${selectedId}/activity`)
        .then(setActivity)
        .catch((e) => setError(e.message));
  }, [tab, selectedId, analysis]);
  useEffect(() => {
    if (view === "evaluation")
      api<Evaluation>("/evaluation")
        .then(setEvaluation)
        .catch((e) => setError(e.message));
  }, [view]);

  const selectIncident = (id: string) => {
    setSelectedId(id);
    setTab("investigation");
    setView("workspace");
    setDetail(null);
    setModal(null);
    void investigate(id, memoryOn);
  };
  const changeView = (id: View) => {
    setView(id);
    setQuery("");
    setServiceFilter("all");
    setStatusFilter("all");
    setMobileNav(false);
  };
  const toggleMemory = () => {
    const enabled = !memoryOn;
    setMemoryOn(enabled);
    if (selected) void investigate(selected.id, enabled);
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      notify(
        "Clipboard unavailable. Select and copy the command text instead.",
      );
    }
  };
  const showCitation = (id: string) => {
    const item = incidents.find((i) => i.id === id);
    if (item) setDetail(item);
  };
  const citations = (ids: string[]) => (
    <span className="citations">
      {ids.map((id) => (
        <button key={id} className="citation" onClick={() => showCitation(id)}>
          <FileText size={10} />
          {id}
          <ArrowUpRight size={10} />
        </button>
      ))}
    </span>
  );

  const refreshPatterns = async () => {
    setReflectBusy(true);
    try {
      setReflection(
        await post<Reflection>("/reflect", {
          service: serviceFilter === "all" ? null : serviceFilter,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReflectBusy(false);
    }
  };

  const displayed = (view === "memory" ? memories : incidents).filter(
    (i) =>
      (serviceFilter === "all" || i.service === serviceFilter) &&
      (statusFilter === "all" || i.status === statusFilter) &&
      `${i.id} ${i.title} ${i.service} ${i.root_cause}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );

  return (
    <div className="app-shell">
      {mobileNav && (
        <div className="nav-backdrop" onClick={() => setMobileNav(false)} />
      )}
      <aside className={`sidebar ${mobileNav ? "is-open" : ""}`}>
        <button
          className="brand-button"
          onClick={() => changeView("workspace")}
          aria-label="Retrace workspace"
        >
          <Brand />
        </button>
        <button className="team-switcher" onClick={() => setModal("settings")}>
          <span className="team-avatar">A</span>
          <span>
            <strong>Acme Engineering</strong>
            <small>Team workspace</small>
          </span>
          <ChevronDown size={14} />
        </button>
        <span className="nav-label">WORKSPACE</span>
        <nav aria-label="Main navigation">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${view === id ? "active" : ""}`}
              onClick={() => changeView(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === "workspace" && active.length > 0 && (
                <span className="nav-count">{active.length}</span>
              )}
              {id === "memory" && (
                <span className="nav-subcount">{memories.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="memory-note">
            <span className="note-icon">
              <Sparkles size={17} />
            </span>
            <strong>Every incident is a lesson.</strong>
            <p>
              Your team’s experience,
              <br />
              ready when you need it.
            </p>
            <button onClick={() => changeView("memory")}>
              Explore your memory <ArrowRight size={13} />
            </button>
            <div className="note-orbit" />
          </div>
          <button className="nav-item" onClick={() => setModal("guide")}>
            <BookOpen size={17} />
            <span>Quick start guide</span>
            <ArrowUpRight size={14} />
          </button>
          <button className="nav-item" onClick={() => setModal("settings")}>
            <Settings2 size={17} />
            <span>Workspace settings</span>
          </button>
          <div className="profile">
            <span className="profile-avatar">SS</span>
            <span>
              <strong>Siva Sudhamsh</strong>
              <small>On-call engineer</small>
            </span>
            <span className="online-dot" />
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileNav(true)}
            >
              <Menu size={20} />
            </button>
            <span className="workspace-symbol">
              <Layers3 size={15} />
            </span>
            <span>Acme Engineering</span>
            <ChevronRight size={13} />
            <strong>{NAV.find((n) => n.id === view)?.label}</strong>
          </div>
          <div className="topbar-actions">
            <button
              className="search-trigger"
              onClick={() => {
                setQuery("");
                setModal("search");
              }}
            >
              <Search size={15} />
              <span>Search anything...</span>
              <kbd>⌘ K</kbd>
            </button>
            <span className="topbar-divider" />
            <button
              className="icon-button notification-button"
              aria-label="Notifications"
              aria-expanded={notifications}
              onClick={() => setNotifications(!notifications)}
            >
              <Bell size={18} />
              {active.length > 0 && <span />}
            </button>
            <button
              className="top-avatar"
              aria-label="Open workspace settings"
              onClick={() => setModal("settings")}
            >
              SS
            </button>
          </div>
          {notifications && (
            <div className="notification-popover">
              <strong>Workspace activity</strong>
              <p>{active.length} incidents need investigation.</p>
              <p>
                {learnedCount
                  ? `${learnedCount} incidents learned from engineer feedback.`
                  : "No new verdicts yet. Record a fix to teach your memory."}
              </p>
              {health && health.pending_sync > 0 && (
                <p>{health.pending_sync} memories pending cloud submission.</p>
              )}
              <button
                className="text-button"
                onClick={() => {
                  setNotifications(false);
                  changeView("history");
                }}
              >
                View incidents <ArrowRight size={13} />
              </button>
            </div>
          )}
        </header>

        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="tiny-violet-dot" /> YOUR TEAM’S EXPERIENCE,
                CONNECTED
              </div>
              <h1>
                {view === "workspace" ? (
                  <>
                    A little hindsight. <span>A faster resolution.</span>
                  </>
                ) : view === "history" ? (
                  "Every incident tells a story."
                ) : view === "memory" ? (
                  "Experience you can build on."
                ) : view === "patterns" ? (
                  "See the pattern. Break the cycle."
                ) : (
                  "Put memory to the test."
                )}
              </h1>
              <p>
                {view === "workspace"
                  ? "Investigate with context. Learn from every fix. Never start from zero."
                  : view === "history"
                    ? "One place for your alerts, investigations, and the fixes that followed."
                    : view === "memory"
                      ? "The causes, fixes, and hard-earned lessons your team remembers."
                      : view === "patterns"
                        ? "Recurring failures and unsafe fixes, connected across your services."
                        : "Measured results, transparent methods, and a clear view of what memory changes."}
              </p>
            </div>
            <button
              className="button button-primary new-alert-button"
              onClick={() => setModal("alert")}
            >
              <Plus size={17} /> New incident
            </button>
          </div>

          <div className="demo-banner">
            <FlaskConical size={13} />
            <span>
              <strong>
                {health?.memory === "hindsight"
                  ? "Cloud configured"
                  : "Local demo"}
              </strong>
              <span className="banner-separator">·</span>Synthetic incident
              corpus
              {health?.llm === "local"
                ? " · Deterministic suggestions"
                : " · Groq configured"}
            </span>
            <button onClick={() => setModal("settings")}>
              Connection details <ArrowUpRight size={12} />
            </button>
          </div>

          {error && (
            <div className="error-banner" role="alert">
              <TriangleAlert size={17} />
              <span>{error}</span>
              <button
                onClick={() => {
                  void load();
                  if (selected) void investigate(selected.id, memoryOn);
                }}
              >
                Retry
              </button>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={15} />
              </button>
            </div>
          )}

          {loading ? (
            <div className="loading-panel">
              <LoaderCircle className="spin" size={26} />
              <p>Connecting the dots…</p>
            </div>
          ) : !incidents.length ? (
            <Empty
              icon={Database}
              title="Let’s connect your workspace"
              text="Start the FastAPI backend on port 8000, then retry to load your incident bank."
            />
          ) : (
            <>
              <div className="stats-grid">
                <Stat
                  icon={Radio}
                  label="Open incidents"
                  value={String(active.length).padStart(2, "0")}
                  detail="Waiting for your next move"
                  color="orange"
                  spark="alert"
                />
                <Stat
                  icon={BrainCircuit}
                  label="Incidents in memory"
                  value={String(memories.length)}
                  detail={
                    <>
                      <span className="stat-positive">
                        {health?.services.length || 5} services
                      </span>{" "}
                      of shared experience
                    </>
                  }
                  color="violet"
                  spark="memory"
                />
                <Stat
                  icon={ShieldCheck}
                  label="Failed fixes remembered"
                  value={String(failedCount)}
                  detail="Lessons you won’t have to relearn"
                  color="green"
                  spark="safe"
                />
                <Stat
                  icon={GitBranch}
                  label="New lessons learned"
                  value={String(learnedCount).padStart(2, "0")}
                  detail={
                    learnedCount
                      ? "Your feedback is now searchable"
                      : "Close the loop with a verdict"
                  }
                  color="blue"
                  spark="learn"
                />
              </div>

              {view === "workspace" && (
                <>
                  <section className="active-section">
                    <div className="section-heading">
                      <h2>
                        Active incidents{" "}
                        <span className="count-pill">{active.length}</span>
                      </h2>
                      <button
                        className="text-button"
                        onClick={() => changeView("history")}
                      >
                        View all incidents <ArrowRight size={14} />
                      </button>
                    </div>
                    <div className="incident-cards">
                      {visibleActive.map((item) => (
                        <button
                          key={item.id}
                          className={`incident-card ${selectedId === item.id ? "selected" : ""}`}
                          onClick={() => selectIncident(item.id)}
                        >
                          <div className="incident-card-top">
                            <span
                              className={`severity severity-${item.severity}`}
                            >
                              <span />
                              {item.severity === "critical"
                                ? "SEV 1"
                                : item.severity === "high"
                                  ? "SEV 2"
                                  : "SEV 3"}
                            </span>
                            <span className="mono dim">{item.id}</span>
                            <ArrowUpRight size={14} />
                          </div>
                          <h3>{item.title}</h3>
                          <div className="incident-card-bottom">
                            <span>
                              <span className="service-dot" />
                              {item.service}
                            </span>
                            <span>
                              {selectedId === item.id ? (
                                <>
                                  <span className="live-dot" /> Investigating
                                </>
                              ) : (
                                <>
                                  <Circle size={10} /> Open
                                </>
                              )}
                            </span>
                          </div>
                        </button>
                      ))}
                      {active.length === 0 && (
                        <div className="all-clear">
                          <CircleCheck size={21} />
                          <span>
                            All clear. Every incident is a little more
                            experience.
                          </span>
                          <button
                            className="text-button"
                            onClick={() => setModal("alert")}
                          >
                            Create an alert <Plus size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </section>

                  {selected && (
                    <div className="workbench">
                      <section className="investigation-panel panel">
                        <div className="investigation-toolbar">
                          <div>
                            <span className="small-label">INVESTIGATION</span>
                            <div className="selected-meta">
                              <span className="mono">{selected.id}</span>
                              <span
                                className={`status-chip ${selected.status === "resolved" ? "resolved" : ""}`}
                              >
                                <span />
                                {selected.status === "resolved"
                                  ? "Resolved"
                                  : "In progress"}
                              </span>
                            </div>
                          </div>
                          <div className="memory-switch">
                            <BrainCircuit size={15} />
                            <span>Memory {memoryOn ? "on" : "off"}</span>
                            <button
                              role="switch"
                              aria-label="Use incident memory"
                              aria-checked={memoryOn}
                              className={`switch ${memoryOn ? "on" : ""}`}
                              onClick={toggleMemory}
                            >
                              <span />
                            </button>
                          </div>
                        </div>
                        <div className="investigation-title">
                          <h2>{selected.title}</h2>
                          <div className="incident-subtitle">
                            <span>
                              <Code2 size={12} />
                              {selected.service}
                            </span>
                            <span>
                              <Clock3 size={12} />
                              {date(selected.created_at)},{" "}
                              {time(selected.created_at)}
                            </span>
                            {selected.synthetic && (
                              <span className="synthetic-label">
                                Synthetic alert
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          className="tabs"
                          role="tablist"
                          aria-label="Incident details"
                        >
                          {[
                            {
                              id: "investigation",
                              label: "Investigation",
                              icon: Sparkles,
                            },
                            { id: "logs", label: "Raw logs", icon: Terminal },
                            {
                              id: "activity",
                              label: "Activity",
                              icon: Activity,
                            },
                          ].map(({ id, label, icon: Icon }) => (
                            <button
                              key={id}
                              role="tab"
                              aria-selected={tab === id}
                              className={tab === id ? "active" : ""}
                              onClick={() => setTab(id)}
                            >
                              <Icon size={14} />
                              {label}
                              {id === "logs" && (
                                <span>{selected.logs.split("\n").length}</span>
                              )}
                            </button>
                          ))}
                          <button
                            className="reanalyze-button"
                            onClick={() =>
                              void investigate(selected.id, memoryOn)
                            }
                            disabled={busy}
                          >
                            <RefreshCw
                              size={12}
                              className={busy ? "spin" : ""}
                            />{" "}
                            Reanalyze
                          </button>
                        </div>

                        {tab === "logs" ? (
                          <div className="logs-view">
                            <div className="log-header">
                              <span>
                                <span className="live-dot" /> Alert log snapshot
                              </span>
                              <button
                                className="icon-button"
                                onClick={() => void copy(selected.logs)}
                                aria-label="Copy logs"
                              >
                                {copied === selected.logs ? (
                                  <Check size={14} />
                                ) : (
                                  <Copy size={14} />
                                )}
                              </button>
                            </div>
                            <div className="code-lines">
                              {selected.logs.split("\n").map((line, i) => (
                                <div key={i}>
                                  <span className="line-number">{i + 1}</span>
                                  <code>
                                    <span
                                      className={
                                        line.startsWith("ERROR")
                                          ? "log-error"
                                          : line.startsWith("WARN")
                                            ? "log-warn"
                                            : "log-info"
                                      }
                                    >
                                      {line.split(" ")[0]}
                                    </span>
                                    {line.substring(line.indexOf(" "))}
                                  </code>
                                </div>
                              ))}
                            </div>
                            <p className="log-footnote">
                              <ShieldCheck size={13} /> Secrets are redacted
                              before logs are stored. Commands are never
                              executed.
                            </p>
                          </div>
                        ) : tab === "activity" ? (
                          <div className="activity-view">
                            <div className="activity-row">
                              <span className="timeline-icon">
                                <Radio size={13} />
                              </span>
                              <div>
                                <strong>Incident received</strong>
                                <p>
                                  {date(selected.created_at)} at{" "}
                                  {time(selected.created_at)}
                                </p>
                              </div>
                            </div>
                            {activity.map((a) => (
                              <div className="activity-row" key={a.id}>
                                <span className="timeline-icon violet">
                                  <BrainCircuit size={13} />
                                </span>
                                <div>
                                  <strong>
                                    Investigation with memory{" "}
                                    {a.memory_enabled ? "on" : "off"}
                                  </strong>
                                  <p>
                                    {a.memories.length} memories ·{" "}
                                    {a.provider.replaceAll("_", " ")} ·{" "}
                                    {duration(a.duration_ms)} ·{" "}
                                    {time(a.created_at)}
                                  </p>
                                </div>
                              </div>
                            ))}
                            {selected.fixes.map((fix, i) => (
                              <div className="activity-row" key={i}>
                                <span className="timeline-icon">
                                  <CheckCheck size={13} />
                                </span>
                                <div>
                                  <strong>
                                    Engineer verdict: {fix.outcome}
                                  </strong>
                                  <p>{fix.fix}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : busy ? (
                          <div className="analysis-loading">
                            <div className="loading-orbit">
                              <BrainCircuit size={29} />
                            </div>
                            <h3>
                              {memoryOn
                                ? "Connecting past experience to this alert"
                                : "Investigating without incident memory"}
                            </h3>
                            <p>
                              {memoryOn
                                ? "Recalling evidence, checking past fixes, and grounding the response…"
                                : "Starting from the current alert and logs…"}
                            </p>
                            <div className="loading-steps">
                              <span>
                                <Check size={12} /> Alert received
                              </span>
                              <ChevronRight size={11} />
                              <span className="pulse-text">
                                {memoryOn
                                  ? "Recalling memories"
                                  : "Reviewing symptoms"}
                              </span>
                            </div>
                          </div>
                        ) : analysis ? (
                          <div className="analysis-content">
                            <div className="analysis-trace">
                              <span>
                                <CircleCheck size={12} /> Alert reviewed
                              </span>
                              <ChevronRight size={10} />
                              <span className={memoryOn ? "violet-text" : ""}>
                                <BrainCircuit size={12} />
                                {memoryOn
                                  ? `${analysis.memories.length} memories recalled`
                                  : "Memory disabled"}
                              </span>
                              <ChevronRight size={10} />
                              <span>
                                <ShieldCheck size={12} />
                                {analysis.memories.length
                                  ? "Evidence linked"
                                  : "General guidance"}
                              </span>
                              <span className="trace-time">
                                <Zap size={11} />
                                {duration(analysis.duration_ms)}
                              </span>
                            </div>
                            {analysis.warnings.map((warning, i) => (
                              <div className="inline-warning" key={i}>
                                <TriangleAlert size={14} />
                                <p>{warning}</p>
                              </div>
                            ))}
                            {analysis.match_status === "no_match" && (
                              <div className="inline-warning">
                                <Search size={14} />
                                <p>
                                  No similar incident found. The root cause is
                                  unconfirmed; suggestions below are general
                                  diagnostic checks.
                                </p>
                              </div>
                            )}
                            {!memoryOn && (
                              <div className="memory-off-note">
                                <BrainCircuit size={15} />
                                <p>
                                  You’re seeing the starting point. Turn memory
                                  on to bring your team’s past experience into
                                  the investigation.
                                </p>
                              </div>
                            )}
                            <div className="diagnosis-heading">
                              <span className="small-label">
                                {analysis.memories.length
                                  ? "LIKELY ROOT CAUSE"
                                  : "INITIAL HYPOTHESIS"}
                              </span>
                              <span
                                className={`confidence ${analysis.diagnosis.hypotheses[0].confidence}`}
                              >
                                <span />
                                {analysis.diagnosis.hypotheses[0].confidence ===
                                "high"
                                  ? "Strong evidence match"
                                  : analysis.diagnosis.hypotheses[0]
                                        .confidence === "medium"
                                    ? "Needs verification"
                                    : "Unconfirmed"}
                              </span>
                            </div>
                            {analysis.diagnosis.hypotheses.map(
                              (hypothesis, index) => (
                                <div className="hypothesis" key={index}>
                                  <h3>
                                    {analysis.diagnosis.hypotheses.length > 1 &&
                                      `${index + 1}. `}
                                    {hypothesis.title}
                                  </h3>
                                  <p>{hypothesis.explanation}</p>
                                  {hypothesis.incident_ids.length > 0 && (
                                    <div className="hypothesis-evidence">
                                      <span>Seen before in</span>
                                      {citations(hypothesis.incident_ids)}
                                    </div>
                                  )}
                                </div>
                              ),
                            )}
                            {analysis.diagnosis.avoid.map((warning, i) => (
                              <div className="failure-warning" key={i}>
                                <span className="failure-icon">
                                  <ShieldX size={18} />
                                </span>
                                <div>
                                  <div className="warning-label">
                                    LEARN FROM WHAT DIDN’T WORK
                                  </div>
                                  <h4>{warning.fix}</h4>
                                  <p>{warning.reason}</p>
                                  <div className="warning-evidence">
                                    <span>Previously failed</span>
                                    {citations(warning.incident_ids)}
                                  </div>
                                </div>
                              </div>
                            ))}
                            <div className="recommendations-heading">
                              <h3>
                                <Lightbulb size={15} /> Recommended next steps
                              </h3>
                              <span>Review before applying</span>
                            </div>
                            <div className="recommendations">
                              {analysis.diagnosis.recommendations.map(
                                (rec, i) => (
                                  <div className="recommendation" key={i}>
                                    <span className="step-number">{i + 1}</span>
                                    <div>
                                      <h4>{rec.title}</h4>
                                      <p>{rec.detail}</p>
                                      {rec.command && (
                                        <div className="command-block">
                                          <Terminal size={13} />
                                          <code>{rec.command}</code>
                                          <button
                                            aria-label="Copy suggested command"
                                            onClick={() =>
                                              void copy(rec.command)
                                            }
                                          >
                                            {copied === rec.command ? (
                                              <Check size={13} />
                                            ) : (
                                              <Copy size={13} />
                                            )}
                                          </button>
                                        </div>
                                      )}
                                      {rec.incident_ids.length > 0 &&
                                        citations(rec.incident_ids)}
                                    </div>
                                  </div>
                                ),
                              )}
                            </div>
                            <div className="analysis-source">
                              <ShieldCheck size={12} />
                              <span>
                                {analysis.provider === "groq"
                                  ? `Generated with ${analysis.model}`
                                  : "Local deterministic demo · Suggested commands only"}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <Empty
                            title="Ready when you are"
                            text="Select an incident and run an investigation to connect the evidence."
                          />
                        )}

                        <div className="verdict-bar">
                          <span className="verdict-bar-icon">
                            <GitBranch size={17} />
                          </span>
                          <div>
                            <strong>
                              {analysis && savedAnalyses.includes(analysis.id)
                                ? "A new lesson, remembered."
                                : "The next on-call starts with you."}
                            </strong>
                            <p>
                              {analysis && savedAnalyses.includes(analysis.id)
                                ? "Your verdict is saved and available to future investigations."
                                : "Record what worked. Give the next incident a head start."}
                            </p>
                          </div>
                          <button
                            className="button button-secondary"
                            disabled={
                              !analysis ||
                              busy ||
                              savedAnalyses.includes(analysis.id)
                            }
                            onClick={() => setModal("verdict")}
                          >
                            {analysis && savedAnalyses.includes(analysis.id) ? (
                              <>
                                <Check size={13} /> Remembered
                              </>
                            ) : (
                              <>
                                Record outcome <ArrowRight size={13} />
                              </>
                            )}
                          </button>
                        </div>
                      </section>

                      <aside className="memory-panel panel">
                        <div className="memory-panel-heading">
                          <span className="memory-panel-icon">
                            <BrainCircuit size={19} />
                          </span>
                          <div>
                            <h2>Behind the diagnosis</h2>
                            <p>Real context. Visible reasoning.</p>
                          </div>
                          <span className="mini-badge">
                            {analysis?.memories.length || 0}
                          </span>
                        </div>
                        <div className="memory-panel-caption">
                          <span className="small-label">RECALLED MEMORIES</span>
                          <span
                            className={`connection-label ${memoryOn ? "" : "muted"}`}
                          >
                            <span />
                            {memoryOn ? "Memory enabled" : "Disabled"}
                          </span>
                        </div>
                        {busy ? (
                          <div className="memory-skeleton">
                            {[1, 2, 3].map((n) => (
                              <div key={n}>
                                <span />
                                <span />
                                <span />
                              </div>
                            ))}
                          </div>
                        ) : analysis?.memories.length ? (
                          <div className="memory-list">
                            {analysis.memories.map((memory, i) => (
                              <button
                                className="memory-card"
                                key={memory.id}
                                onClick={() => setDetail(memory)}
                              >
                                <div className="memory-card-top">
                                  <span className="memory-rank">0{i + 1}</span>
                                  <span className="memory-match">
                                    <span />
                                    {memory.relevance}
                                  </span>
                                  <ArrowUpRight size={13} />
                                </div>
                                <h3>{memory.title}</h3>
                                <div className="memory-card-meta">
                                  <span className="mono">{memory.id}</span>
                                  <span>·</span>
                                  <span>{date(memory.created_at)}</span>
                                </div>
                                <div className="memory-service">
                                  <Code2 size={11} />
                                  {memory.service}
                                </div>
                                <div className="fix-tags">
                                  {memory.fixes.some(
                                    (f) => f.outcome === "worked",
                                  ) && (
                                    <span className="fix-worked">
                                      <Check size={10} /> Successful fix
                                    </span>
                                  )}
                                  {memory.fixes.some(
                                    (f) => f.outcome === "failed",
                                  ) && (
                                    <span className="fix-failed">
                                      <X size={10} /> Failed fix
                                    </span>
                                  )}
                                  {memory.learned && (
                                    <span className="fix-learned">
                                      New lesson
                                    </span>
                                  )}
                                </div>
                                <p className="memory-influence">
                                  <GitBranch size={12} />
                                  {memory.influence}
                                </p>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <Empty
                            icon={memoryOn ? Search : BrainCircuit}
                            title={
                              memoryOn
                                ? "No memories recalled"
                                : "A fresh pair of eyes"
                            }
                            text={
                              memoryOn
                                ? "When a similar incident is found, its evidence and fix outcomes will appear here."
                                : "Memory is off. Enable it to see how past incidents change the response."
                            }
                          />
                        )}
                        <div className="memory-panel-footer">
                          <div className="memory-loop">
                            <span>
                              <Radio size={12} />
                            </span>
                            <i />
                            <span className="highlight">
                              <BrainCircuit size={14} />
                            </span>
                            <i />
                            <span>
                              <GitBranch size={12} />
                            </span>
                          </div>
                          <h4>Experience compounds.</h4>
                          <p>
                            Every verdict becomes context
                            <br />
                            for your team’s next incident.
                          </p>
                          <button
                            className="text-button violet-text"
                            onClick={() => changeView("memory")}
                          >
                            Open memory bank <ArrowRight size={13} />
                          </button>
                        </div>
                      </aside>
                    </div>
                  )}
                </>
              )}

              {(view === "history" || view === "memory") && (
                <section className="panel records-panel">
                  <div className="records-heading">
                    <div>
                      <h2>
                        {view === "memory"
                          ? "Your shared memory"
                          : "Incident timeline"}
                        <span className="count-pill">{displayed.length}</span>
                      </h2>
                      <p>
                        {view === "memory"
                          ? "Open any memory to inspect its evidence and engineer-verified outcomes."
                          : "Investigate an open alert or revisit how a previous incident was resolved."}
                      </p>
                    </div>
                    {view === "memory" && (
                      <span className="subtle-chip">
                        <Database size={13} />
                        {health?.bank_id}
                      </span>
                    )}
                  </div>
                  <div className="filters">
                    <div className="filter-search">
                      <Search size={15} />
                      <input
                        aria-label="Search incidents"
                        placeholder="Search incidents, causes, services..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <select
                      aria-label="Filter by service"
                      value={serviceFilter}
                      onChange={(e) => setServiceFilter(e.target.value)}
                    >
                      <option value="all">All services</option>
                      {[...new Set(incidents.map((i) => i.service))].map(
                        (service) => (
                          <option key={service}>{service}</option>
                        ),
                      )}
                    </select>
                    {view === "history" && (
                      <select
                        aria-label="Filter by status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        <option value="investigating">Investigating</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    )}
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>INCIDENT</th>
                          <th>SERVICE</th>
                          <th>STATUS</th>
                          <th>OUTCOMES</th>
                          <th>DATE</th>
                          <th>
                            <span className="sr-only">Details</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayed.map((item) => (
                          <tr key={item.id} onClick={() => setDetail(item)}>
                            <td>
                              <button
                                className="table-incident"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDetail(item);
                                }}
                              >
                                <span className="mono dim">
                                  {item.id}
                                  {item.learned && (
                                    <span className="learned-dot" />
                                  )}
                                </span>
                                <strong>{item.title}</strong>
                              </button>
                            </td>
                            <td>
                              <span className="service-cell">
                                <span className="service-dot" />
                                {item.service}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`status-chip ${item.status === "resolved" ? "resolved" : ""}`}
                              >
                                <span />
                                {item.status === "resolved"
                                  ? "Resolved"
                                  : "Investigating"}
                              </span>
                            </td>
                            <td>
                              <div className="table-outcomes">
                                {item.fixes.filter(
                                  (f) => f.outcome === "worked",
                                ).length > 0 && (
                                  <span className="green-text">
                                    <Check size={12} />
                                    {
                                      item.fixes.filter(
                                        (f) => f.outcome === "worked",
                                      ).length
                                    }
                                  </span>
                                )}
                                {item.fixes.filter(
                                  (f) => f.outcome === "failed",
                                ).length > 0 && (
                                  <span className="orange-text">
                                    <X size={12} />
                                    {
                                      item.fixes.filter(
                                        (f) => f.outcome === "failed",
                                      ).length
                                    }
                                  </span>
                                )}
                                {!item.fixes.length && (
                                  <span className="dim">Awaiting verdict</span>
                                )}
                              </div>
                            </td>
                            <td className="dim nowrap">
                              {date(item.created_at)}
                            </td>
                            <td>
                              <ChevronRight size={15} className="dim" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!displayed.length && (
                    <Empty
                      title="No matching incidents"
                      text="Try another search or adjust the service and status filters."
                    />
                  )}
                  <div className="table-footer">
                    <span>
                      {displayed.length} incidents ·{" "}
                      {view === "memory"
                        ? "Only incidents with recorded outcomes"
                        : "All times shown in your local timezone"}
                    </span>
                    <span>
                      <FlaskConical size={12} /> Synthetic seed data is labeled
                      in each incident
                    </span>
                  </div>
                </section>
              )}

              {view === "patterns" && (
                <section className="patterns-section">
                  <div className="reflection-intro panel">
                    <div className="reflection-art">
                      <Network size={36} />
                      <span />
                      <i />
                    </div>
                    <div>
                      <span className="small-label violet-text">
                        RECURRING FAILURES & UNSAFE FIXES
                      </span>
                      <h2>A standing view of what keeps breaking.</h2>
                      <p>
                        Look across your incident bank to surface recurring
                        causes and remedies to approach carefully. Reflections
                        run only when requested.
                      </p>
                    </div>
                    <button
                      className="button button-primary"
                      disabled={reflectBusy}
                      onClick={() => void refreshPatterns()}
                    >
                      {reflectBusy ? (
                        <LoaderCircle className="spin" size={15} />
                      ) : (
                        <Sparkles size={15} />
                      )}
                      {reflectBusy
                        ? "Reflecting..."
                        : reflection
                          ? "Refresh patterns"
                          : "Find patterns"}
                    </button>
                  </div>
                  <div className="patterns-filter">
                    <label htmlFor="pattern-service">Focus on a service</label>
                    <select
                      id="pattern-service"
                      value={serviceFilter}
                      onChange={(e) => {
                        setServiceFilter(e.target.value);
                        setReflection(null);
                      }}
                    >
                      <option value="all">All services</option>
                      {health?.services.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  {reflection ? (
                    <>
                      <div className="reflection-summary">
                        <Sparkles size={18} />
                        <div>
                          <p>{reflection.text}</p>
                          <small>
                            {reflection.provider === "hindsight"
                              ? "Hindsight reflection"
                              : "Local corpus summary"}{" "}
                            · {date(reflection.generated_at)}
                            {reflection.warning && ` · ${reflection.warning}`}
                          </small>
                        </div>
                      </div>
                      <div className="pattern-grid">
                        {reflection.patterns.map((p) => (
                          <article
                            className="pattern-card panel"
                            key={p.family}
                          >
                            <div className="pattern-card-top">
                              <span className="pattern-symbol">
                                <GitBranch size={20} />
                              </span>
                              <span className="subtle-chip">
                                {p.count} incidents
                              </span>
                            </div>
                            <h3>{p.title}</h3>
                            <div className="pattern-services">
                              {p.services.map((s) => (
                                <span key={s}>{s}</span>
                              ))}
                            </div>
                            <div className="pattern-fix">
                              <span className="green-text">
                                <Check size={13} /> What worked
                              </span>
                              <p>{p.safe_fix}</p>
                            </div>
                            <div className="pattern-fix">
                              <span className="orange-text">
                                <ShieldX size={13} /> Previously failed
                              </span>
                              <p>{p.unsafe_fix}</p>
                            </div>
                            {citations(p.incident_ids)}
                          </article>
                        ))}
                      </div>
                      {!reflection.patterns.length && (
                        <Empty
                          title="No patterns yet"
                          text="Record a few incident outcomes to start building a shared picture."
                        />
                      )}
                    </>
                  ) : (
                    <Empty
                      icon={Network}
                      title="Connect the recurring dots"
                      text="Select a service and find patterns to reflect on the lessons in your memory bank."
                    />
                  )}
                </section>
              )}

              {view === "evaluation" && (
                <section className="evaluation-section">
                  <div className="evaluation-intro panel">
                    <span className="evaluation-art">
                      <FlaskConical size={29} />
                    </span>
                    <div>
                      <span className="small-label violet-text">
                        MEMORY ON VS. MEMORY OFF
                      </span>
                      <h2>Same alerts. A different starting point.</h2>
                      <p>
                        Ten held-out synthetic alerts, tested against forty past
                        incidents.
                      </p>
                    </div>
                    <span className="subtle-chip">Local benchmark</span>
                  </div>
                  {evaluation?.available && evaluation.modes ? (
                    <>
                      <div className="evaluation-comparison">
                        <div className="comparison-card panel">
                          <span className="small-label">WITHOUT MEMORY</span>
                          <div className="comparison-score">
                            {evaluation.modes.off.correct}
                            <span> / {evaluation.modes.off.total}</span>
                          </div>
                          <h3>Exact root cause matches</h3>
                          <p>
                            General diagnostic checks from the local baseline.
                          </p>
                          <div className="score-track">
                            <span
                              style={{
                                width: `${(evaluation.modes.off.correct / evaluation.modes.off.total) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                        <div className="comparison-card panel with-memory">
                          <span className="small-label violet-text">
                            <BrainCircuit size={14} /> WITH MEMORY
                          </span>
                          <div className="comparison-score">
                            {evaluation.modes.on.correct}
                            <span> / {evaluation.modes.on.total}</span>
                            <Sparkles size={29} />
                          </div>
                          <h3>Exact root cause matches</h3>
                          <p>
                            Fixture evidence retrieved with local keyword
                            matching.
                          </p>
                          <div className="score-track">
                            <span
                              style={{
                                width: `${(evaluation.modes.on.correct / evaluation.modes.on.total) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="metric-strip panel">
                        <div>
                          <ShieldCheck size={20} />
                          <strong>
                            {evaluation.modes.on.unsafe_recommendations}
                          </strong>
                          <span>Known failed fixes recommended</span>
                        </div>
                        <div>
                          <FileText size={20} />
                          <strong>
                            {evaluation.modes.on.invented_citations}
                          </strong>
                          <span>Invented incident citations</span>
                        </div>
                        <div>
                          <Zap size={20} />
                          <strong>
                            {duration(evaluation.modes.on.max_duration_ms)}
                          </strong>
                          <span>Slowest local response</span>
                        </div>
                      </div>
                      <div className="methodology panel">
                        <h3>
                          <CircleHelp size={17} /> How to read these numbers
                        </h3>
                        <p>{evaluation.limitations}</p>
                        <p>
                          These are measured local results, not cloud
                          performance claims. The build plan’s targets are 8/10
                          correct diagnoses, zero failed remedies recommended,
                          zero invented citations, and responses under 10
                          seconds.
                        </p>
                        <div className="command-block">
                          <Terminal size={13} />
                          <code>npm run evaluate</code>
                          <button
                            aria-label="Copy evaluation command"
                            onClick={() => void copy("npm run evaluate")}
                          >
                            {copied === "npm run evaluate" ? (
                              <Check size={13} />
                            ) : (
                              <Copy size={13} />
                            )}
                          </button>
                        </div>
                        <small>
                          Measured{" "}
                          {evaluation.generated_at &&
                            date(evaluation.generated_at)}{" "}
                          · Results saved in backend/evaluation.json
                        </small>
                      </div>
                    </>
                  ) : (
                    <Empty
                      icon={FlaskConical}
                      title="Your benchmark is ready to run"
                      text="Run npm run evaluate to measure the local demo against the ten held-out alerts, then reload this page."
                    />
                  )}
                </section>
              )}

              <footer className="page-footer">
                <span>
                  <Brand small /> Built for the moments that matter.
                </span>
                <span>
                  <ShieldCheck size={12} /> Human decisions. Shared memory.
                </span>
                <button onClick={() => setModal("guide")}>
                  How Retrace works <ArrowUpRight size={12} />
                </button>
              </footer>
            </>
          )}
        </main>
      </div>

      {(modal || detail) && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setModal(null);
              setDetail(null);
            }
          }}
        >
          <div
            className={`modal ${modal === "search" ? "search-modal" : ""} ${detail ? "detail-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <button
              className="modal-close icon-button"
              aria-label="Close dialog"
              onClick={() => {
                setModal(null);
                setDetail(null);
              }}
            >
              <X size={19} />
            </button>
            {detail ? (
              <>
                <div className="modal-eyebrow">
                  <FileText size={15} /> INCIDENT EVIDENCE
                </div>
                <h2 id="modal-title">{detail.title}</h2>
                <div className="detail-meta">
                  <span className="mono">{detail.id}</span>
                  <span>{detail.service}</span>
                  <span>{date(detail.created_at)}</span>
                  <span
                    className={`status-chip ${detail.status === "resolved" ? "resolved" : ""}`}
                  >
                    <span />
                    {detail.status}
                  </span>
                </div>
                {detail.synthetic && (
                  <div className="detail-synthetic">
                    <FlaskConical size={13} /> Synthetic demo incident ·
                    Original fictional data
                  </div>
                )}
                {"retrieval" in detail && (
                  <div className="detail-synthetic">
                    <BrainCircuit size={13} /> Retrieved with{" "}
                    {String(detail.retrieval)}
                  </div>
                )}
                {detail.root_cause && (
                  <div className="detail-cause">
                    <span className="small-label">RECORDED ROOT CAUSE</span>
                    <p>{detail.root_cause}</p>
                  </div>
                )}
                <div className="detail-fixes">
                  {detail.fixes.map((f, i) => (
                    <div key={i} className={`detail-fix ${f.outcome}`}>
                      <span>
                        {f.outcome === "worked" ? (
                          <CircleCheck size={17} />
                        ) : (
                          <ShieldX size={17} />
                        )}
                      </span>
                      <div>
                        <strong>{f.fix}</strong>
                        <small>
                          {f.outcome === "worked"
                            ? "Engineer marked: worked"
                            : "Engineer marked: failed"}
                        </small>
                        <p>{f.notes || "No additional notes recorded."}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <span className="small-label">LOG EVIDENCE</span>
                <pre className="detail-logs">{detail.logs}</pre>
                <div className="modal-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => void copy(JSON.stringify(detail, null, 2))}
                  >
                    <Copy size={14} />
                    {copied === JSON.stringify(detail, null, 2)
                      ? "Copied"
                      : "Copy evidence"}
                  </button>
                  <button
                    className="button button-primary"
                    onClick={() => selectIncident(detail.id)}
                  >
                    Open investigation <ArrowRight size={14} />
                  </button>
                </div>
              </>
            ) : modal === "alert" ? (
              <AlertForm
                onCreated={(item) => {
                  setIncidents((items) => [item, ...items]);
                  selectIncident(item.id);
                  notify("Incident created. Your investigation is ready.");
                }}
              />
            ) : modal === "verdict" && selected && analysis ? (
              <VerdictForm
                incident={selected}
                analysis={analysis}
                onSaved={(item) => {
                  setIncidents((items) =>
                    items.map((i) => (i.id === item.id ? item : i)),
                  );
                  setSavedAnalyses((ids) => [...ids, analysis.id]);
                  setModal(null);
                  notify(
                    "Lesson remembered. This verdict can now inform the next related alert.",
                  );
                }}
              />
            ) : modal === "search" ? (
              <>
                <div className="global-search">
                  <Search size={21} />
                  <input
                    autoFocus
                    aria-label="Search workspace"
                    placeholder="Search incidents, services, root causes..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="search-results">
                  <span className="small-label">
                    {query ? "MATCHING INCIDENTS" : "RECENT INCIDENTS"}
                  </span>
                  {incidents
                    .filter((i) =>
                      `${i.id} ${i.title} ${i.service} ${i.root_cause}`
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .slice(0, 8)
                    .map((i) => (
                      <button
                        key={i.id}
                        onClick={() => {
                          setModal(null);
                          setDetail(i);
                        }}
                      >
                        <span className="search-result-icon">
                          {i.status === "resolved" ? (
                            <History size={16} />
                          ) : (
                            <Radio size={16} />
                          )}
                        </span>
                        <span>
                          <strong>{i.title}</strong>
                          <small>
                            {i.id} · {i.service}
                          </small>
                        </span>
                        <ArrowUpRight size={14} />
                      </button>
                    ))}
                  {!incidents.some((i) =>
                    `${i.id} ${i.title} ${i.service} ${i.root_cause}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  ) && (
                    <Empty
                      title="No matches found"
                      text="Try an incident ID, service name, or a different symptom."
                    />
                  )}
                </div>
                <div className="search-footer">
                  <kbd>esc</kbd> to close{" "}
                  <span>
                    <Command size={11} /> K to search from anywhere
                  </span>
                </div>
                <span id="modal-title" className="sr-only">
                  Search workspace
                </span>
              </>
            ) : modal === "settings" ? (
              <>
                <div className="modal-eyebrow">
                  <Settings2 size={15} /> WORKSPACE SETTINGS
                </div>
                <h2 id="modal-title">Your connections, clearly.</h2>
                <p className="modal-description">
                  This workspace runs locally. Add server-side credentials to
                  enable cloud memory and model responses.
                </p>
                <div className="connection-card">
                  <span className="connection-icon">
                    <Database size={22} />
                  </span>
                  <div>
                    <strong>Hindsight memory</strong>
                    <p>
                      {health?.memory === "hindsight"
                        ? "Configured · connection verified when recalling"
                        : "Local SQLite · keyword retrieval"}
                    </p>
                  </div>
                  <span className="subtle-chip">
                    {health?.memory === "hindsight" ? "Configured" : "Demo"}
                  </span>
                </div>
                <div className="connection-card">
                  <span className="connection-icon">
                    <Zap size={22} />
                  </span>
                  <div>
                    <strong>Groq inference</strong>
                    <p>
                      {health?.llm === "groq"
                        ? "Configured · validated JSON responses"
                        : "Deterministic local suggestions"}
                    </p>
                  </div>
                  <span className="subtle-chip">
                    {health?.llm === "groq" ? "Configured" : "Demo"}
                  </span>
                </div>
                <div className="settings-info">
                  <span>TEAM MEMORY BANK</span>
                  <code>{health?.bank_id || "retrace-demo-team"}</code>
                  <p>
                    The bank ID is set on the server. This single-workspace demo
                    has no login or tenant switching.
                  </p>
                </div>
                <div className="setup-steps">
                  <h3>Connect cloud services</h3>
                  <ol>
                    <li>
                      Copy <code>.env.example</code> to <code>.env</code>.
                    </li>
                    <li>
                      Set Hindsight URL, bank ID, API key, and Groq API key.
                    </li>
                    <li>
                      Install backend requirements, seed the cloud bank, and
                      restart the API.
                    </li>
                  </ol>
                  <div className="command-block">
                    <Terminal size={13} />
                    <code>python -m backend.seed --cloud</code>
                    <button
                      aria-label="Copy cloud seed command"
                      onClick={() =>
                        void copy("python -m backend.seed --cloud")
                      }
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                </div>
                {health && health.pending_sync > 0 && (
                  <button
                    className="button button-secondary"
                    onClick={async () => {
                      try {
                        const result = await post<{ queued: number }>(
                          "/memory/retry",
                          {},
                        );
                        notify(
                          `${result.queued} memories queued for another cloud submission.`,
                        );
                      } catch (e) {
                        notify((e as Error).message);
                      }
                    }}
                  >
                    <RefreshCw size={14} />
                    Retry {health.pending_sync} pending memories
                  </button>
                )}
                <p className="settings-footnote">
                  <ShieldCheck size={14} /> API keys stay on the backend. No
                  commands are executed.
                </p>
              </>
            ) : modal === "guide" ? (
              <>
                <div className="modal-eyebrow">
                  <BookOpen size={15} /> QUICK START
                </div>
                <h2 id="modal-title">A better starting point at 2 a.m.</h2>
                <p className="modal-description">
                  Retrace connects new alerts to your team’s past incidents,
                  including the fixes that didn’t work.
                </p>
                <div className="guide-steps">
                  {[
                    {
                      icon: Radio,
                      title: "1. Start with an alert",
                      text: "Select a synthetic active incident, or create an incident with a service, severity, and log snapshot.",
                    },
                    {
                      icon: BrainCircuit,
                      title: "2. Compare with and without memory",
                      text: "Toggle memory to see general guidance alongside a response grounded in recalled incidents. Open a citation to inspect its evidence.",
                    },
                    {
                      icon: ShieldX,
                      title: "3. Check what already failed",
                      text: "The warning box explains failed remedies and links the incidents where they were tried.",
                    },
                    {
                      icon: GitBranch,
                      title: "4. Close the learning loop",
                      text: "Record a fix and mark it worked or failed. Create a related alert to see the new lesson in the memory panel. Cloud indexing can take a moment.",
                    },
                  ].map(({ icon: Icon, title, text }) => (
                    <div key={title}>
                      <span>
                        <Icon size={19} />
                      </span>
                      <div>
                        <h3>{title}</h3>
                        <p>{text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="guide-note">
                  <FlaskConical size={17} />
                  <p>
                    The seeded incidents and benchmark are synthetic. Cloud
                    integrations require your credentials; the local demo uses
                    keyword matching and deterministic suggestions.
                  </p>
                </div>
                <button
                  className="button button-primary"
                  onClick={() => {
                    setModal(null);
                    changeView("workspace");
                  }}
                >
                  Back to the workspace <ArrowRight size={14} />
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>
            <Check size={16} />
          </span>
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  detail,
  color,
  spark,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: React.ReactNode;
  color: string;
  spark: string;
}) {
  const paths: Record<string, string> = {
    alert:
      "M0 27L9 27L14 22L20 27L29 27L35 13L40 27L48 27L55 20L61 24L68 16L75 19L82 8L88 14L96 9",
    memory:
      "M0 31L10 31L10 27L22 27L22 23L34 23L34 25L44 25L44 17L56 17L56 20L68 20L68 12L79 12L79 6L96 6",
    safe: "M0 29L10 25L18 28L26 23L35 24L43 17L51 20L61 12L70 15L79 8L88 11L96 4",
    learn: "M0 30L10 30L18 30L25 30L35 30L43 30L53 30L63 30L73 30L83 30L96 30",
  };
  return (
    <div className={`stat-card stat-${color}`}>
      <div className="stat-label">
        <span>{label}</span>
        <Icon size={16} />
      </div>
      <div className="stat-value-row">
        <strong>{value}</strong>
        <svg viewBox="0 0 100 38" width="96" height="38" aria-hidden="true">
          <defs>
            <linearGradient id={`spark-${spark}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity=".15" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={`${paths[spark]}L96 38L0 38Z`}
            fill={`url(#spark-${spark})`}
          />
          <path
            d={paths[spark]}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <p>{detail}</p>
    </div>
  );
}

function AlertForm({ onCreated }: { onCreated: (item: Incident) => void }) {
  const [title, setTitle] = useState("");
  const [service, setService] = useState("payments-api");
  const [severity, setSeverity] = useState("critical");
  const [logs, setLogs] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [synthetic, setSynthetic] = useState(false);
  const useExample = () => {
    setTitle("Payment requests timing out again");
    setService("payments-api");
    setSeverity("critical");
    setLogs(
      "ERROR HikariPool - Connection unavailable; request timeout after 30000ms\nWARN database pool active=20 idle=0 waiting=105\nERROR transactions not releasing connection; payment requests timing out\nMETRIC error_rate=21.6% latency_p99=11.2s",
    );
    setSynthetic(true);
  };
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const item = await post<Incident>("/incidents", {
            title,
            service,
            severity,
            logs,
          });
          onCreated(item);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="modal-eyebrow">
        <Radio size={15} /> NEW INCIDENT
      </div>
      <h2 id="modal-title">Let’s connect the dots.</h2>
      <p className="modal-description">
        Add an alert and its logs. Retrace will look for similar incidents and
        the lessons that matter.
      </p>
      <label className="form-label">
        Incident title
        <input
          required
          minLength={5}
          maxLength={160}
          placeholder="e.g. Elevated payment failures & latency"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="form-row">
        <label className="form-label">
          Service
          <input
            required
            minLength={2}
            maxLength={80}
            pattern="[a-zA-Z0-9_-]+"
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </label>
        <label className="form-label">
          Severity
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="critical">SEV 1 · Critical</option>
            <option value="high">SEV 2 · High</option>
            <option value="medium">SEV 3 · Medium</option>
          </select>
        </label>
      </div>
      <label className="form-label">
        Log snapshot
        <textarea
          required
          minLength={10}
          maxLength={20000}
          rows={7}
          placeholder="Paste the alert’s relevant logs here..."
          value={logs}
          onChange={(e) => setLogs(e.target.value)}
        />
      </label>
      <div className="form-hint">
        <ShieldCheck size={13} /> Common API keys, tokens, and passwords are
        redacted before storage.
      </div>
      {synthetic && (
        <div className="form-hint">
          <FlaskConical size={13} /> Example text is synthetic. This incident is
          user-created.
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={useExample}
        >
          <FlaskConical size={14} /> Use example alert
        </button>
        <button className="button button-primary" disabled={busy}>
          {busy ? (
            <LoaderCircle size={15} className="spin" />
          ) : (
            <Sparkles size={15} />
          )}
          {busy ? "Creating..." : "Create & investigate"}
        </button>
      </div>
    </form>
  );
}

function VerdictForm({
  incident,
  analysis,
  onSaved,
}: {
  incident: Incident;
  analysis: Analysis;
  onSaved: (item: Incident) => void;
}) {
  const [fix, setFix] = useState(
    analysis.diagnosis.recommendations[0]?.title || "",
  );
  const [rootCause, setRootCause] = useState(
    analysis.diagnosis.hypotheses[0]?.explanation || "",
  );
  const [outcome, setOutcome] = useState("worked");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const result = await post<{ incident: Incident }>(
            `/incidents/${incident.id}/verdict`,
            {
              analysis_id: analysis.id,
              fix,
              root_cause: rootCause,
              outcome,
              notes,
            },
          );
          onSaved(result.incident);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="modal-eyebrow">
        <GitBranch size={15} /> CLOSE THE LEARNING LOOP
      </div>
      <h2 id="modal-title">What should we remember?</h2>
      <p className="modal-description">
        Your verdict becomes evidence for the next related incident. Confirm or
        correct the suggested cause before saving.
      </p>
      <div className="outcome-options">
        <button
          type="button"
          className={outcome === "worked" ? "selected worked" : ""}
          onClick={() => setOutcome("worked")}
        >
          <CircleCheck size={20} />
          <span>
            <strong>The fix worked</strong>
            <small>Resolve & remember</small>
          </span>
          {outcome === "worked" && <Check size={15} />}
        </button>
        <button
          type="button"
          className={outcome === "failed" ? "selected failed" : ""}
          onClick={() => setOutcome("failed")}
        >
          <ShieldX size={20} />
          <span>
            <strong>The fix failed</strong>
            <small>Keep investigating</small>
          </span>
          {outcome === "failed" && <Check size={15} />}
        </button>
      </div>
      <label className="form-label">
        Fix attempted
        <input
          required
          minLength={5}
          maxLength={1000}
          value={fix}
          onChange={(e) => setFix(e.target.value)}
        />
      </label>
      <label className="form-label">
        Confirmed or suspected root cause
        <textarea
          required
          minLength={5}
          maxLength={2000}
          rows={3}
          value={rootCause}
          onChange={(e) => setRootCause(e.target.value)}
        />
      </label>
      <label className="form-label">
        What happened? <span className="dim">(optional)</span>
        <textarea
          rows={3}
          maxLength={4000}
          placeholder="What changed? How did you verify the outcome?"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="verdict-note">
        <BrainCircuit size={16} />
        <p>
          {outcome === "worked"
            ? "This closes the incident and makes the successful fix available to future recalls."
            : "This keeps the incident open and remembers the failed fix as a warning."}{" "}
          Cloud indexing is asynchronous.
        </p>
      </div>
      <div className="modal-actions">
        <span className="mono dim">{incident.id}</span>
        <button className="button button-primary" disabled={busy}>
          {busy ? (
            <LoaderCircle size={15} className="spin" />
          ) : (
            <CheckCheck size={15} />
          )}
          {busy ? "Remembering..." : "Save to memory"}
        </button>
      </div>
    </form>
  );
}
