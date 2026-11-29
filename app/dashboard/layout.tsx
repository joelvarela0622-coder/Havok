import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Sidebar from "@/components/Sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/");

  return (
    <div className="layout">
      <Sidebar username={session.username} role={session.role} />
      <main className="main">{children}</main>
    </div>
  );
}
