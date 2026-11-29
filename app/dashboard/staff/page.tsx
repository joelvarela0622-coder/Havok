"use client";

import { useEffect, useState } from "react";

export default function StaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("staff");

  async function load() {
    const r = await fetch("/api/admin/staff");
    const d = await r.json();
    if (d.ok) setStaff(d.staff);
  }

  useEffect(() => {
    load();
  }, []);

  async function create() {
    await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, role }),
    });
    setUsername("");
    setPassword("");
    load();
  }

  async function remove(id: string) {
    await fetch("/api/admin/staff", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    load();
  }

  return (
    <>
      <div className="page-title">Staff</div>
      <div className="page-sub">People who can access this panel</div>

      <div className="card">
        <h3>Add Staff</h3>
        <div className="toolbar">
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
          <button className="btn btn-primary" onClick={create}>
            Create
          </button>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Role</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td>{s.username}</td>
                <td>
                  <span className="badge">{s.role}</span>
                </td>
                <td>{new Date(s.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className="btn-danger" onClick={() => remove(s.id)}>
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
