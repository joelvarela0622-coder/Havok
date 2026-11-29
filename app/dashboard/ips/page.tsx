"use client";

import { useEffect, useState } from "react";

export default function IpsPage() {
  const [banned, setBanned] = useState<any[]>([]);
  const [seen, setSeen] = useState<any[]>([]);
  const [ip, setIp] = useState("");
  const [reason, setReason] = useState("");

  async function load() {
    const r = await fetch("/api/admin/ips");
    const d = await r.json();
    if (d.ok) {
      setBanned(d.banned || []);
      setSeen(d.seen || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function ban(target?: string, why?: string) {
    const value = (target || ip).trim();
    if (!value) return;
    await fetch("/api/admin/ips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip: value, reason: why || reason }),
    });
    setIp("");
    setReason("");
    load();
  }

  async function unban(id: string, ipAddr: string) {
    await fetch("/api/admin/ips", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ip: ipAddr }),
    });
    load();
  }

  return (
    <>
      <div className="page-title">IPs</div>
      <div className="page-sub">Tracked client IPs and bans</div>

      <div className="card">
        <h3>Ban IP</h3>
        <div className="toolbar">
          <input
            placeholder="IP address"
            value={ip}
            onChange={(e) => setIp(e.target.value)}
            style={{ minWidth: 180 }}
          />
          <input
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ flex: 1 }}
          />
          <button className="btn btn-primary" onClick={() => ban()}>
            Ban IP
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Banned IPs</h3>
        <table>
          <thead>
            <tr>
              <th>IP</th>
              <th>Reason</th>
              <th>Banned By</th>
              <th>When</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {banned.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  No banned IPs
                </td>
              </tr>
            )}
            {banned.map((b) => (
              <tr key={b.id}>
                <td className="mono">{b.ip}</td>
                <td>{b.reason || "—"}</td>
                <td>{b.bannedBy}</td>
                <td>{new Date(b.bannedAt).toLocaleString()}</td>
                <td>
                  <button className="btn-danger" onClick={() => unban(b.id, b.ip)}>
                    Unban
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Seen IPs</h3>
        <table>
          <thead>
            <tr>
              <th>IP</th>
              <th>Keys</th>
              <th>Logins</th>
              <th>Last Seen</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {seen.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  No IPs recorded yet — they appear when someone redeems a key
                </td>
              </tr>
            )}
            {seen.map((s) => (
              <tr key={s.ip}>
                <td className="mono">{s.ip}</td>
                <td className="mono" style={{ fontSize: 11 }}>
                  {s.keys?.slice(0, 3).join(", ") || "—"}
                </td>
                <td>{s.logins}</td>
                <td>{new Date(s.lastSeen).toLocaleString()}</td>
                <td>
                  <button className="btn-danger" onClick={() => ban(s.ip, "manual from seen list")}>
                    Ban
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
