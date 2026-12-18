import { Suspense, type ReactNode } from "react";
import ProviderSidebar from "@/components/ProviderSidebar";

export default function ProviderLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-6">
      {/* Reads the current path, so it sits behind a boundary. */}
      <Suspense fallback={<div className="hidden w-56 shrink-0 lg:block" />}>
        <ProviderSidebar />
      </Suspense>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
