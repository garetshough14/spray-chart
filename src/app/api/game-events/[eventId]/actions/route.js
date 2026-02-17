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

export async function POST(request, { params }) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { eventId } = await params;
    const body = await request.json();
    const playerId = String(body.playerId || "").trim();
    const providedAction = String(body.action || "").trim();
    const contactType = String(body.contactType || "").trim();
    const action = providedAction || CONTACT_TO_ACTION[contactType];
    const primaryFielder = parseFielder(body.primaryFielder);
    const secondaryFielder = parseFielder(body.secondaryFielder);
    const plotPath = parsePlotPath(body.plotPath);
    const notes = String(body.notes || "").trim();

    if (!eventId || !playerId || !action) {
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

    if (!plotPath) {
      return NextResponse.json(
        { error: "Drawn plot path is required." },
        { status: 400 }
      );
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
        contactType: isOut ? contactType : isHit && !isHomeRun ? contactType : null,
        primaryFielder: isOut ? primaryFielder : null,
        secondaryFielder: isOut ? secondaryFielder : null,
        outfieldZone: null,
        plotStartX: plotPath[0].x,
        plotStartY: plotPath[0].y,
        plotEndX: plotPath[plotPath.length - 1].x,
        plotEndY: plotPath[plotPath.length - 1].y,
        plotPath,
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
