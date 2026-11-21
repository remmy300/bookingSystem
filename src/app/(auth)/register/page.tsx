import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import RegisterForm from "@/components/RegisterForm";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Create your account
      </h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <RegisterForm google={googleEnabled} />
      </Suspense>
    </>
  );
}
