import { Suspense, type ReactNode } from "react";
import ProviderSidebar from "@/components/ProviderSidebar";
import { auth } from "@/lib/auth";

async function Sidebar() {
  const session = await auth();
  if (!session?.user) return null;
  return <ProviderSidebar user={{ name: session.user.name ?? "Account", role: session.user.role }} />;
}

/** Sidebar plus content, shared by the provider and admin areas. */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-6">
      {/* Reads the session and current path, so it sits behind a boundary. */}
      <Suspense fallback={<div className="hidden w-60 shrink-0 lg:block" />}>
        <Sidebar />
      </Suspense>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
