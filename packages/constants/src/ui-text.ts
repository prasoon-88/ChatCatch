import { BRAND } from './brand.ts';

/** Every string shown in the extension UI, final copy from the approved design. */
export const UI_TEXT = {
  // Toolbar
  clearLabel: 'Clear captured requests',
  filterLabel: 'Filter',
  filterPlaceholder: 'Model, URL or text',
  requestCount: (count: number) => `${count.toLocaleString('en-US')} ${count === 1 ? 'request' : 'requests'}`,
  requestCountAtLimit: (count: number) => `${count.toLocaleString('en-US')} requests, the most kept`,
  requestLimitNote: (max: number) =>
    `Older requests are dropped after ${max.toLocaleString('en-US')}. Clear the list to start fresh.`,

  // Request list
  columnModel: 'Model',
  columnProvider: 'Provider',
  columnStatus: 'Status',
  columnTime: 'Time',
  streamedLabel: 'Streamed',
  unrecognizedLabel: 'Unrecognized',

  // Empty state
  emptyStateTitle: 'No AI requests yet',
  emptyStateBody: `Send a request from your agent to see it here. ${BRAND.name} reads OpenAI, Anthropic and OpenAI-compatible APIs.`,
  emptyStateReloadHint: 'Requests sent before DevTools opened are not captured. Reload the page to catch them.',
  reloadPage: 'Reload page',
  privacyNote: 'Everything stays in your browser. API keys are masked.',

  // Detail header
  streamedEvents: (events: number) => `streamed, ${events.toLocaleString('en-US')} events`,
  inputTokens: (n: number) => `${n.toLocaleString('en-US')} input tokens`,
  outputTokens: (n: number) => `${n.toLocaleString('en-US')} output tokens`,
  stopReason: (reason: string) => `stop reason: ${reason}`,
  copyMarkdown: 'Copy as Markdown',
  copyJson: 'Copy as JSON',
  copyJsonShort: 'JSON',
  copied: 'Copied',
  copyRawRequest: 'Copy raw request',
  copyRawResponse: 'Copy raw response',

  // Tabs
  tabChat: 'Chat',
  tabRequest: 'Request',
  tabResponse: 'Response',

  // Messages
  roleSystem: 'System',
  roleUser: 'User',
  roleAssistant: 'Assistant',
  roleTool: 'Tool result',
  responseMarker: 'response',
  toolCall: 'Tool call',
  lineCount: (n: number) => `${n.toLocaleString('en-US')} lines`,
  showAllLines: (n: number) => `Show all ${n.toLocaleString('en-US')} lines`,
  copyIncludesFullText: 'Copy always includes the full text.',
  imagePlaceholder: '[image]',
  noReply: 'No reply. The request failed before the model ran.',

  // Errors and unknown formats
  apiErrorTitle: (status: number, statusText: string) => `The API rejected this request: ${status} ${statusText}`,
  errorCode: (code: string) => `Error code: ${code}`,
  maskedBy: `(masked by ${BRAND.name})`,
  unrecognizedTitle: `This looks like AI traffic, but ${BRAND.name} can't read its format yet`,
  unrecognizedBody: 'Showing the raw data, with keys masked.',
  requestFormatSupport: 'Ask for support for this format',
  requestHeaders: 'Request headers:',

  // Export
  exportFooter: `Captured with ${BRAND.name}`,
} as const;
