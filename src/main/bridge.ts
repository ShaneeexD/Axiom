import { EventEmitter } from 'node:events';
import { WebSocketServer, type WebSocket } from 'ws';

export type BridgeConnectionState = 'connected' | 'disconnected' | 'connecting';

export interface BridgeLogEntry {
  id: string;
  type: 'info' | 'print' | 'success' | 'error' | 'system';
  message: string;
  timestamp: string;
}

interface ExecuteResult {
  ok: boolean;
  error?: string;
}

interface BridgeHelloMessage {
  op: 'hello';
  role: 'fivem_bridge';
  resource?: string;
  version?: string;
}

interface BridgeLogMessage {
  op: 'log';
  level?: BridgeLogEntry['type'];
  message?: string;
}

interface BridgeExecuteResultMessage {
  op: 'execute:result';
  id?: string;
  ok?: boolean;
  error?: string;
}

interface BridgePongMessage {
  op: 'pong';
}

type IncomingBridgeMessage = BridgeHelloMessage | BridgeLogMessage | BridgeExecuteResultMessage | BridgePongMessage;

const BRIDGE_HOST = '127.0.0.1';
const BRIDGE_PORT = 7777;
const EXECUTION_TIMEOUT_MS = 8000;

const createTimestamp = (): string =>
  new Date().toLocaleTimeString('en-GB', {
    hour12: false,
  });

const createLogEntry = (type: BridgeLogEntry['type'], message: string): BridgeLogEntry => ({
  id: `bridge-log-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  type,
  message,
  timestamp: createTimestamp(),
});

export class BridgeService extends EventEmitter {
  private server: WebSocketServer | null = null;
  private client: WebSocket | null = null;
  private state: BridgeConnectionState = 'disconnected';
  private pendingExecutions = new Map<string, { resolve: (result: ExecuteResult) => void; timer: NodeJS.Timeout }>();

  public getState(): BridgeConnectionState {
    return this.state;
  }

  public connect(): void {
    if (this.server) {
      return;
    }

    this.setState('connecting');
    this.emit('log', createLogEntry('system', `Hosting bridge server on ws://${BRIDGE_HOST}:${BRIDGE_PORT}.`));

    this.server = new WebSocketServer({ host: BRIDGE_HOST, port: BRIDGE_PORT });

    this.server.on('listening', () => {
      if (this.state !== 'connected') {
        this.setState('disconnected');
      }
      this.emit('log', createLogEntry('system', 'Bridge server listening. Waiting for FiveM resource...'));
    });

    this.server.on('connection', (socket: WebSocket) => {
      if (this.client && this.client !== socket) {
        this.client.close();
      }

      this.client = socket;
      this.emit('log', createLogEntry('system', 'FiveM bridge socket connected. Awaiting handshake...'));

      socket.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
        const rawMessage = typeof data === 'string' ? data : data.toString();
        this.handleIncomingMessage(rawMessage);
      });

      socket.on('close', () => {
        if (this.client === socket) {
          this.client = null;
          this.failPendingExecutions('Bridge client disconnected before completing the request.');
          this.setState('disconnected');
          this.emit('log', createLogEntry('error', 'FiveM bridge disconnected. Waiting for reconnect...'));
        }
      });

      socket.on('error', () => {
        if (this.client === socket) {
          this.client = null;
          this.failPendingExecutions('Bridge client encountered a transport error.');
          this.setState('disconnected');
          this.emit('log', createLogEntry('error', 'FiveM bridge transport error. Waiting for reconnect...'));
        }
      });
    });

    this.server.on('error', () => {
      this.setState('disconnected');
      this.emit('log', createLogEntry('error', 'Failed to host the localhost bridge server.'));
    });
  }

  public async execute(script: string): Promise<ExecuteResult> {
    if (!script.trim()) {
      return { ok: false, error: 'Cannot execute an empty script.' };
    }

    if (!this.client || this.state !== 'connected') {
      return { ok: false, error: 'Not connected to the FiveM bridge.' };
    }

    const executionId = `exec-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

    return new Promise<ExecuteResult>((resolve) => {
      const timer = setTimeout(() => {
        this.pendingExecutions.delete(executionId);
        resolve({ ok: false, error: 'Execution timed out waiting for the FiveM bridge response.' });
      }, EXECUTION_TIMEOUT_MS);

      this.pendingExecutions.set(executionId, { resolve, timer });

      try {
        this.client?.send(
          JSON.stringify({
            op: 'execute',
            id: executionId,
            script,
          }),
        );
        this.emit('log', createLogEntry('info', 'Script dispatched to FiveM bridge.'));
      } catch {
        clearTimeout(timer);
        this.pendingExecutions.delete(executionId);
        resolve({ ok: false, error: 'Failed to send script to the bridge.' });
      }
    });
  }

  public retry(): void {
    if (!this.server) {
      this.connect();
      return;
    }

    this.emit('log', createLogEntry('system', 'Bridge server is active. Waiting for FiveM bridge connection...'));
  }

  private handleIncomingMessage(rawMessage: string): void {
    let message: IncomingBridgeMessage;

    try {
      message = JSON.parse(rawMessage) as IncomingBridgeMessage;
    } catch {
      this.emit('log', createLogEntry('error', 'Received invalid JSON payload from FiveM bridge.'));
      return;
    }

    if (message.op === 'hello') {
      this.setState('connected');
      this.emit(
        'log',
        createLogEntry(
          'success',
          `Connected to ${message.resource ?? 'FiveM bridge'}${message.version ? ` (${message.version})` : ''}.`,
        ),
      );
      return;
    }

    if (message.op === 'log') {
      const level =
        message.level === 'print' ||
        message.level === 'error' ||
        message.level === 'success' ||
        message.level === 'system'
          ? message.level
          : 'info';
      this.emit('log', createLogEntry(level, message.message ?? ''));
      return;
    }

    if (message.op === 'execute:result') {
      if (!message.id) {
        return;
      }

      const pending = this.pendingExecutions.get(message.id);
      if (!pending) {
        return;
      }

      clearTimeout(pending.timer);
      this.pendingExecutions.delete(message.id);
      pending.resolve({ ok: Boolean(message.ok), error: message.error });
      return;
    }

    if (message.op === 'pong') {
      return;
    }
  }

  private failPendingExecutions(error: string): void {
    for (const [executionId, pending] of this.pendingExecutions.entries()) {
      clearTimeout(pending.timer);
      pending.resolve({ ok: false, error });
      this.pendingExecutions.delete(executionId);
    }
  }

  private setState(nextState: BridgeConnectionState): void {
    this.state = nextState;
    this.emit('status', nextState);
  }
}

export const bridgeService = new BridgeService();
