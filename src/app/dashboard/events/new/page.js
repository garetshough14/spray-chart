"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./page.module.css";

const DEFAULT_FORM = {
  playerName: "",
  teamName: "",
  batSide: "",
  battedBallType: "GROUND_BALL",
  pitcherHandedness: "",
  x: "",
  y: "",
  exitVelocity: "",
  launchAngle: "",
  eventDate: "",
  notes: "",
};

export default function NewSprayEventPage() {
  const router = useRouter();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function onChange(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const res = await fetch("/api/spray-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save spray event.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unexpected network error.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.headerRow}>
          <h1>Add Spray Event</h1>
          <Link href="/dashboard" className={styles.backLink}>
            Back to dashboard
          </Link>
        </div>
        <p className={styles.hint}>
          Use x/y in feet from home plate perspective. X: -250 (left field) to
          +250 (right field), Y: 0 to 450.
        </p>
        <form className={styles.form} onSubmit={onSubmit}>
          <label htmlFor="playerName">Player name</label>
          <input
            id="playerName"
            name="playerName"
            value={form.playerName}
            onChange={onChange}
            required
          />

          <label htmlFor="teamName">Team name</label>
          <input id="teamName" name="teamName" value={form.teamName} onChange={onChange} />

          <label htmlFor="batSide">Batter side</label>
          <select id="batSide" name="batSide" value={form.batSide} onChange={onChange}>
            <option value="">Unknown</option>
            <option value="LEFT">Left</option>
            <option value="RIGHT">Right</option>
            <option value="SWITCH">Switch</option>
          </select>

          <label htmlFor="battedBallType">Batted ball type</label>
          <select
            id="battedBallType"
            name="battedBallType"
            value={form.battedBallType}
            onChange={onChange}
            required
          >
            <option value="GROUND_BALL">Ground ball</option>
            <option value="LINE_DRIVE">Line drive</option>
            <option value="FLY_BALL">Fly ball</option>
            <option value="POP_UP">Pop up</option>
          </select>

          <label htmlFor="pitcherHandedness">Pitcher handedness</label>
          <select
            id="pitcherHandedness"
            name="pitcherHandedness"
            value={form.pitcherHandedness}
            onChange={onChange}
          >
            <option value="">Unknown</option>
            <option value="LEFT">Left</option>
            <option value="RIGHT">Right</option>
          </select>

          <label htmlFor="x">X position (feet)</label>
          <input id="x" name="x" type="number" value={form.x} onChange={onChange} required />

          <label htmlFor="y">Y position (feet)</label>
          <input id="y" name="y" type="number" value={form.y} onChange={onChange} required />

          <label htmlFor="exitVelocity">Exit velocity (optional)</label>
          <input
            id="exitVelocity"
            name="exitVelocity"
            type="number"
            step="0.1"
            value={form.exitVelocity}
            onChange={onChange}
          />

          <label htmlFor="launchAngle">Launch angle (optional)</label>
          <input
            id="launchAngle"
            name="launchAngle"
            type="number"
            step="0.1"
            value={form.launchAngle}
            onChange={onChange}
          />

          <label htmlFor="eventDate">Event date/time (optional)</label>
          <input
            id="eventDate"
            name="eventDate"
            type="datetime-local"
            value={form.eventDate}
            onChange={onChange}
          />

          <label htmlFor="notes">Notes (optional)</label>
          <textarea id="notes" name="notes" value={form.notes} onChange={onChange} rows={3} />

          {error ? <p className={styles.error}>{error}</p> : null}

          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save event"}
          </button>
        </form>
      </section>
    </main>
  );
}
