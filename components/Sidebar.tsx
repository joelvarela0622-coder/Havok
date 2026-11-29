"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/keys", label: "Keys" },
  { href: "/dashboard/ips", label: "IPs" },
  { href: "/dashboard/upload", label: "Upload" },
  { href: "/dashboard/logs", label: "Logs" },
];

export default function Sidebar({ username, role }: { username: string; role: string }) {
  const path = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/valk-logo.png" alt="VALK" className="brand-logo" />
        <div>
          VALK
          <span>KEY AUTH</span>
        </div>
      </div>
      <nav className="nav">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <div>Logged in as</div>
        <div style={{ fontWeight: 600, marginTop: 2 }}>{username}</div>
        <span className="badge">{role.toUpperCase()}</span>
        <button className="btn btn-ghost" style={{ width: "100%", marginTop: 12 }} onClick={logout}>
          Logout
        </button>
      </div>
    </aside>
  );
}
