import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateFlowTraceTable1769613456919 implements MigrationInterface {
    name = 'CreateFlowTraceTable1769613456919'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create the flow_trace table
        await queryRunner.query(`
            CREATE TABLE "flow_trace" (
                "id" character varying(21) NOT NULL,
                "created" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "flowRunId" character varying(21) NOT NULL,
                "stepTraces" jsonb NOT NULL,
                CONSTRAINT "PK_flow_trace_id" PRIMARY KEY ("id"),
                CONSTRAINT "REL_flow_trace_run_id" UNIQUE ("flowRunId")
            )
        `)

        // Add index on flowRunId
        await queryRunner.query(`
            CREATE UNIQUE INDEX "idx_flow_trace_run_id" ON "flow_trace" ("flowRunId")
        `)

        // Add foreign key constraint
        await queryRunner.query(`
            ALTER TABLE "flow_trace"
            ADD CONSTRAINT "fk_flow_trace_run_id"
            FOREIGN KEY ("flowRunId") REFERENCES "flow_run"("id")
            ON DELETE CASCADE ON UPDATE NO ACTION
        `)

        // Cleanup: remove the column from flow_run if it was added by the previous (failed) attempt
        await queryRunner.query(`
            ALTER TABLE "flow_run" DROP COLUMN IF EXISTS "stepTraces"
        `)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "flow_trace" DROP CONSTRAINT "fk_flow_trace_run_id"
        `)
        await queryRunner.query(`
            DROP INDEX "idx_flow_trace_run_id"
        `)
        await queryRunner.query(`
            DROP TABLE "flow_trace"
        `)
    }

}
