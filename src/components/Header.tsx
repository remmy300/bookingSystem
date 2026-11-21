import { auth } from "@/lib/auth";
import HeaderNav from "@/components/HeaderNav";

// Reads the session (request-time data), so the layout renders this inside <Suspense>.
export default async function Header() {
  const session = await auth();
  const user = session?.user ? { name: session.user.name ?? "Account", role: session.user.role } : null;
  return <HeaderNav user={user} />;
}
