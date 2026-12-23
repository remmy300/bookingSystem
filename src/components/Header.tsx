import { auth } from "@/lib/auth";
import { countUpcomingCustomerBookings } from "@/lib/bookingService";
import HeaderNav from "@/components/HeaderNav";

// Reads the session (request-time data), so the layout renders this inside <Suspense>.
export default async function Header() {
  const session = await auth();
  if (!session?.user) return <HeaderNav user={null} />;
  const { id, name, role } = session.user;
  const upcoming = id ? await countUpcomingCustomerBookings(id).catch(() => 0) : 0;
  return <HeaderNav user={{ name: name ?? "Account", role }} upcoming={upcoming} />;
}
