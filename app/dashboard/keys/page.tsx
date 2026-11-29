"use client";

import { useEffect, useState } from "react";

type KeyRow = {
  id: string;
  key: string;
  status: string;
  duration: string;
  note: string;
  createdBy: string;
  hwid: string | null;
  claimedIp: string | null;
  expiresAt: string | null;
};

export default function KeysPage() {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [count, setCount] = useState(1);
  const [duration, setDuration] = useState("lifetime");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [generated, setGenerated] = useState<string[]>([]);

  async function load() {
    const r = await fetch("/api/admin/keys");
    const d = await r.json();
    if (d.ok) setKeys(d.keys);
  }

  useEffect(() => {
    load();
  }, []);

  async function generate() {
    setBusy(true);
    const r = await fetch("/api/admin/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count, duration, note }),
    });
    const d = await r.json();
    setBusy(false);
    if (d.ok) {
      setGenerated(d.keys);
      load();
    }
  }

  async function action(id: string, act: string) {
    await fetch("/api/admin/keys", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: act }),
    });
    load();
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div className="page-title">Keys</div>
          <div className="page-sub">Manage all license keys</div>
        </div>
      </div>

      <div className="card">
        <h3>Generate Keys</h3>
        <div className="toolbar">
          <input
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value) || 1)}
            style={{ width: 80 }}
          />
          <select value={duration} onChange={(e) => setDuration(e.target.value)}>
            <option value="1d">1 Day</option>
            <option value="3d">3 Days</option>
            <option value="7d">7 Days</option>
            <option value="30d">1 Month</option>
            <option value="365d">1 Year</option>
            <option value="lifetime">Lifetime</option>
          </select>
          <input
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ flex: 1, minWidth: 140 }}
          />
          <button className="btn btn-primary" onClick={generate} disabled={busy}>
            {busy ? "…" : "Generate Keys"}
          </button>
        </div>
        {generated.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>Just created:</div>
            {generated.map((k) => (
              <div key={k} className="mono" style={{ padding: "4px 0" }}>
                {k}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Status</th>
              <th>Duration</th>
              <th>Note</th>
              <th>Created By</th>
              <th>HWID</th>
              <th>Claimed IP</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 && (
              <tr>
                <td colSpan={9} className="empty">
                  No keys yet — generate some above
                </td>
              </tr>
            )}
            {keys.map((k) => (
              <tr key={k.id}>
                <td className="mono">{k.key}</td>
                <td>
                  <span className={`pill ${k.status}`}>{k.status.toUpperCase()}</span>
                </td>
                <td>
                  <span className={`pill ${k.duration === "lifetime" ? "lifetime" : "unused"}`}>
                    {k.duration.toUpperCase()}
                  </span>
                </td>
                <td>{k.note || "—"}</td>
                <td>{k.createdBy}</td>
                <td className="mono">{k.hwid ? k.hwid.slice(0, 14) + "…" : "—"}</td>
                <td className="mono">{k.claimedIp || "—"}</td>
                <td>{k.expiresAt ? new Date(k.expiresAt).toLocaleDateString() : "—"}</td>
                <td>
                  {k.status !== "banned" ? (
                    <button className="btn-danger" onClick={() => action(k.id, "ban")}>
                      Ban
                    </button>
                  ) : (
                    <button className="btn-danger" onClick={() => action(k.id, "unban")}>
                      Unban
                    </button>
                  )}
                  <button className="btn-danger" onClick={() => action(k.id, "reset_hwid")}>
                    Reset
                  </button>
                  <button className="btn-danger" onClick={() => action(k.id, "delete")}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
