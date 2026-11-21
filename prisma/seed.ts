import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { defaultRows } from "../src/lib/schedule";

const prisma = new PrismaClient();

const DEMO = {
  email: "demo.provider@example.com",
  password: "password123",
  name: "Amani Wellness Studio",
};

const services = [
  {
    name: "Swedish Massage",
    description: "A relaxing full-body massage to release tension.",
    durationMinutes: 60,
    price: 3500,
  },
  {
    name: "Deep Tissue Massage",
    description: "Targeted pressure for chronic aches and stiff muscles.",
    durationMinutes: 90,
    price: 5000,
  },
  {
    name: "Consultation",
    description: "A short chat to plan the right treatment for you.",
    durationMinutes: 30,
    price: 1000,
  },
];

async function main() {
  const provider = await prisma.user.upsert({
    where: { email: DEMO.email },
    update: {},
    create: {
      email: DEMO.email,
      name: DEMO.name,
      passwordHash: await bcrypt.hash(DEMO.password, 12),
      role: "PROVIDER",
      timezone: "Africa/Nairobi",
      Availability: { create: defaultRows() },
    },
  });

  if (
    (await prisma.service.count({ where: { providerId: provider.id } })) === 0
  ) {
    await prisma.service.createMany({
      data: services.map((s) => ({
        ...s,
        currency: "KES",
        providerId: provider.id,
      })),
    });
  }

  console.log(`Demo provider ready: ${DEMO.email} / ${DEMO.password}`);
}

main().finally(() => prisma.$disconnect());
