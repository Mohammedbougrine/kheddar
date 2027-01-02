-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('PENDING', 'VERIFIED', 'NEEDS_CORRECTION');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserAction" ADD VALUE 'COMPANY_SUBMITTED';
ALTER TYPE "UserAction" ADD VALUE 'COMPANY_VERIFIED';
ALTER TYPE "UserAction" ADD VALUE 'COMPANY_CORRECTION';

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "ice" TEXT NOT NULL,
    "headOffice" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "tradeRegister" TEXT,
    "taxId" TEXT,
    "contactName" TEXT NOT NULL,
    "email" TEXT,
    "status" "CompanyStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_userId_key" ON "Company"("userId");

-- CreateIndex
CREATE INDEX "Company_status_updatedAt_idx" ON "Company"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "Company_ice_idx" ON "Company"("ice");

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

