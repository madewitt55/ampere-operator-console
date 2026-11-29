-- CreateEnum
CREATE TYPE "InputType" AS ENUM ('text');

-- CreateTable
CREATE TABLE "procedures" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_sections" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "procedure" UUID NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedure_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_tasks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "section" UUID NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedure_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_inputs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "section" UUID NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "type" "InputType" NOT NULL DEFAULT 'text',
    "unit" VARCHAR(20),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedure_inputs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "procedures_created_by_idx" ON "procedures"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "procedures_name_version_key" ON "procedures"("name", "version");

-- CreateIndex
CREATE INDEX "procedure_sections_procedure_position_idx" ON "procedure_sections"("procedure", "position");

-- CreateIndex
CREATE INDEX "procedure_tasks_section_position_idx" ON "procedure_tasks"("section", "position");

-- CreateIndex
CREATE INDEX "procedure_inputs_section_position_idx" ON "procedure_inputs"("section", "position");

-- AddForeignKey
ALTER TABLE "procedures" ADD CONSTRAINT "procedures_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_sections" ADD CONSTRAINT "procedure_sections_procedure_fkey" FOREIGN KEY ("procedure") REFERENCES "procedures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_tasks" ADD CONSTRAINT "procedure_tasks_section_fkey" FOREIGN KEY ("section") REFERENCES "procedure_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_inputs" ADD CONSTRAINT "procedure_inputs_section_fkey" FOREIGN KEY ("section") REFERENCES "procedure_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
