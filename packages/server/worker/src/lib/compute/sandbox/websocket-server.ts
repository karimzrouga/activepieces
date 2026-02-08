import { EngineOperation, EngineOperationType, EngineSocketEvent, isNil } from '@activepieces/shared'
import { FastifyBaseLogger } from 'fastify'
import { Socket, Server as SocketIOServer } from 'socket.io'

let io: SocketIOServer | null = null
const connectionPromises: Record<string, () => void> = {}
const sockets: Record<string, Socket> = {}
const listeners: Record<string, (operation: EngineSocketEvent, payload: unknown) => Promise<void>> = {}

// Track listener lifecycle: 'active' | 'gracefully-detached' | undefined (never attached)
const listenerStates: Record<string, 'active' | 'gracefully-detached'> = {}

export const sandboxWebsocketServer = {
    init: (log: FastifyBaseLogger) => {
        io = new SocketIOServer({
            path: '/worker/ws',
            maxHttpBufferSize: 1e8,
            cors: {
                origin: '*',
            },
        })

        io.on('connection', (socket: any) => {
            const sandboxId = socket.handshake.auth['sandboxId'] as string
            log.debug({ sandboxId }, 'Sandbox connected')
            sockets[sandboxId] = socket
            if (!isNil(connectionPromises[sandboxId])) {
                connectionPromises[sandboxId]()
                // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
                delete connectionPromises[sandboxId]
            }

            //  Gestion de la réception d'une commande depuis le sandbox
            socket.on('command', (msg: { event: EngineSocketEvent, payload: unknown }, callback?: () => void) => {
                const { event, payload } = msg
                log.debug({ sandboxId, event, payload }, ' Message reçu depuis le sandbox')

                //  Vérifier si un listener est bien attaché avant de l'appeler
                const listener = listeners[sandboxId]
                const listenerState = listenerStates[sandboxId]

                if (typeof listener === 'function') {
                    //  Exécuter le listener et gérer la promesse
                    listener(event, payload)
                        .then(() => {
                            callback?.() //  Accusé de réception si tout est OK
                        })
                        .catch((error) => {
                            log.error({ sandboxId, event, error }, ' Erreur lors de l’exécution du listener')
                        })
                } else {
                    // No active listener - check if this is expected or unexpected
                    const expectedLateEvents = [EngineSocketEvent.ENGINE_RESPONSE, EngineSocketEvent.UPLOAD_RUN_LOG]
                    const isExpectedLateEvent = expectedLateEvents.includes(event as EngineSocketEvent)
                    
                    if (listenerState === 'gracefully-detached' && isExpectedLateEvent) {
                        // Expected: late-arriving response/logs after timeout/completion
                        log.debug({ sandboxId, event }, `Received late ${event} after graceful detachment (expected after timeout/completion)`)
                    } else if (listenerState === 'gracefully-detached') {
                        // Unexpected: other events after graceful detachment
                        log.warn({ sandboxId, event }, 'Received unexpected event after graceful listener detachment')
                    } else {
                        // Unexpected: message for sandbox that never had a listener attached
                        log.warn({ sandboxId, event }, 'Aucun listener attaché pour ce sandbox')
                    }
                    callback?.()
                } 
            })

            socket.on('disconnect', () => {
                // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
                delete sockets[sandboxId]
                socket.removeAllListeners('command')
                sandboxWebsocketServer.removeListener(sandboxId)
                // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
                delete listenerStates[sandboxId]
            })
        })


        io.listen(12345)
    },
    attachListener(sandboxId: string, listener: (event: EngineSocketEvent, payload: unknown) => Promise<void>): void {
        listeners[sandboxId] = listener
        //listener actuellement attaché et traitant les messages
        listenerStates[sandboxId] = 'active'
    },
    removeListener(sandboxId: string): void {
        // Mark as gracefully detached before removing to handle late-arriving messages
        if (listeners[sandboxId]) {
            //listener supprimé normalement (timeout/fin de traitement)
            listenerStates[sandboxId] = 'gracefully-detached'
        }
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
        delete listeners[sandboxId]
        
        // Clean up state after a brief delay to allow late messages to be handled gracefully
        setTimeout(() => {
            // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
            delete listenerStates[sandboxId]
        }, 5000) // 5 second grace period for late messages
    },
    isConnected(sandboxId: string): boolean {

        const socket = sockets[sandboxId]
        if (!isNil(socket)) {
            return socket.connected
        }
        return false
    },
    send(sandboxId: string, operation: EngineOperation, operationType: EngineOperationType): void {
        const socket = sockets[sandboxId]
        if (isNil(socket) || !socket.connected) {
            throw new Error(`Socket for sandbox ${sandboxId} is not connected`)
        }
        socket.emit(EngineSocketEvent.ENGINE_OPERATION, { operation, operationType })
    },
    async waitForConnection(sandboxId: string): Promise<void> {
        if (this.isConnected(sandboxId)) {
            return
        }
        return new Promise<void>((resolve) => {
            connectionPromises[sandboxId] = resolve
        })
    },
    shutdown: async () => {
        for (const socket of Object.values(sockets)) {
            socket.disconnect()
        }
        await io?.close()
    },
}

