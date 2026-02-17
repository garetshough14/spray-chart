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

async function validateScope(eventId, actionId, userId) {
  return prisma.gamePlayerAction.findFirst({
    where: {
      id: actionId,
      gameEventId: eventId,
      userId,
    },
    include: { player: true },
  });
}

export async function PUT(request, { params }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { eventId, actionId } = await params;
    const body = await request.json();
    const action = String(body.action || "").trim();
    const notes = String(body.notes || "").trim();

    if (!eventId || !actionId || !VALID_ACTIONS.has(action)) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const existing = await validateScope(eventId, actionId, sessionUser.userId);
    if (!existing) {
      return NextResponse.json({ error: "Action not found." }, { status: 404 });
    }

    const updated = await prisma.gamePlayerAction.update({
      where: { id: existing.id },
      data: {
        action,
        notes: notes || null,
      },
      include: { player: true },
    });

    return NextResponse.json({ action: serializeAction(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update action." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { eventId, actionId } = await params;
    if (!eventId || !actionId) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const existing = await validateScope(eventId, actionId, sessionUser.userId);
    if (!existing) {
      return NextResponse.json({ error: "Action not found." }, { status: 404 });
    }

    await prisma.gamePlayerAction.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, actionId: existing.id });
  } catch {
    return NextResponse.json({ error: "Failed to delete action." }, { status: 500 });
  }
}
