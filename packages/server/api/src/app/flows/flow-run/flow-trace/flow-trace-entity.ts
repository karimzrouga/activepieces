import { EntitySchema } from 'typeorm'
import { StepExecutionTrace, FlowRun, ApId } from '@activepieces/shared'
import { BaseColumnSchemaPart } from '../../../database/database-common'

export type FlowTrace = {
    id: ApId
    flowRunId: ApId
    stepTraces: StepExecutionTrace[]
    flowRun: FlowRun
}

export const FlowTraceEntity = new EntitySchema<FlowTrace>({
    name: 'flow_trace',
    columns: {
        ...BaseColumnSchemaPart,
        flowRunId: {
            type: String,
            length: 21,
            nullable: false,
        },
        stepTraces: {
            type: 'jsonb',
            nullable: false,
        },
    },
    indices: [
        {
            name: 'idx_flow_trace_run_id',
            columns: ['flowRunId'],
            unique: true,
        },
    ],
    relations: {
        flowRun: {
            type: 'one-to-one',
            target: 'flow_run',
            cascade: true,
            onDelete: 'CASCADE',
            joinColumn: {
                name: 'flowRunId',
                referencedColumnName: 'id',
                foreignKeyConstraintName: 'fk_flow_trace_run_id',
            },
        },
    },
})
