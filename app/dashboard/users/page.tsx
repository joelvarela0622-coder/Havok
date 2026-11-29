"use client";

import { useEffect, useState } from "react";

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/admin/users")
      .then((r) => r.json())
      .then((d) => d.ok && setUsers(d.users));
  }, []);

  return (
    <>
      <div className="page-title">Users</div>
      <div className="page-sub">Machines that have redeemed a key</div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>HWID</th>
              <th>IP</th>
              <th>First Seen</th>
              <th>Last Seen</th>
              <th>Logins</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  No users yet
                </td>
              </tr>
            )}
            {users.map((u) => (
              <tr key={u.id}>
                <td className="mono">{u.key}</td>
                <td className="mono">{u.hwid?.slice(0, 18) || "—"}</td>
                <td className="mono">{u.ip}</td>
                <td>{new Date(u.firstSeen).toLocaleString()}</td>
                <td>{new Date(u.lastSeen).toLocaleString()}</td>
                <td>{u.logins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
