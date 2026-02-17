import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

function serializeEvent(event) {
  return {
    ...event,
    eventDate: event.eventDate.toISOString(),
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    team: {
      ...event.team,
      createdAt: event.team.createdAt.toISOString(),
      updatedAt: event.team.updatedAt.toISOString(),
      players: event.team.players.map((player) => ({
        ...player,
        createdAt: player.createdAt.toISOString(),
      })),
    },
    actions: event.actions.map((action) => ({
      ...action,
      createdAt: action.createdAt.toISOString(),
      updatedAt: action.updatedAt.toISOString(),
      player: {
        ...action.player,
        createdAt: action.player.createdAt.toISOString(),
        updatedAt: action.player.updatedAt.toISOString(),
      },
    })),
  };
}

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const events = await prisma.gameEvent.findMany({
    where: { userId: sessionUser.userId },
    orderBy: { eventDate: "desc" },
    include: {
      team: {
        include: {
          players: {
            orderBy: { name: "asc" },
          },
        },
      },
      actions: {
        include: {
          player: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return NextResponse.json({ events: events.map(serializeEvent) });
}

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const teamId = String(body.teamId || "").trim();
    const eventDate = body.eventDate ? new Date(body.eventDate) : new Date();

    if (!teamId) {
      return NextResponse.json({ error: "Team is required." }, { status: 400 });
    }

    if (Number.isNaN(eventDate.getTime())) {
      return NextResponse.json({ error: "Invalid event date." }, { status: 400 });
    }

    const team = await prisma.team.findFirst({
      where: { id: teamId, userId: sessionUser.userId },
      select: { id: true },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found." }, { status: 404 });
    }

    const event = await prisma.gameEvent.create({
      data: {
        userId: sessionUser.userId,
        teamId,
        eventDate,
      },
      include: {
        team: {
          include: {
            players: {
              orderBy: { name: "asc" },
            },
          },
        },
        actions: {
          include: {
            player: true,
          },
        },
      },
    });

    return NextResponse.json({ event: serializeEvent(event) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create event." }, { status: 500 });
  }
}
