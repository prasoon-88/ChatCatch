import type { Result } from '../result.ts';
import type { NetworkRequest } from '../request/network-request.ts';

export type Predicate = (request: NetworkRequest) => boolean;

/**
 * One `key:value` term of the filter language. Fields are plug-ins: adding `key:` support
 * means one file and one line in the field registry.
 */
export interface FilterField {
  /** The key typed before the colon, lower case. */
  readonly id: string;
  /** Short help shown in autocomplete. */
  readonly description: string;
  /** Example values shown in autocomplete. */
  readonly examples: readonly string[];
  /** Parses the value once; the returned predicate runs per request. */
  compile(value: string): Result<Predicate, string>;
  /** Values present in this session, for autocomplete. Optional. */
  suggest?(requests: readonly NetworkRequest[]): readonly string[];
}
