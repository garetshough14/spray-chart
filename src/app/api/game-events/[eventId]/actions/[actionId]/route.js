import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

const CONTACT_TO_ACTION = {
  L: "LINE_OUT",
  P: "POP_OUT",
  G: "GROUND_OUT",
  F: "FLY_OUT",
};
const HIT_ACTIONS = new Set(["SINGLE", "DOUBLE", "TRIPLE", "HOME_RUN"]);
const NON_OUT_ACTIONS = new Set(["WALK", ...HIT_ACTIONS]);

function parseFielder(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9) {
    return null;
  }
  return parsed;
}

function parsePlotPath(value) {
  if (!Array.isArray(value) || value.length < 2) {
    return null;
  }

  const points = [];
  for (const point of value) {
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }
    if (x < 0 || x > 600 || y < 0 || y > 500) {
      return null;
    }
    points.push({ x, y });
  }
  return points;
}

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
    const providedAction = String(body.action || "").trim();
    const contactType = String(body.contactType || "").trim();
    const action = providedAction || CONTACT_TO_ACTION[contactType];
    const primaryFielder = parseFielder(body.primaryFielder);
    const secondaryFielder = parseFielder(body.secondaryFielder);
    const plotPath = parsePlotPath(body.plotPath);
    const notes = String(body.notes || "").trim();

    if (!eventId || !actionId || !action) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const isOut = new Set(["LINE_OUT", "POP_OUT", "GROUND_OUT", "FLY_OUT"]).has(action);
    const isNonOut = NON_OUT_ACTIONS.has(action);
    if (!isOut && !isNonOut) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    if (isOut && !CONTACT_TO_ACTION[contactType]) {
      return NextResponse.json(
        { error: "Outs require contact type L/P/G/F." },
        { status: 400 }
      );
    }

    if (isOut && primaryFielder === null) {
      return NextResponse.json(
        { error: "Primary fielder is required for outs." },
        { status: 400 }
      );
    }

    if (isOut && secondaryFielder !== null && secondaryFielder === primaryFielder) {
      return NextResponse.json(
        { error: "Primary and secondary fielder cannot be the same." },
        { status: 400 }
      );
    }

    const isHit = HIT_ACTIONS.has(action);
    const isHomeRun = action === "HOME_RUN";
    if (isHit && !isHomeRun && !["L", "G"].includes(contactType)) {
      return NextResponse.json(
        { error: "Single/Double/Triple require L or G." },
        { status: 400 }
      );
    }

    const existing = await validateScope(eventId, actionId, sessionUser.userId);
    if (!existing) {
      return NextResponse.json({ error: "Action not found." }, { status: 404 });
    }

    if (body.plotPath !== undefined && !plotPath) {
      return NextResponse.json(
        { error: "Drawn plot path is invalid." },
        { status: 400 }
      );
    }

    const nextPlotPath = plotPath || existing.plotPath || null;
    const hasNextPath = Array.isArray(nextPlotPath) && nextPlotPath.length >= 2;

    const updated = await prisma.gamePlayerAction.update({
      where: { id: existing.id },
      data: {
        action,
        contactType: isOut ? contactType : isHit && !isHomeRun ? contactType : null,
        primaryFielder: isOut ? primaryFielder : null,
        secondaryFielder: isOut ? secondaryFielder : null,
        outfieldZone: null,
        plotStartX: hasNextPath ? nextPlotPath[0].x : null,
        plotStartY: hasNextPath ? nextPlotPath[0].y : null,
        plotEndX: hasNextPath ? nextPlotPath[nextPlotPath.length - 1].x : null,
        plotEndY: hasNextPath ? nextPlotPath[nextPlotPath.length - 1].y : null,
        plotPath: nextPlotPath,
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
