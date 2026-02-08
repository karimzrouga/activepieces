import { Static, Type } from '@sinclair/typebox'
import { FlowActionType } from '../../flows/actions/action'
import { FlowTriggerType } from '../../flows/triggers/trigger'
import { FlowRunStatus } from './flow-execution'
import { StepOutput, StepOutputStatus } from './step-output'

/**
 * Represents the path to a step in the workflow execution tree.
 * Used for nested steps (e.g., inside loops).
 * Example: [['loop1', 0], ['loop2', 3]] means step is in loop1's first iteration, loop2's fourth iteration
 */
export type ExecutionPath = readonly [string, number][]

/**
 * Error type classification for execution traces.
 */
export enum TraceErrorType {
    USER_ERROR = 'USER_ERROR',           // User code/configuration error
    SYSTEM_ERROR = 'SYSTEM_ERROR',       // Engine/platform error
    TIMEOUT = 'TIMEOUT',                 // Execution timeout
    QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',   // Resource quota exceeded
}

/**
 * Sanitized error information for traces.
 * Excludes sensitive data from stack traces and error messages.
 */
export const StepExecutionError = Type.Object({
    /** Type of error that occurred */
    errorType: Type.Enum(TraceErrorType),
    
    /** Category of error (e.g., 'API_ERROR', 'VALIDATION_ERROR') */
    errorCategory: Type.Optional(Type.String()),
    
    /** Error message with sensitive data redacted */
    sanitizedMessage: Type.String(),
    
    /** Whether this error is retryable */
    isRetryable: Type.Boolean(),
})
export type StepExecutionError = Static<typeof StepExecutionError>

/**
 * Execution trace for a single workflow step.
 * Contains only metadata - no sensitive input/output data.
 */
export const StepExecutionTrace = Type.Object({
    // Step Identity
    /** Name of the step in the workflow */
    stepName: Type.String(),
    
    /** Type of the step (CODE, PIECE, LOOP, ROUTER, etc.) */
    stepType: Type.Union([Type.Enum(FlowActionType), Type.Enum(FlowTriggerType)]),
    
    // Execution Status
    /** Execution status of the step */
    status: Type.Enum(StepOutputStatus),
    
    // Timing Information
    /** ISO 8601 timestamp when step execution started */
    startTime: Type.String(),
    
    /** ISO 8601 timestamp when step execution ended (if completed) */
    endTime: Type.Optional(Type.String()),
    
    /** Duration of step execution in milliseconds */
    duration: Type.Optional(Type.Number()),
    
    // Error Information (sanitized)
    /** Sanitized error information (if step failed) */
    error: Type.Optional(StepExecutionError),
    
    // Execution Context
    /** Path in workflow execution tree (for nested steps in loops) */
    executionPath: Type.Array(Type.Array(Type.Union([Type.String(), Type.Number()]))),
    
    /** Retry attempt number (if step was retried) */
    retryAttempt: Type.Optional(Type.Number()),
    
    // Metadata
    /** User-defined tags for this step execution */
    tags: Type.Optional(Type.Array(Type.String())),
})
export type StepExecutionTrace = Static<typeof StepExecutionTrace>

/**
 * Summary statistics for a workflow execution.
 */
export const ExecutionStats = Type.Object({
    /** Total number of steps executed */
    totalSteps: Type.Number(),
    
    /** Number of steps that succeeded */
    succeededSteps: Type.Number(),
    
    /** Number of steps that failed */
    failedSteps: Type.Number(),
    
    /** Number of steps that were retried */
    retriedSteps: Type.Number(),
    
    /** Average duration per step in milliseconds */
    averageStepDuration: Type.Optional(Type.Number()),
    
    /** Total execution time in milliseconds */
    totalDuration: Type.Optional(Type.Number()),
})
export type ExecutionStats = Static<typeof ExecutionStats>

/**
 * Complete execution trace for a workflow run.
 * Provides observability into workflow execution without exposing sensitive data.
 */
export const WorkflowExecutionTrace = Type.Object({
    // Run Identity
    /** Unique identifier for this flow run */
    flowRunId: Type.String(),
    
    /** Identifier of the flow being executed */
    flowId: Type.String(),
    
    /** Identifier of the specific flow version being executed */
    flowVersionId: Type.String(),
    
    /** Project identifier */
    projectId: Type.String(),
    
    // Execution Metadata
    /** Overall status of the workflow execution */
    status: Type.Enum(FlowRunStatus),
    
    /** ISO 8601 timestamp when workflow execution started */
    startTime: Type.String(),
    
    /** ISO 8601 timestamp when workflow execution ended (if completed) */
    endTime: Type.Optional(Type.String()),
    
    /** Total duration of workflow execution in milliseconds */
    duration: Type.Optional(Type.Number()),
    
    // Step Traces (flat structure for easy querying)
    /** Array of all step execution traces */
    steps: Type.Array(StepExecutionTrace),
    
    // Summary Statistics
    /** Aggregated statistics for this execution */
    stats: ExecutionStats,
    
    // Tags
    /** User-defined tags for this workflow run */
    tags: Type.Array(Type.String()),
    
    // Failed Step Information
    /** Name of the step that caused the workflow to fail (if applicable) */
    failedStepName: Type.Optional(Type.String()),
})
export type WorkflowExecutionTrace = Static<typeof WorkflowExecutionTrace>

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Patterns to detect and redact sensitive information in error messages.
 */
const SENSITIVE_PATTERNS = [
    /api[_-]?key[=:]\s*['"]?[\w-]+/gi,           // API keys
    /password[=:]\s*['"]?[\w-]+/gi,              // Passwords
    /token[=:]\s*['"]?[\w-]+/gi,                 // Tokens
    /authorization:\s*['"]?bearer\s+[\w.-]+/gi,  // Auth headers
    /\d{3}-\d{2}-\d{4}/g,                        // SSN
    /\b\d{16}\b/g,                               // Credit card numbers
]

/**
 * Sanitize error message by removing sensitive patterns.
 * @param error - Error object or message
 * @returns Sanitized error message
 */
export function sanitizeErrorMessage(error: unknown): string {
    let message = String(error)
    
    // Remove sensitive patterns
    SENSITIVE_PATTERNS.forEach(pattern => {
        message = message.replace(pattern, '[REDACTED]')
    })
    
    // Truncate long messages
    if (message.length > 500) {
        message = message.substring(0, 500) + '... [truncated]'
    }
    
    return message
}

/**
 * Create a step execution trace from StepOutput.
 * Excludes sensitive input/output data.
 * 
 * @param params - Parameters for creating the trace
 * @returns Step execution trace
 */
export function createStepTrace(params: {
    stepName: string
    stepOutput: StepOutput
    executionPath: ExecutionPath
    startTime: string
    retryAttempt?: number
    tags?: string[]
}): StepExecutionTrace {
    const { stepName, stepOutput, executionPath, startTime, retryAttempt, tags } = params
    
    // Calculate end time and duration
    const endTime = stepOutput.status !== StepOutputStatus.RUNNING 
        ? new Date().toISOString() 
        : undefined
    
    const duration = stepOutput.duration
    
    // Create error info if step failed
    let error: StepExecutionError | undefined
    if (stepOutput.status === StepOutputStatus.FAILED && stepOutput.errorMessage) {
        error = {
            errorType: TraceErrorType.USER_ERROR,
            sanitizedMessage: sanitizeErrorMessage(stepOutput.errorMessage),
            isRetryable: true, // Default to true, can be refined based on error type
        }
    }
    
    return {
        stepName,
        stepType: stepOutput.type,
        status: stepOutput.status,
        startTime,
        endTime,
        duration,
        error,
        executionPath: [...executionPath],
        retryAttempt,
        tags: tags ? [...tags] : undefined,
    }
}

/**
 * Calculate execution statistics from step traces.
 * 
 * @param traces - Array of step execution traces
 * @returns Execution statistics
 */
export function calculateExecutionStats(traces: readonly StepExecutionTrace[]): ExecutionStats {
    const totalSteps = traces.length
    const succeededSteps = traces.filter(t => t.status === StepOutputStatus.SUCCEEDED).length
    const failedSteps = traces.filter(t => t.status === StepOutputStatus.FAILED).length
    const retriedSteps = traces.filter(t => t.retryAttempt && t.retryAttempt > 1).length
    
    const durations = traces.map(t => t.duration).filter(d => d !== undefined) as number[]
    const averageStepDuration = durations.length > 0
        ? durations.reduce((sum, d) => sum + d, 0) / durations.length
        : undefined
    
    const totalDuration = durations.length > 0
        ? durations.reduce((sum, d) => sum + d, 0)
        : undefined
    
    return {
        totalSteps,
        succeededSteps,
        failedSteps,
        retriedSteps,
        averageStepDuration,
        totalDuration,
    }
}

/**
 * Create a complete workflow execution trace.
 * 
 * @param params - Parameters for creating the workflow trace
 * @returns Workflow execution trace
 */
export function createWorkflowTrace(params: {
    flowRunId: string
    flowId: string
    flowVersionId: string
    projectId: string
    status: FlowRunStatus
    startTime: string
    endTime?: string
    duration?: number
    stepTraces: readonly StepExecutionTrace[]
    tags: string[]
    failedStepName?: string
}): WorkflowExecutionTrace {
    const stats = calculateExecutionStats(params.stepTraces)
    
    return {
        flowRunId: params.flowRunId,
        flowId: params.flowId,
        flowVersionId: params.flowVersionId,
        projectId: params.projectId,
        status: params.status,
        startTime: params.startTime,
        endTime: params.endTime,
        duration: params.duration,
        steps: [...params.stepTraces],
        stats,
        tags: [...params.tags],
        failedStepName: params.failedStepName,
    }
}

