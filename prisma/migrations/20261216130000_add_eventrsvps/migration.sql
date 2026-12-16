-- AlterTable
ALTER TABLE "userdetails" ADD COLUMN     "rsvpvisibility" VARCHAR NOT NULL DEFAULT 'followers';

-- CreateTable
CREATE TABLE "eventrsvps" (
    "id" SERIAL NOT NULL,
    "eventid" INTEGER NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "status" VARCHAR NOT NULL,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventrsvps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventrsvps_userdetailsid_IX" ON "eventrsvps"("userdetailsid");

-- CreateIndex
CREATE UNIQUE INDEX "eventrsvps_event_user_unique" ON "eventrsvps"("eventid", "userdetailsid");

-- AddForeignKey
ALTER TABLE "eventrsvps" ADD CONSTRAINT "eventrsvps_eventFK" FOREIGN KEY ("eventid") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "eventrsvps" ADD CONSTRAINT "eventrsvps_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
