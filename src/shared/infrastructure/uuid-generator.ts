import 'server-only';
import { randomUUID } from 'node:crypto';
import type { IdGenerator } from '@/shared/domain/id-generator';

export const uuidGenerator: IdGenerator = { next: () => randomUUID() };
