import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

const VALID_ACTIONS = new Set([
  "SINGLE",
  "DOUBLE",
  "TRIPLE",
  "HOME_RUN",
  "WALK",
  "STRIKEOUT",
  "GROUND_OUT",
  "FLY_OUT",
]);

function serializeAction(action) {
  return {
    ...action,
    createdAt: action.createdAt.toISOString(),
    updatedAt: action.updatedAt.toISOString(),
    player: {
      ...action.player,
      createdAt: action.player.createdAt.toISOString(),
      updatedAt: action.player.updatedAt.toISOString(),
    },
  };
}

export async function POST(request, { params }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { eventId } = await params;
    const body = await request.json();
    const playerId = String(body.playerId || "").trim();
    const action = String(body.action || "").trim();
    const notes = String(body.notes || "").trim();

    if (!eventId || !playerId || !VALID_ACTIONS.has(action)) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const event = await prisma.gameEvent.findFirst({
      where: {
        id: eventId,
        userId: sessionUser.userId,
      },
      select: {
        id: true,
        teamId: true,
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const player = await prisma.player.findFirst({
      where: {
        id: playerId,
        userId: sessionUser.userId,
        teamId: event.teamId,
      },
      select: { id: true },
    });

    if (!player) {
      return NextResponse.json(
        { error: "Player does not belong to this team." },
        { status: 400 }
      );
    }

    const savedAction = await prisma.gamePlayerAction.create({
      data: {
        userId: sessionUser.userId,
        gameEventId: event.id,
        playerId,
        action,
        notes: notes || null,
      },
      include: {
        player: true,
      },
    });

    return NextResponse.json({ action: serializeAction(savedAction) });
  } catch {
    return NextResponse.json(
      { error: "Failed to save player action." },
      { status: 500 }
    );
  }
}
