-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "compremindedat" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "userdetails" ADD COLUMN     "foundingmember" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "planauditlog" (
    "id" SERIAL NOT NULL,
    "adminuserdetailsid" INTEGER,
    "targetuserdetailsid" INTEGER NOT NULL,
    "action" VARCHAR NOT NULL,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "planauditlog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hardshiprequests" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "plan" VARCHAR NOT NULL,
    "message" VARCHAR,
    "status" VARCHAR NOT NULL DEFAULT 'open',
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedat" TIMESTAMPTZ(6),

    CONSTRAINT "hardshiprequests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "planauditlog_target_IX" ON "planauditlog"("targetuserdetailsid");

-- CreateIndex
CREATE INDEX "hardshiprequests_status_IX" ON "hardshiprequests"("status");

-- AddForeignKey
ALTER TABLE "planauditlog" ADD CONSTRAINT "planauditlog_adminFK" FOREIGN KEY ("adminuserdetailsid") REFERENCES "userdetails"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "planauditlog" ADD CONSTRAINT "planauditlog_targetFK" FOREIGN KEY ("targetuserdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "hardshiprequests" ADD CONSTRAINT "hardshiprequests_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- One open hardship request per member (Prisma can't express a partial unique index).
CREATE UNIQUE INDEX "hardshiprequests_one_open_unique" ON "hardshiprequests"("userdetailsid") WHERE "status" = 'open';
