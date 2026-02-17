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
        updatedAt: player.updatedAt.toISOString(),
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

export async function PATCH(request, { params }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { eventId } = await params;
    const body = await request.json();
    const status = String(body.status || "").trim();

    if (!eventId || !["LIVE", "FINAL"].includes(status)) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const existing = await prisma.gameEvent.findFirst({
      where: { id: eventId, userId: sessionUser.userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const updated = await prisma.gameEvent.update({
      where: { id: existing.id },
      data: { status },
      include: {
        team: {
          include: {
            players: {
              orderBy: { name: "asc" },
            },
          },
        },
        actions: {
          include: { player: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ event: serializeEvent(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update event." }, { status: 500 });
  }
}
