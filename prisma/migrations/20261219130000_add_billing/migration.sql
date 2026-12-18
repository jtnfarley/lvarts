-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "graceremindedat" TIMESTAMPTZ(6),
ADD COLUMN     "stripeeventat" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "stripeevents" (
    "id" VARCHAR NOT NULL,
    "type" VARCHAR NOT NULL,
    "receivedat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripeevents_pkey" PRIMARY KEY ("id")
);

