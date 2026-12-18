import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <LoginForm google={googleEnabled} />
    </Suspense>
  );
}
