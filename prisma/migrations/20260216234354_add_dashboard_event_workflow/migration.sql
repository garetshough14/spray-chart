-- CreateEnum
CREATE TYPE "PlayerAction" AS ENUM ('SINGLE', 'DOUBLE', 'TRIPLE', 'HOME_RUN', 'WALK', 'STRIKEOUT', 'GROUND_OUT', 'FLY_OUT');

-- CreateTable
CREATE TABLE "GameEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamePlayerAction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameEventId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "action" "PlayerAction" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GamePlayerAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameEvent_userId_eventDate_idx" ON "GameEvent"("userId", "eventDate");

-- CreateIndex
CREATE INDEX "GameEvent_teamId_eventDate_idx" ON "GameEvent"("teamId", "eventDate");

-- CreateIndex
CREATE INDEX "GamePlayerAction_userId_createdAt_idx" ON "GamePlayerAction"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GamePlayerAction_gameEventId_playerId_key" ON "GamePlayerAction"("gameEventId", "playerId");

-- AddForeignKey
ALTER TABLE "GameEvent" ADD CONSTRAINT "GameEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameEvent" ADD CONSTRAINT "GameEvent_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlayerAction" ADD CONSTRAINT "GamePlayerAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlayerAction" ADD CONSTRAINT "GamePlayerAction_gameEventId_fkey" FOREIGN KEY ("gameEventId") REFERENCES "GameEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlayerAction" ADD CONSTRAINT "GamePlayerAction_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
