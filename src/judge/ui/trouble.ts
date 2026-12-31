/** Lo que puede impedir que el juez empiece, visto por la persona. */
export type Trouble =
  | 'denied'
  | 'noCamera'
  | 'busy'
  | 'insecure'
  | 'video'
  | 'model';

const BY_NAME: Record<string, Trouble> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'noCamera',
  OverconstrainedError: 'noCamera',
  NotReadableError: 'busy',
  AbortError: 'busy',
  InsecureError: 'insecure',
  VideoError: 'video',
};

export const troubleOf = (error: unknown): Trouble =>
  BY_NAME[error instanceof Error ? error.name : ''] ?? 'model';
