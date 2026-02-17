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

const ACTION_OPTIONS = [
  { value: "SINGLE", label: "Single" },
  { value: "DOUBLE", label: "Double" },
  { value: "TRIPLE", label: "Triple" },
  { value: "HOME_RUN", label: "Home Run" },
  { value: "WALK", label: "Walk" },
  { value: "STRIKEOUT", label: "Strikeout" },
  { value: "GROUND_OUT", label: "Ground Out" },
  { value: "FLY_OUT", label: "Fly Out" },
];

function formatDate(dateValue) {
  return new Date(dateValue).toLocaleString();
}

function sortPlayers(players) {
  return [...players].sort((a, b) => {
    const aNum = Number(a.name);
    const bNum = Number(b.name);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
      return aNum - bNum;
    }
    return a.name.localeCompare(b.name);
  });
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
  const [actionError, setActionError] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  const [editingActionId, setEditingActionId] = useState("");
  const [editActionValue, setEditActionValue] = useState("SINGLE");
  const [editNotes, setEditNotes] = useState("");
  const [closingEvent, setClosingEvent] = useState(false);

  const liveEvents = useMemo(
    () => events.filter((event) => event.status === "LIVE"),
    [events]
  );

  const pastEvents = useMemo(() => events.filter((event) => event.status === "FINAL"), [events]);

  const selectedEvent = useMemo(
    () => liveEvents.find((event) => event.id === selectedEventId) || null,
    [liveEvents, selectedEventId]
  );

  const selectedEventPlayers = useMemo(
    () => (selectedEvent ? sortPlayers(selectedEvent.team.players) : []),
    [selectedEvent]
  );

  function getPlayerActions(playerId) {
    if (!selectedEvent) {
      return [];
    }
    return selectedEvent.actions
      .filter((entry) => entry.playerId === playerId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  function addDraftPlayer() {
    const jersey = jerseyInput.trim();
    if (!jersey || draftJerseys.includes(jersey)) {
      return;
    }
    setDraftJerseys((current) => [...current, jersey]);
    setJerseyInput("");
  }

  function removeDraftPlayer(jersey) {
    setDraftJerseys((current) => current.filter((item) => item !== jersey));
  }

  function updateEventState(eventId, updater) {
    setEvents((current) =>
      current.map((event) => (event.id === eventId ? updater(event) : event))
    );
  }

  async function createTeam(event) {
    event.preventDefault();
    setTeamError("");
    setCreatingTeam(true);

    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamName, jerseyNumbers: draftJerseys }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTeamError(data.error || "Failed to create team.");
        return;
      }

      setTeams((current) => [data.team, ...current]);
      setTeamName("");
      setDraftJerseys([]);
      setJerseyInput("");
      setEventTeamId((current) => current || data.team.id);
      setActiveTab("events");
    } catch {
      setTeamError("Unexpected network error.");
    } finally {
      setCreatingTeam(false);
    }
  }

  async function createEvent(event) {
    event.preventDefault();
    setEventError("");
    setCreatingEvent(true);

    try {
      const res = await fetch("/api/game-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId: eventTeamId, eventDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEventError(data.error || "Failed to create event.");
        return;
      }

      setEvents((current) => [data.event, ...current]);
      setSelectedEventId(data.event.id);
      setExpandedPlayerId("");
      setEditingActionId("");
      setEventDate("");
      setActiveTab("events");
    } catch {
      setEventError("Unexpected network error.");
    } finally {
      setCreatingEvent(false);
    }
  }

  async function addPlayerAtBat(playerId, action) {
    if (!selectedEvent) {
      setActionError("Select an event first.");
      return;
    }

    setActionError("");
    setSavingAction(true);

    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId,
          action,
          notes: notesByPlayer[playerId] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to save at-bat.");
        return;
      }

      updateEventState(selectedEvent.id, (event) => ({
        ...event,
        actions: [...event.actions, data.action],
      }));
      setNotesByPlayer((current) => ({ ...current, [playerId]: "" }));
    } catch {
      setActionError("Unexpected network error.");
    } finally {
      setSavingAction(false);
    }
  }

  function startEditAction(actionEntry) {
    setEditingActionId(actionEntry.id);
    setEditActionValue(actionEntry.action);
    setEditNotes(actionEntry.notes || "");
  }

  function cancelEditAction() {
    setEditingActionId("");
    setEditActionValue("SINGLE");
    setEditNotes("");
  }

  async function saveEditedAction(actionId) {
    if (!selectedEvent) {
      return;
    }
    setActionError("");
    setSavingAction(true);

    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}/actions/${actionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editActionValue,
          notes: editNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to update at-bat.");
        return;
      }

      updateEventState(selectedEvent.id, (event) => ({
        ...event,
        actions: event.actions.map((entry) => (entry.id === actionId ? data.action : entry)),
      }));
      cancelEditAction();
    } catch {
      setActionError("Unexpected network error.");
    } finally {
      setSavingAction(false);
    }
  }

  async function deleteAction(actionId) {
    if (!selectedEvent) {
      return;
    }
    setActionError("");
    setSavingAction(true);

    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}/actions/${actionId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to remove at-bat.");
        return;
      }

      updateEventState(selectedEvent.id, (event) => ({
        ...event,
        actions: event.actions.filter((entry) => entry.id !== data.actionId),
      }));
      if (editingActionId === actionId) {
        cancelEditAction();
      }
    } catch {
      setActionError("Unexpected network error.");
    } finally {
      setSavingAction(false);
    }
  }

  async function markGameOver() {
    if (!selectedEvent) {
      return;
    }

    setActionError("");
    setClosingEvent(true);

    try {
      const res = await fetch(`/api/game-events/${selectedEvent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "FINAL" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Failed to close event.");
        return;
      }

      updateEventState(selectedEvent.id, () => data.event);
      setSelectedEventId("");
      setExpandedPlayerId("");
      setEditingActionId("");
      setActiveTab("past-events");
    } catch {
      setActionError("Unexpected network error.");
    } finally {
      setClosingEvent(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <p className={styles.sidebarTitle}>FieldIQ</p>
          <p className={styles.sidebarUser}>{user.name || user.email}</p>
          <nav className={styles.tabList}>
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeTab === tab.id ? styles.tabActive : styles.tab}
                onClick={() => setActiveTab(tab.id)}
              >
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
              <p className={styles.muted}>
                Create a team, then add players by jersey number.
              </p>
              <form className={styles.form} onSubmit={createTeam}>
                <label htmlFor="teamName">Team name</label>
                <input
                  id="teamName"
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  required
                />

                <label htmlFor="jerseyNumber">Player jersey number</label>
                <div className={styles.inlineRow}>
                  <input
                    id="jerseyNumber"
                    value={jerseyInput}
                    onChange={(event) => setJerseyInput(event.target.value)}
                    placeholder="e.g. 27"
                  />
                  <button type="button" className={styles.plusBtn} onClick={addDraftPlayer}>
                    +
                  </button>
                </div>

                <div className={styles.jerseyList}>
                  {draftJerseys.map((jersey) => (
                    <span key={jersey}>
                      #{jersey}
                      <button type="button" onClick={() => removeDraftPlayer(jersey)}>
                        x
                      </button>
                    </span>
                  ))}
                </div>

                {teamError ? <p className={styles.error}>{teamError}</p> : null}
                <button className={styles.primaryBtn} type="submit" disabled={creatingTeam}>
                  {creatingTeam ? "Creating..." : "Create team"}
                </button>
              </form>

              <div className={styles.collection}>
                <h2>Existing teams</h2>
                {teams.length === 0 ? (
                  <p className={styles.muted}>No teams yet.</p>
                ) : (
                  <ul>
                    {teams.map((team) => (
                      <li key={team.id}>
                        <strong>{team.name}</strong>
                        <span>
                          {sortPlayers(team.players)
                            .map((player) => `#${player.name}`)
                            .join(", ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          {activeTab === "events" ? (
            <div>
              <h1>Events</h1>
              <p className={styles.muted}>
                Live events only. Click an event, then click a player to view at-bats.
              </p>

              <div className={styles.collection}>
                <h2>Live events</h2>
                {liveEvents.length === 0 ? (
                  <p className={styles.muted}>No live events. Create one in the New Event tab.</p>
                ) : (
                  <ul>
                    {liveEvents.map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          className={
                            selectedEventId === event.id ? styles.eventActive : styles.eventButton
                          }
                          onClick={() => {
                            setSelectedEventId(event.id);
                            setExpandedPlayerId("");
                            setEditingActionId("");
                            setActionError("");
                          }}
                        >
                          <strong>{event.team.name}</strong>
                          <span>{formatDate(event.eventDate)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selectedEvent ? (
                <div className={styles.playerSection}>
                  <h2>
                    {selectedEvent.team.name} | {formatDate(selectedEvent.eventDate)}
                  </h2>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={markGameOver}
                    disabled={closingEvent}
                  >
                    {closingEvent ? "Closing..." : "Game Over"}
                  </button>
                  <div className={styles.playerListVertical}>
                    {selectedEventPlayers.map((player) => {
                      const playerActions = getPlayerActions(player.id);
                      const isExpanded = expandedPlayerId === player.id;
                      return (
                        <div key={player.id} className={styles.playerItem}>
                          <button
                            type="button"
                            className={isExpanded ? styles.playerActive : styles.playerButton}
                            onClick={() =>
                              setExpandedPlayerId((current) =>
                                current === player.id ? "" : player.id
                              )
                            }
                          >
                            <span>#{player.name}</span>
                            <small>{playerActions.length} at-bat(s)</small>
                          </button>

                          {isExpanded ? (
                            <div className={styles.playerDropdown}>
                              <h3>At-bat history</h3>
                              {playerActions.length === 0 ? (
                                <p className={styles.muted}>No at-bats yet for this player.</p>
                              ) : (
                                <ul className={styles.atBatList}>
                                  {playerActions.map((entry, index) => (
                                    <li key={entry.id}>
                                      <div>
                                        <strong>
                                          AB {index + 1}: {entry.action.replaceAll("_", " ")}
                                        </strong>
                                        <p>{entry.notes || "No notes"}</p>
                                      </div>
                                      {editingActionId === entry.id ? (
                                        <div className={styles.editBox}>
                                          <select
                                            value={editActionValue}
                                            onChange={(event) =>
                                              setEditActionValue(event.target.value)
                                            }
                                          >
                                            {ACTION_OPTIONS.map((option) => (
                                              <option key={option.value} value={option.value}>
                                                {option.label}
                                              </option>
                                            ))}
                                          </select>
                                          <textarea
                                            rows={2}
                                            value={editNotes}
                                            onChange={(event) => setEditNotes(event.target.value)}
                                            placeholder="Notes (optional)"
                                          />
                                          <div className={styles.inlineActions}>
                                            <button
                                              type="button"
                                              className={styles.primaryBtn}
                                              onClick={() => saveEditedAction(entry.id)}
                                              disabled={savingAction}
                                            >
                                              Save
                                            </button>
                                            <button
                                              type="button"
                                              className={styles.secondaryBtn}
                                              onClick={cancelEditAction}
                                              disabled={savingAction}
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className={styles.inlineActions}>
                                          <button
                                            type="button"
                                            className={styles.secondaryBtn}
                                            onClick={() => startEditAction(entry)}
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            className={styles.secondaryBtn}
                                            onClick={() => deleteAction(entry.id)}
                                            disabled={savingAction}
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              )}

                              <label htmlFor={`notes-${player.id}`}>Notes (optional)</label>
                              <textarea
                                id={`notes-${player.id}`}
                                rows={2}
                                value={notesByPlayer[player.id] || ""}
                                onChange={(event) =>
                                  setNotesByPlayer((current) => ({
                                    ...current,
                                    [player.id]: event.target.value,
                                  }))
                                }
                                placeholder="Notes for next at-bat"
                              />

                              <div className={styles.actionsGrid}>
                                {ACTION_OPTIONS.map((option) => (
                                  <button
                                    key={option.value}
                                    type="button"
                                    disabled={savingAction}
                                    className={styles.secondaryBtn}
                                    onClick={() => addPlayerAtBat(player.id, option.value)}
                                  >
                                    {option.label}
                                  </button>
                                ))}
                              </div>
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
              {teams.length === 0 ? (
                <p className={styles.error}>Create a team first in the Teams tab.</p>
              ) : (
                <form className={styles.form} onSubmit={createEvent}>
                  <label htmlFor="eventTeam">Team</label>
                  <select
                    id="eventTeam"
                    value={eventTeamId}
                    onChange={(event) => setEventTeamId(event.target.value)}
                    required
                  >
                    <option value="">Select team</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="eventDate">Game date</label>
                  <input
                    id="eventDate"
                    type="datetime-local"
                    value={eventDate}
                    onChange={(event) => setEventDate(event.target.value)}
                  />

                  {eventError ? <p className={styles.error}>{eventError}</p> : null}
                  <button className={styles.primaryBtn} type="submit" disabled={creatingEvent}>
                    {creatingEvent ? "Creating..." : "Create event"}
                  </button>
                </form>
              )}
            </div>
          ) : null}

          {activeTab === "past-events" ? (
            <div>
              <h1>Past Events</h1>
              <p className={styles.muted}>Completed events.</p>
              <div className={styles.collection}>
                {pastEvents.length === 0 ? (
                  <p className={styles.muted}>No past events yet.</p>
                ) : (
                  <ul>
                    {pastEvents.map((event) => {
                      return (
                        <li key={event.id}>
                          <strong>
                            {event.team.name} | {formatDate(event.eventDate)}
                          </strong>
                          <span>
                            {event.actions.length} at-bat entries logged
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
