-- CreateTable
CREATE TABLE "calendarfeeds" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "tokenhash" VARCHAR NOT NULL,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calendarfeeds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventchanges" (
    "id" SERIAL NOT NULL,
    "eventid" INTEGER NOT NULL,
    "field" VARCHAR NOT NULL,
    "oldvalue" VARCHAR,
    "newvalue" VARCHAR,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventchanges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "calendarfeeds_user_unique" ON "calendarfeeds"("userdetailsid");

-- CreateIndex
CREATE UNIQUE INDEX "calendarfeeds_tokenhash_unique" ON "calendarfeeds"("tokenhash");

-- CreateIndex
CREATE INDEX "eventchanges_event_createdat_IX" ON "eventchanges"("eventid", "createdat");

-- AddForeignKey
ALTER TABLE "calendarfeeds" ADD CONSTRAINT "calendarfeeds_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "eventchanges" ADD CONSTRAINT "eventchanges_eventFK" FOREIGN KEY ("eventid") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

