-- AlterTable
ALTER TABLE "events" ADD COLUMN     "agepolicy" VARCHAR,
ADD COLUMN     "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pricemax" INTEGER,
ADD COLUMN     "pricemin" INTEGER,
ADD COLUMN     "pricetype" VARCHAR,
ADD COLUMN     "soldout" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ticketurl" VARCHAR;
