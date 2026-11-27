import type { ControlRequest, ControlResponse } from '../messages.ts';

/** Sends a request to the background worker and returns its value, or throws its error. */
export async function control<T = unknown>(request: ControlRequest): Promise<T> {
  const response = (await chrome.runtime.sendMessage(request)) as ControlResponse<T> | undefined;
  if (!response) throw new Error('The background worker did not answer. Reload the extension in chrome://extensions.');
  if (!response.ok) throw new Error(response.error);
  return response.value;
}
