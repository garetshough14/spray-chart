import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

const VALID_BATTED_BALL_TYPES = new Set([
  "GROUND_BALL",
  "LINE_DRIVE",
  "FLY_BALL",
  "POP_UP",
]);

const VALID_BAT_SIDES = new Set(["LEFT", "RIGHT", "SWITCH"]);
const VALID_PITCHER_HANDS = new Set(["LEFT", "RIGHT"]);

function toOptionalFloat(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const playerName = String(body.playerName || "").trim();
    const teamName = String(body.teamName || "").trim();
    const battedBallType = String(body.battedBallType || "").trim();
    const batSide = String(body.batSide || "").trim();
    const pitcherHandedness = String(body.pitcherHandedness || "").trim();
    const notes = String(body.notes || "").trim();
    const x = Number(body.x);
    const y = Number(body.y);
    const eventDate = body.eventDate ? new Date(body.eventDate) : new Date();
    const exitVelocity = toOptionalFloat(body.exitVelocity);
    const launchAngle = toOptionalFloat(body.launchAngle);

    if (!playerName) {
      return NextResponse.json(
        { error: "Player name is required." },
        { status: 400 }
      );
    }

    if (!VALID_BATTED_BALL_TYPES.has(battedBallType)) {
      return NextResponse.json(
        { error: "Invalid batted ball type." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(x) || x < -250 || x > 250) {
      return NextResponse.json(
        { error: "X must be between -250 and 250 feet." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(y) || y < 0 || y > 450) {
      return NextResponse.json(
        { error: "Y must be between 0 and 450 feet." },
        { status: 400 }
      );
    }

    if (Number.isNaN(eventDate.getTime())) {
      return NextResponse.json({ error: "Invalid event date." }, { status: 400 });
    }

    if (batSide && !VALID_BAT_SIDES.has(batSide)) {
      return NextResponse.json({ error: "Invalid bat side." }, { status: 400 });
    }

    if (pitcherHandedness && !VALID_PITCHER_HANDS.has(pitcherHandedness)) {
      return NextResponse.json(
        { error: "Invalid pitcher handedness." },
        { status: 400 }
      );
    }

    let team = null;
    if (teamName) {
      team = await prisma.team.upsert({
        where: {
          userId_name: {
            userId: sessionUser.userId,
            name: teamName,
          },
        },
        update: {},
        create: {
          userId: sessionUser.userId,
          name: teamName,
        },
      });
    }

    const existingPlayer = await prisma.player.findFirst({
      where: {
        userId: sessionUser.userId,
        name: playerName,
      },
    });

    const player = existingPlayer
      ? await prisma.player.update({
          where: { id: existingPlayer.id },
          data: {
            batSide: batSide || existingPlayer.batSide,
            teamId: team?.id || existingPlayer.teamId,
          },
        })
      : await prisma.player.create({
          data: {
            userId: sessionUser.userId,
            name: playerName,
            batSide: batSide || null,
            teamId: team?.id || null,
          },
        });

    const event = await prisma.sprayEvent.create({
      data: {
        userId: sessionUser.userId,
        playerId: player.id,
        teamId: team?.id || player.teamId || null,
        eventDate,
        battedBallType,
        pitcherHandedness: pitcherHandedness || null,
        x,
        y,
        exitVelocity,
        launchAngle,
        notes: notes || null,
      },
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create spray event." },
      { status: 500 }
    );
  }
}
