"use client";

import { useMemo, useState } from "react";
import LogoutButton from "@/components/LogoutButton";
import styles from "@/app/dashboard/page.module.css";

const TABS = [
  { id: "events", label: "Events" },
  { id: "new-event", label: "New Event" },
  { id: "past-events", label: "Past Events" },
  { id: "teams", label: "Teams" },
];

const CONTACT_OPTIONS = ["L", "P", "G", "F"];
const FIELDER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const HIT_RESULT_OPTIONS = ["SINGLE", "DOUBLE", "TRIPLE", "HOME_RUN"];

const POSITION_LABELS = { 1: "P", 2: "C", 3: "1B", 4: "2B", 5: "3B", 6: "SS", 7: "LF", 8: "CF", 9: "RF" };
const OUT_COLOR = "#e43f3f";
const HIT_COLOR = "#2f65ff";
const HOME_RUN_COLOR = "#8b5cf6";

function formatDate(v) { return new Date(v).toLocaleString(); }
function sortPlayers(players) { return [...players].sort((a,b)=>Number(a.name)-Number(b.name)||a.name.localeCompare(b.name)); }
function deriveContactType(entry) {
  if (entry.contactType) return entry.contactType;
  if (entry.action === "LINE_OUT") return "L";
  if (entry.action === "POP_OUT") return "P";
  if (entry.action === "GROUND_OUT") return "G";
  if (entry.action === "FLY_OUT") return "F";
  return null;
}
function actionNotation(entry) {
  if (entry.action === "WALK") {
    return "BB";
  }
  if (HIT_RESULT_OPTIONS.includes(entry.action)) {
    const baseLabel =
      entry.action === "SINGLE"
        ? "1B"
        : entry.action === "DOUBLE"
          ? "2B"
          : entry.action === "TRIPLE"
            ? "3B"
            : "HR";
    if (entry.action !== "HOME_RUN" && entry.contactType) {
      return `${baseLabel} ${entry.contactType}`;
    }
    return baseLabel;
  }
  const c = deriveContactType(entry);
  if (!c) return entry.action.replaceAll("_", " ");
  return `${c} ${entry.primaryFielder || ""}${entry.secondaryFielder ? `-${entry.secondaryFielder}` : ""}`.trim();
}

function isOutAction(action) {
  return ["LINE_OUT", "POP_OUT", "GROUND_OUT", "FLY_OUT"].includes(action);
}

function normalizePlotPath(entry) {
  if (Array.isArray(entry.plotPath) && entry.plotPath.length >= 2) {
    return entry.plotPath;
  }
  if (
    entry.plotStartX !== null &&
    entry.plotStartY !== null &&
    entry.plotEndX !== null &&
    entry.plotEndY !== null
  ) {
    return [
      { x: entry.plotStartX, y: entry.plotStartY },
      { x: entry.plotEndX, y: entry.plotEndY },
    ];
  }
  return null;
}

function toPolylinePoints(path) {
  return path.map((p) => `${p.x},${p.y}`).join(" ");
}

function getPlotColor(entry) {
  if (entry.action === "HOME_RUN") return HOME_RUN_COLOR;
  if (entry.action === "WALK") return "#000000";
  if (isOutAction(entry.action)) return OUT_COLOR;
  if (HIT_RESULT_OPTIONS.includes(entry.action)) return HIT_COLOR;
  return "#d8dee9";
}

function isGroundHit(entry) {
  return ["SINGLE", "DOUBLE", "TRIPLE"].includes(entry.action) && deriveContactType(entry) === "G";
}

export default function DashboardClient({ user, initialTeams, initialEvents }) {
  const [activeTab, setActiveTab] = useState("events");
  const [teams, setTeams] = useState(initialTeams);
  const [events, setEvents] = useState(initialEvents);

  const [teamName, setTeamName] = useState("");
  const [jerseyInput, setJerseyInput] = useState("");
  const [draftJerseys, setDraftJerseys] = useState([]);
  const [teamError, setTeamError] = useState("");
  const [creatingTeam, setCreatingTeam] = useState(false);

  const [eventTeamId, setEventTeamId] = useState(initialTeams[0]?.id || "");
  const [eventDate, setEventDate] = useState("");
  const [eventError, setEventError] = useState("");
  const [creatingEvent, setCreatingEvent] = useState(false);

  const [selectedEventId, setSelectedEventId] = useState("");
  const [expandedPlayerId, setExpandedPlayerId] = useState("");
  const [notesByPlayer, setNotesByPlayer] = useState({});
  const [draftPlotByPlayer, setDraftPlotByPlayer] = useState({});
  const [drawEnabledByPlayer, setDrawEnabledByPlayer] = useState({});
  const [drawActiveByPlayer, setDrawActiveByPlayer] = useState({});
  const [outcomeByPlayer, setOutcomeByPlayer] = useState({});
  const [hitResultByPlayer, setHitResultByPlayer] = useState({});
  const [contactByPlayer, setContactByPlayer] = useState({});
  const [primaryByPlayer, setPrimaryByPlayer] = useState({});
  const [secondaryByPlayer, setSecondaryByPlayer] = useState({});
  const [actionError, setActionError] = useState("");
  const [savingAction, setSavingAction] = useState(false);
  const [closingEvent, setClosingEvent] = useState(false);

  const liveEvents = useMemo(() => events.filter((e) => e.status === "LIVE"), [events]);
  const pastEvents = useMemo(() => events.filter((e) => e.status === "FINAL"), [events]);
  const selectedEvent = useMemo(() => liveEvents.find((e) => e.id === selectedEventId) || null, [liveEvents, selectedEventId]);
  const selectedEventPlayers = useMemo(() => (selectedEvent ? sortPlayers(selectedEvent.team.players) : []), [selectedEvent]);
  function getPlayerActions(playerId) {
    if (!selectedEvent) return [];
    return selectedEvent.actions.filter((a) => a.playerId === playerId).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
  }
  function updateEventState(eventId, updater) { setEvents((c) => c.map((e) => (e.id === eventId ? updater(e) : e))); }

  function resetDraftDrawing(playerId) {
    setDrawEnabledByPlayer((c) => ({ ...c, [playerId]: false }));
    setDrawActiveByPlayer((c) => ({ ...c, [playerId]: false }));
    setDraftPlotByPlayer((c) => ({ ...c, [playerId]: [] }));
  }

  function resetPlayerFields(playerId) {
    setNotesByPlayer((c) => ({ ...c, [playerId]: "" }));
    setOutcomeByPlayer((c) => ({ ...c, [playerId]: "" }));
    setHitResultByPlayer((c) => ({ ...c, [playerId]: "" }));
    setContactByPlayer((c) => ({ ...c, [playerId]: "" }));
    setPrimaryByPlayer((c) => ({ ...c, [playerId]: "" }));
    setSecondaryByPlayer((c) => ({ ...c, [playerId]: "" }));
    resetDraftDrawing(playerId);
  }

  function isAtBatInputComplete(playerId) {
    const outcomeType = outcomeByPlayer[playerId];
    const hitResult = hitResultByPlayer[playerId];
    const contactType = contactByPlayer[playerId];
    const primaryFielder = primaryByPlayer[playerId];
    if (!outcomeType) return false;
    if (outcomeType === "OUT") return Boolean(contactType && primaryFielder);
    if (outcomeType === "BASE_HIT") {
      if (!hitResult) return false;
      if (hitResult === "HOME_RUN") return true;
      return ["L", "G"].includes(contactType);
    }
    return outcomeType === "WALK";
  }

  function getPointFromPointer(event) {
    const svg = event.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * 600) / rect.width;
    const y = ((event.clientY - rect.top) * 500) / rect.height;
    return {
      x: Math.max(0, Math.min(600, x)),
      y: Math.max(0, Math.min(500, y)),
    };
  }

  function startDrawing(playerId) {
    setActionError("");
    setDrawEnabledByPlayer((c) => ({ ...c, [playerId]: true }));
    setDrawActiveByPlayer((c) => ({ ...c, [playerId]: false }));
    setDraftPlotByPlayer((c) => ({ ...c, [playerId]: [] }));
  }

  function handleDrawPointerDown(playerId, event) {
    if (!drawEnabledByPlayer[playerId]) return;
    event.preventDefault();
    const point = getPointFromPointer(event);
    setDrawActiveByPlayer((c) => ({ ...c, [playerId]: true }));
    setDraftPlotByPlayer((c) => ({ ...c, [playerId]: [point] }));
  }

  function handleDrawPointerMove(playerId, event) {
    if (!drawEnabledByPlayer[playerId] || !drawActiveByPlayer[playerId]) return;
    event.preventDefault();
    const point = getPointFromPointer(event);
    setDraftPlotByPlayer((c) => {
      const prev = c[playerId] || [];
      const last = prev[prev.length - 1];
      if (last && Math.abs(last.x - point.x) < 1.5 && Math.abs(last.y - point.y) < 1.5) {
        return c;
      }
      return { ...c, [playerId]: [...prev, point] };
    });
  }

  function handleDrawPointerUp(playerId) {
    if (!drawEnabledByPlayer[playerId]) return;
    setDrawActiveByPlayer((c) => ({ ...c, [playerId]: false }));
  }

  async function createTeam(event) {
    event.preventDefault();
    setTeamError("");
    setCreatingTeam(true);
    try {
      const res = await fetch("/api/teams", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teamName, jerseyNumbers: draftJerseys }) });
      const data = await res.json();
      if (!res.ok) return setTeamError(data.error || "Failed to create team.");
      setTeams((c) => [data.team, ...c]);
      setTeamName(""); setDraftJerseys([]); setJerseyInput(""); setEventTeamId((c) => c || data.team.id); setActiveTab("events");
    } catch { setTeamError("Unexpected network error."); } finally { setCreatingTeam(false); }
  }

  async function createEvent(event) {
    event.preventDefault();
    setEventError("");
    setCreatingEvent(true);
    try {
      const res = await fetch("/api/game-events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teamId: eventTeamId, eventDate }) });
      const data = await res.json();
      if (!res.ok) return setEventError(data.error || "Failed to create event.");
      setEvents((c) => [data.event, ...c]);
      setSelectedEventId(data.event.id); setExpandedPlayerId(""); setEventDate(""); setActiveTab("events");
    } catch { setEventError("Unexpected network error."); } finally { setCreatingEvent(false); }
  }

  async function addPlayerAtBat(playerId) {
    if (!selectedEvent) return setActionError("Select an event first.");
    const outcomeType = outcomeByPlayer[playerId];
    const hitResult = hitResultByPlayer[playerId];
    const contactType = contactByPlayer[playerId];
    const primaryFielder = primaryByPlayer[playerId];
    const secondaryFielder = secondaryByPlayer[playerId] || null;
    const draftPlot = draftPlotByPlayer[playerId] || [];
    if (!outcomeType) return setActionError("Choose Out, Base Hit, or Walk.");
    if (!isAtBatInputComplete(playerId)) {
      return setActionError("Complete the at-bat inputs first, then draw.");
    }
    if (!draftPlot || draftPlot.length < 2) {
      return setActionError("Draw the at-bat path, then click Done & Save AB.");
    }
    if (outcomeType === "OUT" && (!contactType || !primaryFielder)) {
      return setActionError("For outs, choose L/P/G/F and a primary fielder number.");
    }
    if (outcomeType === "BASE_HIT") {
      if (!hitResult) return setActionError("Choose single, double, triple, or home run.");
      if (hitResult !== "HOME_RUN" && !["L", "G"].includes(contactType)) {
        return setActionError("Single/Double/Triple require L or G.");
      }
    }

    setActionError("");
    setSavingAction(true);
    try {
      const payload =
        outcomeType === "OUT"
          ? {
              playerId,
              contactType,
              primaryFielder: Number(primaryFielder),
              secondaryFielder: secondaryFielder ? Number(secondaryFielder) : null,
              plotPath: draftPlot,
              notes: notesByPlayer[playerId] || "",
            }
          : outcomeType === "BASE_HIT"
            ? hitResult === "HOME_RUN"
              ? {
                  playerId,
                  action: "HOME_RUN",
                  plotPath: draftPlot,
                  notes: notesByPlayer[playerId] || "",
                }
                : {
                    playerId,
                    action: hitResult,
                    contactType,
                    plotPath: draftPlot,
                    notes: notesByPlayer[playerId] || "",
                  }
          : {
              playerId,
              action: "WALK",
              plotPath: draftPlot,
              notes: notesByPlayer[playerId] || "",
            };
      const res = await fetch(`/api/game-events/${selectedEvent.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return setActionError(data.error || "Failed to save at-bat.");
      updateEventState(selectedEvent.id, (e) => ({ ...e, actions: [...e.actions, data.action] }));
      resetPlayerFields(playerId);
    } catch { setActionError("Unexpected network error."); } finally { setSavingAction(false); }
  }

  async function deleteAction(actionId) {
    if (!selectedEvent) return;
    setActionError("");
    setSavingAction(true);
    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}/actions/${actionId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) return setActionError(data.error || "Failed to remove at-bat.");
      updateEventState(selectedEvent.id, (e) => ({ ...e, actions: e.actions.filter((a) => a.id !== data.actionId) }));
    } catch { setActionError("Unexpected network error."); } finally { setSavingAction(false); }
  }

  function handleDeleteFromPlotList(event, actionId) {
    event.stopPropagation();
    void deleteAction(actionId);
  }

  async function markGameOver() {
    if (!selectedEvent) return;
    setActionError(""); setClosingEvent(true);
    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "FINAL" }) });
      const data = await res.json();
      if (!res.ok) return setActionError(data.error || "Failed to close event.");
      updateEventState(selectedEvent.id, () => data.event);
      setSelectedEventId(""); setExpandedPlayerId(""); setActiveTab("past-events");
    } catch { setActionError("Unexpected network error."); } finally { setClosingEvent(false); }
  }

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <p className={styles.sidebarTitle}>FieldIQ</p>
          <p className={styles.sidebarUser}>{user.name || user.email}</p>
          <nav className={styles.tabList}>
            {TABS.map((tab) => (
              <button key={tab.id} type="button" className={activeTab === tab.id ? styles.tabActive : styles.tab} onClick={() => setActiveTab(tab.id)}>
                {tab.label}
              </button>
            ))}
          </nav>
          <LogoutButton className={styles.logoutBtn} />
        </aside>

        <section className={styles.panel}>
          {activeTab === "teams" ? (
            <div>
              <h1>Teams</h1>
              <p className={styles.muted}>Create a team, then add players by jersey number.</p>
              <form className={styles.form} onSubmit={createTeam}>
                <label htmlFor="teamName">Team name</label>
                <input id="teamName" value={teamName} onChange={(e) => setTeamName(e.target.value)} required />

                <label htmlFor="jerseyNumber">Player jersey number</label>
                <div className={styles.inlineRow}>
                  <input id="jerseyNumber" value={jerseyInput} onChange={(e) => setJerseyInput(e.target.value)} placeholder="e.g. 27" />
                  <button type="button" className={styles.plusBtn} onClick={() => { const j = jerseyInput.trim(); if (j && !draftJerseys.includes(j)) { setDraftJerseys((c) => [...c, j]); setJerseyInput(""); } }}>+</button>
                </div>

                <div className={styles.jerseyList}>
                  {draftJerseys.map((jersey) => (
                    <span key={jersey}>#{jersey}<button type="button" onClick={() => setDraftJerseys((c) => c.filter((x) => x !== jersey))}>x</button></span>
                  ))}
                </div>

                {teamError ? <p className={styles.error}>{teamError}</p> : null}
                <button className={styles.primaryBtn} type="submit" disabled={creatingTeam}>{creatingTeam ? "Creating..." : "Create team"}</button>
              </form>

              <div className={styles.collection}>
                <h2>Existing teams</h2>
                {teams.length === 0 ? <p className={styles.muted}>No teams yet.</p> : (
                  <ul>{teams.map((team) => <li key={team.id}><strong>{team.name}</strong><span>{sortPlayers(team.players).map((p) => `#${p.name}`).join(", ")}</span></li>)}</ul>
                )}
              </div>
            </div>
          ) : null}

          {activeTab === "events" ? (
            <div>
              <h1>Events</h1>
              <p className={styles.muted}>Live events only. Complete AB inputs, then draw and save.</p>
              <div className={styles.collection}>
                <h2>Live events</h2>
                {liveEvents.length === 0 ? <p className={styles.muted}>No live events. Create one in the New Event tab.</p> : (
                  <ul>{liveEvents.map((event) => (
                    <li key={event.id}><button type="button" className={selectedEventId === event.id ? styles.eventActive : styles.eventButton} onClick={() => { setSelectedEventId(event.id); setExpandedPlayerId(""); setActionError(""); }}><strong>{event.team.name}</strong><span>{formatDate(event.eventDate)}</span></button></li>
                  ))}</ul>
                )}
              </div>

              {selectedEvent ? (
                <div className={styles.playerSection}>
                  <h2>{selectedEvent.team.name} | {formatDate(selectedEvent.eventDate)}</h2>
                  <button type="button" className={styles.primaryBtn} onClick={markGameOver} disabled={closingEvent}>{closingEvent ? "Closing..." : "Game Over"}</button>

                  <div className={styles.playerListVertical}>
                    {selectedEventPlayers.map((player) => {
                      const playerActions = getPlayerActions(player.id);
                      const playerPlottedActions = playerActions
                        .map((entry) => {
                          const plotPath = normalizePlotPath(entry);
                          if (!plotPath) return null;
                          return {
                            ...entry,
                            plotPath,
                            strokeColor: getPlotColor(entry),
                            isGroundHit: isGroundHit(entry),
                          };
                        })
                        .filter(Boolean);
                      const draftPlot = draftPlotByPlayer[player.id] || [];
                      const isExpanded = expandedPlayerId === player.id;
                      const selectedOutcome = outcomeByPlayer[player.id] || "";
                      const selectedHitResult = hitResultByPlayer[player.id] || "";
                      const selectedContact = contactByPlayer[player.id] || "";
                      const selectedPrimary = primaryByPlayer[player.id] || "";
                      const selectedSecondary = secondaryByPlayer[player.id] || "";
                      const canStartDrawing = isAtBatInputComplete(player.id);
                      const isDrawEnabled = Boolean(drawEnabledByPlayer[player.id]);

                      return (
                        <div key={player.id} className={styles.playerItem}>
                          <button type="button" className={isExpanded ? styles.playerActive : styles.playerButton} onClick={() => setExpandedPlayerId((c) => (c === player.id ? "" : player.id))}><span>#{player.name}</span><small>{playerActions.length} at-bat(s)</small></button>
                          {isExpanded ? (
                            <div className={styles.playerDropdown}>
                              <div className={styles.plotCard}>
                                <h3>Player Plot | #{player.name}</h3>
                                <svg
                                  className={styles.diamondSvg}
                                  viewBox="0 0 600 500"
                                  role="img"
                                  onPointerDown={(event) => handleDrawPointerDown(player.id, event)}
                                  onPointerMove={(event) => handleDrawPointerMove(player.id, event)}
                                  onPointerUp={() => handleDrawPointerUp(player.id)}
                                  onPointerLeave={() => handleDrawPointerUp(player.id)}
                                >
                                  <defs>
                                    <linearGradient id={`grass-${player.id}`} x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#4ea64d" />
                                      <stop offset="100%" stopColor="#2f7c34" />
                                    </linearGradient>
                                    <linearGradient id={`dirt-${player.id}`} x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#c99557" />
                                      <stop offset="100%" stopColor="#a97843" />
                                    </linearGradient>
                                  </defs>
                                  <rect x="0" y="0" width="600" height="500" fill={`url(#grass-${player.id})`} />
                                  <path
                                    d="M80 390 Q300 130 520 390 L300 470 Z"
                                    fill={`url(#dirt-${player.id})`}
                                    opacity="0.92"
                                  />
                                  <path d="M80 390 L300 470 L520 390" fill="none" stroke="#f8f6f2" strokeWidth="4" />
                                  <rect x="294" y="272" width="12" height="12" fill="#fff" stroke="#c9c9c9" />
                                  <rect x="108" y="367" width="12" height="12" fill="#fff" stroke="#c9c9c9" />
                                  <rect x="480" y="367" width="12" height="12" fill="#fff" stroke="#c9c9c9" />
                                  <circle cx="300" cy="350" r="12" fill="#f3e6cf" stroke="#b89362" />
                                  <circle cx="300" cy="468" r="18" fill="#f7f1e7" stroke="#c9c9c9" />
                                  {playerActions.length > 0 ? (
                                    <g>
                                      <rect
                                        x="12"
                                        y="12"
                                        width="220"
                                        height={Math.min(18 + playerActions.length * 18, 190)}
                                        fill="rgba(3, 22, 47, 0.62)"
                                        rx="8"
                                      />
                                      {playerActions.slice(0, 9).map((entry, index) => (
                                        <g key={`label-${entry.id}`}>
                                          <text
                                            x="20"
                                            y={33 + index * 18}
                                            fill="#f3f8ff"
                                            fontSize="12"
                                            fontWeight="600"
                                          >
                                            {`AB ${index + 1}: ${actionNotation(entry)}`}
                                          </text>
                                          <rect
                                            x="208"
                                            y={22 + index * 18}
                                            width="12"
                                            height="12"
                                            fill="rgba(255,255,255,0.2)"
                                            rx="2"
                                            style={{ cursor: "pointer" }}
                                            onPointerDown={(event) => event.stopPropagation()}
                                            onClick={(event) => handleDeleteFromPlotList(event, entry.id)}
                                          />
                                          <text
                                            x="214"
                                            y={32 + index * 18}
                                            textAnchor="middle"
                                            fill="#ffffff"
                                            fontSize="10"
                                            fontWeight="700"
                                            style={{ cursor: "pointer", userSelect: "none" }}
                                            onPointerDown={(event) => event.stopPropagation()}
                                            onClick={(event) => handleDeleteFromPlotList(event, entry.id)}
                                          >
                                            x
                                          </text>
                                        </g>
                                      ))}
                                    </g>
                                  ) : null}
                                  {playerPlottedActions.map((entry) => {
                                    return (
                                      <polyline
                                        key={entry.id}
                                        points={toPolylinePoints(entry.plotPath)}
                                        fill="none"
                                        stroke={entry.strokeColor}
                                        strokeWidth="3"
                                        strokeLinejoin="round"
                                        strokeLinecap="round"
                                        strokeDasharray={entry.isGroundHit ? "7 7" : undefined}
                                      />
                                    );
                                  })}
                                  {draftPlot.length >= 2 ? (
                                    <polyline
                                      points={toPolylinePoints(draftPlot)}
                                      fill="none"
                                      stroke="#ffffff"
                                      strokeWidth="2"
                                      strokeLinejoin="round"
                                      strokeLinecap="round"
                                      strokeDasharray="6 4"
                                    />
                                  ) : null}
                                </svg>
                                <div className={styles.inlineActions}>
                                  <span className={styles.muted}>
                                    {isDrawEnabled
                                      ? "Draw freehand on the field. Click Done & Save AB when finished."
                                      : "Finish AB inputs, then click Start Drawing."}
                                  </span>
                                  <button
                                    type="button"
                                    className={styles.secondaryBtn}
                                    onClick={() => startDrawing(player.id)}
                                    disabled={!canStartDrawing || savingAction}
                                  >
                                    Start Drawing
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.secondaryBtn}
                                    onClick={() => resetDraftDrawing(player.id)}
                                    disabled={draftPlot.length === 0}
                                  >
                                    Clear Draw
                                  </button>
                                </div>
                                <div className={styles.plotLegend}>
                                  <span><i style={{ background: OUT_COLOR }} />Outs</span>
                                  <span><i style={{ background: HIT_COLOR }} />Hits</span>
                                  <span><i style={{ background: HOME_RUN_COLOR }} />Home Runs</span>
                                  <span><i style={{ background: "#000000" }} />Walks</span>
                                </div>
                              </div>

                              <label className={styles.inlineLabel}>Outcome</label>
                              <div className={styles.contactRow}>
                                {["OUT", "BASE_HIT", "WALK"].map((option) => (
                                  <button
                                    key={`${player.id}-outcome-${option}`}
                                    type="button"
                                    className={
                                      selectedOutcome === option
                                        ? styles.contactActive
                                        : styles.contactBtn
                                    }
                                    onClick={() =>
                                      {
                                        setOutcomeByPlayer((c) => ({ ...c, [player.id]: option }));
                                        resetDraftDrawing(player.id);
                                      }
                                    }
                                  >
                                    {option === "BASE_HIT" ? "Base Hit" : option}
                                  </button>
                                ))}
                              </div>

                              {selectedOutcome === "OUT" ? (
                                <>
                                  <label className={styles.inlineLabel}>Out Type</label>
                                  <div className={styles.contactRow}>{CONTACT_OPTIONS.map((opt) => <button key={`${player.id}-${opt}`} type="button" className={selectedContact === opt ? styles.contactActive : styles.contactBtn} onClick={() => { setContactByPlayer((c) => ({ ...c, [player.id]: opt })); resetDraftDrawing(player.id); }}>{opt}</button>)}</div>
                                  <label className={styles.inlineLabel}>Primary fielder</label>
                                  <div className={styles.fielderGrid}>{FIELDER_NUMBERS.map((n) => <button key={`${player.id}-p-${n}`} type="button" className={selectedPrimary === String(n) ? styles.fielderActive : styles.fielderBtn} onClick={() => { setPrimaryByPlayer((c) => ({ ...c, [player.id]: String(n) })); resetDraftDrawing(player.id); }}>{n}<small>{POSITION_LABELS[n]}</small></button>)}</div>
                                  <label className={styles.inlineLabel}>Secondary fielder (optional)</label>
                                  <div className={styles.fielderGrid}><button type="button" className={selectedSecondary === "" ? styles.fielderActive : styles.fielderBtn} onClick={() => { setSecondaryByPlayer((c) => ({ ...c, [player.id]: "" })); resetDraftDrawing(player.id); }}>None</button>{FIELDER_NUMBERS.map((n) => <button key={`${player.id}-s-${n}`} type="button" className={selectedSecondary === String(n) ? styles.fielderActive : styles.fielderBtn} onClick={() => { setSecondaryByPlayer((c) => ({ ...c, [player.id]: String(n) })); resetDraftDrawing(player.id); }}>{n}</button>)}</div>
                                </>
                              ) : selectedOutcome === "BASE_HIT" ? (
                                <>
                                  <label className={styles.inlineLabel}>Hit Result</label>
                                  <div className={styles.contactRow}>
                                    {HIT_RESULT_OPTIONS.map((option) => (
                                      <button
                                        key={`${player.id}-hit-${option}`}
                                        type="button"
                                        className={
                                          selectedHitResult === option
                                            ? styles.contactActive
                                            : styles.contactBtn
                                        }
                                        onClick={() => {
                                          setHitResultByPlayer((c) => ({ ...c, [player.id]: option }));
                                          resetDraftDrawing(player.id);
                                        }}
                                      >
                                        {option.replace("_", " ")}
                                      </button>
                                    ))}
                                  </div>
                                  {selectedHitResult && selectedHitResult !== "HOME_RUN" ? (
                                    <>
                                      <div className={styles.contactRow}>
                                        {["L", "G"].map((opt) => (
                                          <button
                                            key={`${player.id}-hit-contact-${opt}`}
                                            type="button"
                                            className={
                                              selectedContact === opt
                                                ? styles.contactActive
                                                : styles.contactBtn
                                            }
                                            onClick={() => {
                                              setContactByPlayer((c) => ({ ...c, [player.id]: opt }));
                                              resetDraftDrawing(player.id);
                                            }}
                                          >
                                            {opt}
                                          </button>
                                        ))}
                                      </div>
                                    </>
                                  ) : null}
                                </>
                              ) : null}

                              <label htmlFor={`notes-${player.id}`}>Notes (optional)</label>
                              <textarea id={`notes-${player.id}`} rows={2} value={notesByPlayer[player.id] || ""} onChange={(e) => setNotesByPlayer((c) => ({ ...c, [player.id]: e.target.value }))} placeholder="Notes for this at-bat" />
                              <button
                                type="button"
                                className={styles.primaryBtn}
                                onClick={() => addPlayerAtBat(player.id)}
                                disabled={savingAction || !drawEnabledByPlayer[player.id] || draftPlot.length < 2}
                              >
                                {savingAction ? "Saving..." : "Done & Save AB"}
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  {actionError ? <p className={styles.error}>{actionError}</p> : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === "new-event" ? (
            <div>
              <h1>New Event</h1>
              <p className={styles.muted}>Create an event from a pre-existing team.</p>
              {teams.length === 0 ? <p className={styles.error}>Create a team first in the Teams tab.</p> : (
                <form className={styles.form} onSubmit={createEvent}>
                  <label htmlFor="eventTeam">Team</label>
                  <select id="eventTeam" value={eventTeamId} onChange={(e) => setEventTeamId(e.target.value)} required>
                    <option value="">Select team</option>
                    {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                  </select>
                  <label htmlFor="eventDate">Game date</label>
                  <input id="eventDate" type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
                  {eventError ? <p className={styles.error}>{eventError}</p> : null}
                  <button className={styles.primaryBtn} type="submit" disabled={creatingEvent}>{creatingEvent ? "Creating..." : "Create event"}</button>
                </form>
              )}
            </div>
          ) : null}

          {activeTab === "past-events" ? (
            <div>
              <h1>Past Events</h1>
              <p className={styles.muted}>Completed events.</p>
              <div className={styles.collection}>
                {pastEvents.length === 0 ? <p className={styles.muted}>No past events yet.</p> : (
                  <ul>{pastEvents.map((event) => <li key={event.id}><strong>{event.team.name} | {formatDate(event.eventDate)}</strong><span>{event.actions.length} at-bat entries logged</span></li>)}</ul>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
