-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COLLECTED', 'RECONCILED', 'VOIDED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'HUB';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'IN_SHUTTLE';
ALTER TYPE "OrderStatus" ADD VALUE 'AT_HUB';

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "emoji" TEXT,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "compareAtCents" BIGINT,
ADD COLUMN     "descriptionAr" TEXT,
ADD COLUMN     "descriptionFr" TEXT,
ADD COLUMN     "emoji" TEXT,
ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "unit" TEXT NOT NULL DEFAULT 'pièce';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "collectedAt" TIMESTAMP(3),
ADD COLUMN     "collectedCents" BIGINT,
ADD COLUMN     "courierId" TEXT,
ADD COLUMN     "customerName" TEXT NOT NULL,
ADD COLUMN     "customerPhone" TEXT NOT NULL,
ADD COLUMN     "deliverySlot" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "reconciledAt" TIMESTAMP(3),
ADD COLUMN     "zone" "Zone" NOT NULL;

-- AlterTable
ALTER TABLE "OrderEvent" ADD COLUMN     "note" TEXT;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_courierId_fkey" FOREIGN KEY ("courierId") REFERENCES "Courier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

