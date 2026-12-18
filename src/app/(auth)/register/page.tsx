import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import RegisterForm from "@/components/RegisterForm";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-128" />}>
      <RegisterForm google={googleEnabled} />
    </Suspense>
  );
}
