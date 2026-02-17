-- CreateEnum
CREATE TYPE "GameEventStatus" AS ENUM ('LIVE', 'FINAL');

-- AlterTable
ALTER TABLE "GameEvent" ADD COLUMN     "status" "GameEventStatus" NOT NULL DEFAULT 'LIVE';
