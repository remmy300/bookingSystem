"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/(auth)/actions";
import GoogleButton from "@/components/GoogleButton";
import { Alert, Button, Field, Input } from "@/components/ui";

export default function LoginForm({ google = false }: { google?: boolean }) {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const oauthError = params.get("error");
  const [state, action, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <>
      {google && <GoogleButton next={next} />}
      <form action={action} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        {state.error && <Alert>{state.error}</Alert>}
        {!state.error && oauthError && (
          <Alert>
            Google sign-in didn&rsquo;t complete. Please try again or use your
            email and password.
          </Alert>
        )}
        <Field label="Email">
          <Input
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none"
          />
        </Field>
        <Field label="Password">
          <Input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none"
          />
        </Field>
        <Button type="submit" full size="lg" loading={pending}>
          {pending ? "Signing in" : "Sign in"}
        </Button>
        <p className="text-center text-sm text-muted">
          New here?{" "}
          <Link
            href={
              next ? `/register?next=${encodeURIComponent(next)}` : "/register"
            }
            className="font-medium text-brand hover:underline"
          >
            Create an account
          </Link>
        </p>
      </form>
    </>
  );
}
