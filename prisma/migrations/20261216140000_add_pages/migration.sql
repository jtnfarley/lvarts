-- CreateTable
CREATE TABLE "pages" (
    "id" SERIAL NOT NULL,
    "handle" VARCHAR NOT NULL,
    "name" VARCHAR NOT NULL,
    "type" VARCHAR NOT NULL,
    "bio" VARCHAR,
    "avatar" VARCHAR,
    "banner" VARCHAR,
    "homearea" VARCHAR,
    "links" JSONB NOT NULL DEFAULT '{}',
    "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "mediums" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "capacity" INTEGER,
    "accessibility" VARCHAR,
    "parking" VARCHAR,
    "venueid" INTEGER,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "claimed" BOOLEAN NOT NULL DEFAULT true,
    "createdbyuserdetailsid" INTEGER,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagemanagers" (
    "id" SERIAL NOT NULL,
    "pageid" INTEGER NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "role" VARCHAR NOT NULL,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagemanagers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pages_handle_unique" ON "pages"("handle");

-- CreateIndex
CREATE UNIQUE INDEX "pages_venueid_unique" ON "pages"("venueid");

-- CreateIndex
CREATE INDEX "pagemanagers_userdetailsid_IX" ON "pagemanagers"("userdetailsid");

-- CreateIndex
CREATE UNIQUE INDEX "pagemanagers_page_user_unique" ON "pagemanagers"("pageid", "userdetailsid");

-- AddForeignKey
ALTER TABLE "pages" ADD CONSTRAINT "pages_venueFK" FOREIGN KEY ("venueid") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pages" ADD CONSTRAINT "pages_createdbyFK" FOREIGN KEY ("createdbyuserdetailsid") REFERENCES "userdetails"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagemanagers" ADD CONSTRAINT "pagemanagers_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagemanagers" ADD CONSTRAINT "pagemanagers_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
