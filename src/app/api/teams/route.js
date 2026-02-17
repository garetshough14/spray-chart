import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

function normalizeJersey(value) {
  return String(value || "").trim();
}

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teams = await prisma.team.findMany({
    where: { userId: sessionUser.userId },
    orderBy: { createdAt: "desc" },
    include: {
      players: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, createdAt: true },
      },
    },
  });

  return NextResponse.json({ teams });
}

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const teamName = String(body.teamName || "").trim();
    const jerseyNumbers = Array.isArray(body.jerseyNumbers)
      ? body.jerseyNumbers.map(normalizeJersey).filter(Boolean)
      : [];

    if (!teamName) {
      return NextResponse.json({ error: "Team name is required." }, { status: 400 });
    }

    if (jerseyNumbers.length === 0) {
      return NextResponse.json(
        { error: "Add at least one player jersey number." },
        { status: 400 }
      );
    }

    const uniqueJerseys = [...new Set(jerseyNumbers)];
    if (uniqueJerseys.length !== jerseyNumbers.length) {
      return NextResponse.json(
        { error: "Duplicate jersey numbers are not allowed." },
        { status: 400 }
      );
    }

    const existing = await prisma.team.findUnique({
      where: { userId_name: { userId: sessionUser.userId, name: teamName } },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A team with that name already exists." },
        { status: 409 }
      );
    }

    const team = await prisma.team.create({
      data: {
        userId: sessionUser.userId,
        name: teamName,
        players: {
          create: uniqueJerseys.map((jersey) => ({
            userId: sessionUser.userId,
            name: jersey,
          })),
        },
      },
      include: {
        players: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, createdAt: true },
        },
      },
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create team." }, { status: 500 });
  }
}
