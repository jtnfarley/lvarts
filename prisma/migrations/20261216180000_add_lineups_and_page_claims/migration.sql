-- CreateTable
CREATE TABLE "eventlineup" (
    "id" SERIAL NOT NULL,
    "eventid" INTEGER NOT NULL,
    "pageid" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "eventlineup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pageclaims" (
    "id" SERIAL NOT NULL,
    "pageid" INTEGER NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "message" VARCHAR,
    "status" VARCHAR NOT NULL DEFAULT 'open',
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedat" TIMESTAMPTZ(6),

    CONSTRAINT "pageclaims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventlineup_pageid_IX" ON "eventlineup"("pageid");

-- CreateIndex
CREATE UNIQUE INDEX "eventlineup_event_page_unique" ON "eventlineup"("eventid", "pageid");

-- CreateIndex
CREATE INDEX "pageclaims_status_createdat_IX" ON "pageclaims"("status", "createdat");

-- CreateIndex
CREATE UNIQUE INDEX "pageclaims_page_user_unique" ON "pageclaims"("pageid", "userdetailsid");

-- AddForeignKey
ALTER TABLE "eventlineup" ADD CONSTRAINT "eventlineup_eventFK" FOREIGN KEY ("eventid") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "eventlineup" ADD CONSTRAINT "eventlineup_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pageclaims" ADD CONSTRAINT "pageclaims_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pageclaims" ADD CONSTRAINT "pageclaims_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
