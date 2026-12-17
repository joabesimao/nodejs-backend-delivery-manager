-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'canceled';

-- CreateTable
CREATE TABLE "OrderDeliveryItem" (
    "id" SERIAL NOT NULL,
    "orderDeliveryId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderDeliveryItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderDeliveryItem_orderDeliveryId_idx" ON "OrderDeliveryItem"("orderDeliveryId");

-- CreateIndex
CREATE INDEX "OrderDeliveryItem_productId_idx" ON "OrderDeliveryItem"("productId");

-- AddForeignKey
ALTER TABLE "OrderDeliveryItem" ADD CONSTRAINT "OrderDeliveryItem_orderDeliveryId_fkey" FOREIGN KEY ("orderDeliveryId") REFERENCES "OrderDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderDeliveryItem" ADD CONSTRAINT "OrderDeliveryItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddCheckConstraint
ALTER TABLE "OrderDeliveryItem" ADD CONSTRAINT "OrderDeliveryItem_quantity_positive" CHECK ("quantity" > 0);
