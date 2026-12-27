import { Blob as NodeBlob } from 'node:buffer';
Object.defineProperty(globalThis, 'Blob', { value: NodeBlob, configurable: true });
import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
