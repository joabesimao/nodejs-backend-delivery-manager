-- AlterTable
ALTER TABLE "Deliveryman" ADD COLUMN     "accountId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Deliveryman_accountId_key" ON "Deliveryman"("accountId");

-- AddForeignKey
ALTER TABLE "Deliveryman" ADD CONSTRAINT "Deliveryman_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

