-- CreateTable
CREATE TABLE "dashboardwidgets" (
    "id" SERIAL NOT NULL,
    "userdetailsid" INTEGER NOT NULL,
    "widgetkey" VARCHAR NOT NULL,
    "area" VARCHAR NOT NULL,
    "position" INTEGER NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "createdat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dashboardwidgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dashboardwidgets_user_widget_unique" ON "dashboardwidgets"("userdetailsid", "widgetkey");

-- AddForeignKey
ALTER TABLE "dashboardwidgets" ADD CONSTRAINT "dashboardwidgets_userdetailsFK" FOREIGN KEY ("userdetailsid") REFERENCES "userdetails"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

