"use client";

import { Briefcase, User } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { loginAction } from "@/app/(auth)/actions";
import GoogleButton from "@/components/GoogleButton";
import TimezoneSelect, {
  useDetectedTimeZone,
} from "@/components/TimezoneSelect";
import { Alert, Button, Field, Input, cn } from "@/components/ui";

type Role = "CUSTOMER" | "PROVIDER";
type FieldErrors = Record<string, string[] | undefined>;

const roles: { value: Role; title: string; text: string; icon: typeof User }[] =
  [
    {
      value: "CUSTOMER",
      title: "I want to book",
      text: "Find services and book a time",
      icon: User,
    },
    {
      value: "PROVIDER",
      title: "I offer services",
      text: "Set your hours and get booked",
      icon: Briefcase,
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
      {google && <GoogleButton next={next} role={role} timezone={timezone} />}
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError && <Alert>{formError}</Alert>}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">
            I am joining as
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {roles.map(({ value, title, text, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  "cursor-pointer rounded-xl border p-3 transition-colors has-focus-visible outline-2 has- focus-visible:outline-brand",
                  role === value
                    ? "border-brand bg-brand-soft"
                    : "border-line hover:bg-surface-2",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none "
                />
                <Icon
                  className={cn(
                    "mb-2 size-5",
                    role === value ? "text-brand" : "text-muted",
                  )}
                  aria-hidden
                />
                <span className="block text-sm font-semibold">{title}</span>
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
            className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none"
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
            className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none"
          />
        </Field>
        <Field
          label="Password"
          hint="At least 8 characters"
          error={err("password")}
        >
          <Input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-invalid={!!err("password")}
            className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none"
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
    </>
  );
}
