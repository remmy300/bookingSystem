import type { ReactNode } from "react";
import ConsoleLayout from "@/components/ConsoleLayout";

export default function ProviderLayout({ children }: { children: ReactNode }) {
  return <ConsoleLayout>{children}</ConsoleLayout>;
}
