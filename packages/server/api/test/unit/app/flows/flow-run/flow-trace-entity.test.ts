import { FlowTraceEntity } from '../../../../../../../src/app/flows/flow-run/flow-trace/flow-trace-entity'

describe('FlowTraceEntity', () => {
    it('has correct entity name and columns', () => {
        expect(FlowTraceEntity.options.name).toBe('flow_trace')
        const columns = FlowTraceEntity.options.columns as Record<string, any>
        expect(columns).toHaveProperty('flowRunId')
        expect(columns).toHaveProperty('stepTraces')
        const indices = FlowTraceEntity.options.indices as Array<Record<string, any>>
        expect(indices).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: 'idx_flow_trace_run_id' }),
            ])
        )
    })

    it('stepTraces column is jsonb and not nullable', () => {
        const columns = FlowTraceEntity.options.columns as Record<string, any>
        const stepTraces = columns.stepTraces
        expect(stepTraces.type).toBe('jsonb')
        expect(stepTraces.nullable).toBe(false)
    })
})
