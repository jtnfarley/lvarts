-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "pageid" INTEGER;

-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "pageid" INTEGER;

-- CreateTable
CREATE TABLE "pagefollows" (
    "id" SERIAL NOT NULL,
    "pageid" INTEGER NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagefollows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pagefollows_userdetailsid_IX" ON "pagefollows"("userdetailsid");

-- CreateIndex
CREATE UNIQUE INDEX "pagefollows_page_user_unique" ON "pagefollows"("pageid", "userdetailsid");

-- CreateIndex
CREATE INDEX "posts_pageid_IX" ON "posts"("pageid");

-- CreateIndex
CREATE UNIQUE INDEX "reports_reporter_page_unique" ON "reports"("reporteruserdetailsid", "pageid");

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagefollows" ADD CONSTRAINT "pagefollows_pageFK" FOREIGN KEY ("pageid") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pagefollows" ADD CONSTRAINT "pagefollows_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
