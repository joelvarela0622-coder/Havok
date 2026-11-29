"use client";

import { useEffect, useState } from "react";

export default function LogsPage() {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/admin/logs")
      .then((r) => r.json())
      .then((d) => d.ok && setLogs(d.logs));
  }, []);

  return (
    <>
      <div className="page-title">Logs</div>
      <div className="page-sub">Auth events, key generation, staff actions</div>
      <div className="card">
        {logs.length === 0 && <div className="empty">No logs</div>}
        {logs.map((l) => (
          <div className="log-row" key={l.id}>
            <span className={`log-type ${l.type}`}>{l.type}</span>
            <span className="log-msg">
              <strong>{l.actor}</strong> — {l.message}
            </span>
            <span className="log-time">{new Date(l.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </>
  );
}
