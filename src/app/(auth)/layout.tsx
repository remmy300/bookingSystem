import type { ReactNode } from "react";
import { Card } from "@/components/ui";

// Shared frame for the sign-in and register screens.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md pt-4 sm:pt-10">
      <Card className="p-6 sm:p-8">{children}</Card>
    </div>
  );
}
