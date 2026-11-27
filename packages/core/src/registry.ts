import type { ProviderAdapter } from './adapter.ts';
import type { CapturedRequest } from './model.ts';

export interface AdapterRegistry {
  readonly adapters: readonly ProviderAdapter[];
  /** The first adapter that recognizes the request, or null when it is not AI traffic. */
  find(request: CapturedRequest): ProviderAdapter | null;
}

export function createRegistry(adapters: readonly ProviderAdapter[]): AdapterRegistry {
  const formats = new Set<string>();
  for (const adapter of adapters) {
    if (formats.has(adapter.format)) {
      throw new Error(`Two adapters are registered for the format "${adapter.format}".`);
    }
    formats.add(adapter.format);
  }
  return {
    adapters,
    find: (request) => adapters.find((adapter) => adapter.matches(request)) ?? null,
  };
}
