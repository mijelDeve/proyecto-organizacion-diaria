import 'server-only';
import type { Clock } from '@/shared/domain/clock';
import { env } from './env';

export const systemClock: Clock = {
  now: () => new Date(),
  get timeZone() {
    return env().APP_TIMEZONE;
  },
};
