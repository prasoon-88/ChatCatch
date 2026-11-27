import type { NetworkRequest } from '../request/network-request.ts';

/**
 * Renders a request's body in its best shape (JSON tree, chat, events, GraphQL...).
 * The UI asks every viewer how well it fits and shows the best one first; Raw always exists.
 * Viewers live in the extension (they render UI); their parsing logic lives in core.
 */
export interface ViewerDescriptor {
  readonly id: string;
  /** Tab label, from constants. */
  readonly label: string;
  /** 0 means "does not fit". Higher wins. Must be cheap: it runs on selection. */
  fit(request: NetworkRequest): number;
}
