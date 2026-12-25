-- CreateEnum
CREATE TYPE "RecordKind" AS ENUM ('VESSEL', 'PORT', 'CONTAINER', 'VOYAGE');

-- CreateEnum
CREATE TYPE "ChangeAction" AS ENUM ('ADDED', 'CHANGED', 'DELETED');

-- CreateTable
CREATE TABLE "Change" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "RecordKind" NOT NULL,
    "recordId" TEXT NOT NULL,
    "recordName" TEXT NOT NULL,
    "action" "ChangeAction" NOT NULL,
    "details" JSONB NOT NULL,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,

    CONSTRAINT "Change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Change_kind_recordId_at_idx" ON "Change"("kind", "recordId", "at");

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

