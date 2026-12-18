// Give an existing account the ADMIN role (there is deliberately no way to do this from the website):
//   npm run make-admin -- you@example.com
// The person must sign out and back in afterwards, because their role is kept in their session.
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run make-admin -- you@example.com");
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.update({ where: { email }, data: { role: "ADMIN" }, select: { name: true } });
    console.log(`${user.name} (${email}) is now an admin. Ask them to sign out and back in.`);
  } catch {
    console.error(`No account with the email ${email}. Register it on the site first.`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
