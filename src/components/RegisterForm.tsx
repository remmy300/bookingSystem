"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { loginAction } from "@/app/(auth)/actions";
import AuthTabs from "@/components/AuthTabs";
import GoogleButton from "@/components/GoogleButton";
import PasswordInput from "@/components/PasswordInput";
import TimezoneSelect, {
  useDetectedTimeZone,
} from "@/components/TimezoneSelect";
import { Alert, Button, Field, Input, cn } from "@/components/ui";
import { validate } from "@/lib/validate";
import { registerSchema } from "@/schemas/auth";

type Role = "CUSTOMER" | "PROVIDER";
type FieldErrors = Record<string, string[] | undefined>;

const roles: { value: Role; title: string; text: string }[] =
  [
    {
      value: "CUSTOMER",
      title: "Customer",
      text: "Book and manage visits",
    },
    {
      value: "PROVIDER",
      title: "Provider",
      text: "Manage your schedule",
    },
  ];

export default function RegisterForm({ google = false }: { google?: boolean }) {
  const next = useSearchParams().get("next") ?? "";
  const [role, setRole] = useState<Role>("CUSTOMER");
  const detected = useDetectedTimeZone();
  const [chosenTz, setTimezone] = useState<string | null>(null);
  const timezone = chosenTz ?? detected ?? "Africa/Nairobi";
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setErrors({});
    setFormError(null);

    // Same rules the server applies, checked first so mistakes show up instantly.
    const check = validate(registerSchema, {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      role,
      timezone,
    });
    if (!check.ok) return setErrors(check.errors);

    startTransition(async () => {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          role,
          timezone,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrors(data.errors ?? {});
        setFormError(
          Object.keys(data.errors ?? {}).length
            ? null
            : (data.error ?? "Something went wrong. Please try again."),
        );
        return;
      }
      // Account created: sign in straight away instead of sending them to a login form.
      form.set("next", next);
      const result = await loginAction({}, form);
      if (result.error) setFormError(result.error); // on success the action redirects
    });
  }

  const err = (k: string) => errors[k]?.[0];

  return (
    <>
      <AuthTabs active="register" next={next} />
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError && <Alert>{formError}</Alert>}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">
            I am joining as
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {roles.map(({ value, title, text }) => (
              <label
                key={value}
                className={cn(
                  "cursor-pointer rounded-lg border-2 p-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand",
                  role === value ? "border-brand bg-brand-soft" : "border-line hover:border-brand",
                )}
              >
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} className="sr-only" />
                <span className={cn("block text-sm font-semibold", role === value && "text-brand")}>{title}</span>
                <span className="block text-xs text-muted">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Full name" error={err("name")}>
          <Input
            name="name"
            required
            autoComplete="name"
            placeholder="Jane Wanjiru"
            aria-invalid={!!err("name")}
          />
        </Field>
        <Field label="Email" error={err("email")}>
          <Input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!err("email")}
          />
        </Field>
        <Field
          label="Password"
          hint="At least 8 characters"
          error={err("password")}
        >
          <PasswordInput
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-invalid={!!err("password")}
          />
        </Field>

        {role === "PROVIDER" && (
          <Field
            label="Your timezone"
            hint="Working hours and bookings are shown in this timezone."
            error={err("timezone")}
          >
            <TimezoneSelect value={timezone} onChange={setTimezone} />
          </Field>
        )}

        <Button type="submit" full size="lg" loading={pending}>
          {pending ? "Creating account" : "Create account"}
        </Button>
        <p className="text-center text-sm text-muted">
          Already have an account?{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="font-medium text-brand hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
      {google && <GoogleButton next={next} role={role} timezone={timezone} />}
    </>
  );
}
