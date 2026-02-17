-- CreateEnum
CREATE TYPE "OutfieldZone" AS ENUM ('LF', 'LCF', 'CF', 'RCF', 'RF');

-- AlterTable
ALTER TABLE "GamePlayerAction" ADD COLUMN     "outfieldZone" "OutfieldZone";
