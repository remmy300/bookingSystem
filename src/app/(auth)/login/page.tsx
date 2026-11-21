import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Sign in to manage your bookings.
      </p>

      <Suspense fallback={<Skeleton className="h-72" />}>
        <LoginForm google={googleEnabled} />
      </Suspense>
    </>
  );
}
