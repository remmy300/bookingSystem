"use client";

import { googleAction } from "@/app/(auth)/actions";

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.5 7l7.3 5.7c4.3-4 6.9-9.9 6.9-17.2z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

export default function GoogleButton({
  next = "",
  role,
  timezone,
}: {
  next?: string;
  role?: string;
  timezone?: string;
}) {
  return (
    <div className="mb-5">
      <form action={googleAction}>
        <input type="hidden" name="next" value={next} />
        {role && <input type="hidden" name="role" value={role} />}
        {timezone && <input type="hidden" name="timezone" value={timezone} />}
        <button
          type="submit"
          className="flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-line bg-surface text-sm font-medium transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <GoogleLogo /> Continue with Google
        </button>
      </form>
      <div
        className="mt-5 flex items-center gap-3 text-xs text-muted"
        role="separator"
      >
        <span className="h-px flex-1 bg-line" /> or{" "}
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
