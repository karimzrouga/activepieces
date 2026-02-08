import { FlowRunStatus } from '@activepieces/shared'

describe('runsMetadataQueue worker - create flow trace', () => {
    it('calls flowTraceRepo.upsert when new run metadata contains stepTraces', async () => {
        jest.isolateModules(async () => {
            const runId = 'run_1'
            const traces = [{ name: 'step-x' }]

            // mocks
            const savedFlowRun = { id: runId, projectId: 'proj_1', flowId: 'flow_1', status: FlowRunStatus.SUCCEEDED }

            const flowRunRepoMock = {
                findOneBy: jest.fn().mockResolvedValue(undefined),
                save: jest.fn().mockResolvedValue(savedFlowRun),
                findOneByOrFail: jest.fn(),
                update: jest.fn(),
            }

            const flowTraceRepoMock = {
                upsert: jest.fn().mockResolvedValue(undefined),
            }

            const flowServiceMock = {
                flowService: () => ({ exists: async () => true }),
            }

            // capture worker handler
            let capturedHandler: any = null

            const WorkerMock = jest.fn().mockImplementation((_queueName: any, handler: any) => {
                capturedHandler = handler
                return {
                    waitUntilReady: async () => {},
                    close: async () => {},
                }
            })

            // mock runs queue factory to return an object with init/get
            const queueMock = {
                init: async () => {},
                get: () => ({ removeDeduplicationKey: jest.fn(), removeDeduplicationKey: jest.fn() }),
                add: jest.fn(),
            }

            // mock distributedLock and distributedStore
            const distributedStoreMock = {
                hgetJson: jest.fn().mockResolvedValue({
                    id: runId,
                    projectId: 'proj_1',
                    flowId: 'flow_1',
                    startTime: new Date().toISOString(),
                    status: FlowRunStatus.SUCCEEDED,
                    stepTraces: traces,
                }),
                deleteKeyIfFieldValueMatches: jest.fn(),
            }

            const distributedLockMock = {
                runExclusive: async ({ fn }: any) => await fn(),
            }

            // set up module mocks before importing the module under test
            jest.doMock('bullmq', () => ({ Worker: WorkerMock, Queue: jest.fn() }))
            jest.doMock('../../../../src/app/flows/flow-run/flow-run-service', () => ({
                flowRunRepo: () => flowRunRepoMock,
                flowTraceRepo: () => flowTraceRepoMock,
            }))
            jest.doMock('../../../../src/app/flows/flow/flow.service', () => flowServiceMock)
            jest.doMock('../../database/redis-connections', () => ({
                distributedStore: distributedStoreMock,
                distributedLock: () => distributedLockMock,
                redisConnections: { create: async () => ({}) },
            }))
            jest.doMock('@activepieces/server-shared', () => ({
                runsMetadataQueueFactory: () => queueMock,
                apId: () => 'gen-id',
            }))

            // import the module after mocks
            const { runsMetadataQueue } = await import('../../../../../src/app/flows/flow-run/flow-runs-queue')

            const log: any = { info: jest.fn(), error: jest.fn() }

            // init will create the Worker and capture handler
            await runsMetadataQueue(log).init()
            expect(typeof capturedHandler).toBe('function')

            // invoke the captured handler simulating a job
            const job: any = { id: 'job1', data: { runId } }
            await capturedHandler(job)

            // assert upsert called with saved run id and traces
            expect(flowTraceRepoMock.upsert).toHaveBeenCalled()
            const upsertArg = flowTraceRepoMock.upsert.mock.calls[0][0]
            expect(upsertArg.flowRunId).toBe(savedFlowRun.id)
            expect(upsertArg.stepTraces).toEqual(traces)
        })
    })
})
