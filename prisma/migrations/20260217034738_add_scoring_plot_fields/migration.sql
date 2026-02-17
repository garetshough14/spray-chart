-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('L', 'P', 'G', 'F');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PlayerAction" ADD VALUE 'LINE_OUT';
ALTER TYPE "PlayerAction" ADD VALUE 'POP_OUT';

-- AlterTable
ALTER TABLE "GamePlayerAction" ADD COLUMN     "contactType" "ContactType",
ADD COLUMN     "primaryFielder" INTEGER,
ADD COLUMN     "secondaryFielder" INTEGER;
