import { flowRunService } from '../../../../../../../src/app/flows/flow-run/flow-run-service'
import * as flowRunServiceModule from '../../../../../../../src/app/flows/flow-run/flow-run-service'
import { createMockFlowRun } from '../../../../../../helpers/mocks'

const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() } as any

describe('flowRunService.getTraces', () => {
    afterEach(() => {
        jest.resetAllMocks()
    })

    it('returns stepTraces when trace exists', async () => {
        const mockRun = createMockFlowRun({ id: 'fr_123' })
        const trace = { flowRunId: mockRun.id, stepTraces: [{ name: 'step1' }] }
        const repoMock = { findOneBy: jest.fn().mockResolvedValue(trace) }

        jest.spyOn(flowRunServiceModule as any, 'flowTraceRepo').mockReturnValue(repoMock)

        const result = await flowRunService(logger).getTraces(mockRun.id)
        expect(result).toEqual(trace.stepTraces)
        expect(repoMock.findOneBy).toHaveBeenCalledWith({ flowRunId: mockRun.id })
    })

    it('returns empty array when no trace exists', async () => {
        const mockRun = createMockFlowRun({ id: 'fr_missing' })
        const repoMock = { findOneBy: jest.fn().mockResolvedValue(undefined) }

        jest.spyOn(flowRunServiceModule as any, 'flowTraceRepo').mockReturnValue(repoMock)

        const result = await flowRunService(logger).getTraces(mockRun.id)
        expect(result).toEqual([])
        expect(repoMock.findOneBy).toHaveBeenCalledWith({ flowRunId: mockRun.id })
    })
})
