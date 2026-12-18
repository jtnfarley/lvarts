-- CreateTable
CREATE TABLE "subscriptions" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "plan" VARCHAR NOT NULL,
    "status" VARCHAR NOT NULL,
    "interval" VARCHAR,
    "stripecustomerid" VARCHAR,
    "stripesubscriptionid" VARCHAR,
    "currentperiodend" TIMESTAMPTZ(6),
    "graceuntil" TIMESTAMPTZ(6),
    "compuntil" TIMESTAMPTZ(6),
    "compreason" VARCHAR,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planlimitoverrides" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "grandfatheredat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "audiotracks" INTEGER,
    "artposts" INTEGER,

    CONSTRAINT "planlimitoverrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_user_unique" ON "subscriptions"("userdetailsid");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripecustomer_unique" ON "subscriptions"("stripecustomerid");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripesubscription_unique" ON "subscriptions"("stripesubscriptionid");

-- CreateIndex
CREATE UNIQUE INDEX "planlimitoverrides_user_unique" ON "planlimitoverrides"("userdetailsid");

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "planlimitoverrides" ADD CONSTRAINT "planlimitoverrides_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

