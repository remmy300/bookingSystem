import type { ReactNode } from "react";
import ConsoleLayout from "@/components/ConsoleLayout";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ConsoleLayout>{children}</ConsoleLayout>;
}
