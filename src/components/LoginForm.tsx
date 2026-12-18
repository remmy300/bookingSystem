"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/app/(auth)/actions";
import AuthTabs from "@/components/AuthTabs";
import GoogleButton from "@/components/GoogleButton";
import PasswordInput from "@/components/PasswordInput";
import { Alert, Button, Field, Input } from "@/components/ui";
import { validate, type FieldErrors } from "@/lib/validate";
import { loginSchema } from "@/schemas/auth";

export default function LoginForm({ google = false }: { google?: boolean }) {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const oauthError = params.get("error");
  const [state, action, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );
  const [errors, setErrors] = useState<FieldErrors>({});

  // Check with the shared schema first; only a valid form reaches the server action.
  function onSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    const f = new FormData(e.currentTarget);
    const check = validate(loginSchema, { email: f.get("email"), password: f.get("password") });
    setErrors(check.ok ? {} : check.errors);
    if (!check.ok) e.preventDefault();
  }

  return (
    <>
      <AuthTabs active="login" next={next} />
      <form action={action} onSubmit={onSubmit} noValidate className="space-y-5">
        <input type="hidden" name="next" value={next} />
        {state.error && <Alert>{state.error}</Alert>}
        {!state.error && oauthError && (
          <Alert>
            Google sign-in didn&rsquo;t complete. Please try again or use your
            email and password.
          </Alert>
        )}
        <Field label="Email" error={errors.email?.[0]}>
          <Input
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Password" error={errors.password?.[0]}>
          <PasswordInput
            name="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </Field>
        <Button type="submit" full size="lg" loading={pending}>
          {pending ? "Signing in" : "Sign in to Bookly"}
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
      {google && <GoogleButton next={next} />}
    </>
  );
}
