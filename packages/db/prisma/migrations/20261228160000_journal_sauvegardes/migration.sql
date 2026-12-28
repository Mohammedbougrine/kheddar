-- CreateEnum
CREATE TYPE "BackupAction" AS ENUM ('STARTED', 'DOWNLOADED');

-- CreateTable
CREATE TABLE "BackupEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "BackupAction" NOT NULL,
    "file" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackupEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BackupEvent_createdAt_idx" ON "BackupEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "BackupEvent" ADD CONSTRAINT "BackupEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
