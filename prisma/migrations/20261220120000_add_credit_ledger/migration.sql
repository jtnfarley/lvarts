-- CreateTable
CREATE TABLE "creditledger" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" VARCHAR NOT NULL,
    "ref" VARCHAR,
    "periodkey" VARCHAR,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "creditledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "creditledger_user_period_IX" ON "creditledger"("userdetailsid", "periodkey");

-- AddForeignKey
ALTER TABLE "creditledger" ADD CONSTRAINT "creditledger_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- One monthly grant and one expiry per member and month, and one top-up per Stripe payment
-- (Prisma can't express partial unique indexes).
CREATE UNIQUE INDEX "creditledger_one_grant_unique" ON "creditledger"("userdetailsid", "periodkey") WHERE "reason" = 'monthly_grant';
CREATE UNIQUE INDEX "creditledger_one_expire_unique" ON "creditledger"("userdetailsid", "periodkey") WHERE "reason" = 'expire';
CREATE UNIQUE INDEX "creditledger_one_topup_unique" ON "creditledger"("ref") WHERE "reason" = 'topup';
