"use client";

import { useEffect, useState } from "react";

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setStats(d.stats);
          setRecent(d.recent || []);
        }
      });
  }, []);

  if (!stats) return <div className="empty">Loading…</div>;

  return (
    <>
      <div className="page-title">Dashboard</div>
      <div className="page-sub">Overview of your key auth system</div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Total Keys</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Active</div>
          <div className="stat-value green">{stats.active}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Unused</div>
          <div className="stat-value">{stats.unused}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Banned</div>
          <div className="stat-value red">{stats.banned}</div>
        </div>
      </div>
      <div className="stats">
        <div className="stat">
          <div className="stat-label">Expired</div>
          <div className="stat-value">{stats.expired}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Lifetime</div>
          <div className="stat-value amber">{stats.lifetime}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Staff</div>
          <div className="stat-value">{stats.staff}</div>
        </div>
        <div className="stat" style={{ opacity: 0.4 }}>
          <div className="stat-label">—</div>
          <div className="stat-value">—</div>
        </div>
      </div>

      <div className="card">
        <h3>Recent Activity</h3>
        {recent.length === 0 && <div className="empty">No activity yet</div>}
        {recent.map((l) => (
          <div className="log-row" key={l.id}>
            <span className={`log-type ${l.type}`}>{l.type}</span>
            <span className="log-msg">
              {l.actor} {l.message !== l.actor ? `→ ${l.message}` : ""}
            </span>
            <span className="log-time">{new Date(l.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </>
  );
}
