-- DropIndex
DROP INDEX "GamePlayerAction_gameEventId_playerId_key";

-- CreateIndex
CREATE INDEX "GamePlayerAction_gameEventId_playerId_idx" ON "GamePlayerAction"("gameEventId", "playerId");
