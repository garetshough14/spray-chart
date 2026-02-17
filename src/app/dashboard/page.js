import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import DashboardClient from "@/components/DashboardClient";

function serializeTeam(team) {
  return {
    ...team,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
    players: team.players.map((player) => ({
      ...player,
      createdAt: player.createdAt.toISOString(),
      updatedAt: player.updatedAt.toISOString(),
    })),
  };
}

function serializeEvent(event) {
  return {
    ...event,
    eventDate: event.eventDate.toISOString(),
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    team: serializeTeam(event.team),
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

export default async function DashboardPage() {
  const user = await getSessionUser();

  if (!user?.userId) {
    redirect("/login");
  }

  const [teams, events] = await Promise.all([
    prisma.team.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: "desc" },
      include: {
        players: {
          orderBy: { name: "asc" },
        },
      },
    }),
    prisma.gameEvent.findMany({
      where: { userId: user.userId },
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
          include: { player: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  return (
    <DashboardClient
      user={user}
      initialTeams={teams.map(serializeTeam)}
      initialEvents={events.map(serializeEvent)}
    />
  );
}
