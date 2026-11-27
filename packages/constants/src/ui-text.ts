import { BRAND } from './brand.ts';

const n = (value: number) => value.toLocaleString('en-US');

/** Every string shown in the inspector UI: final copy from the approved design. */
export const UI_TEXT = {
  // Toolbar
  pauseCapture: 'Pause capture',
  resumeCapture: 'Resume capture',
  clearLabel: 'Clear captured requests',
  filterLabel: 'Filter requests',
  filterPlaceholder: 'Filter: text or status:, method:, domain:, type:, has:',
  savedFilters: 'Saved filters',
  moreMenu: 'More: export HAR, import HAR, settings',
  requestCount: (count: number) => `${n(count)} ${count === 1 ? 'request' : 'requests'}`,
  filteredCount: (shown: number, total: number) => `${n(shown)} of ${n(total)}`,

  // Quick filters
  quickFilters: 'Quick filters',
  quickAll: 'All',
  quickFetch: 'Fetch/XHR',
  quickGraphql: 'GraphQL',
  quickAi: 'AI',
  quickStreams: 'Streams',
  quickWebSocket: 'WebSocket',
  quickImages: 'Images',
  quickErrors: 'Errors',

  // Filter autocomplete
  suggestKeys: 'Keys',
  suggestValuesFor: (key: string) => `Values seen for ${key}`,
  hintComplete: 'complete',
  hintApply: 'apply',
  hintClose: 'close',

  // Request list
  columnStatus: 'Status',
  columnMethod: 'Method',
  columnName: 'Name',
  columnType: 'Type',
  columnSize: 'Size',
  columnTime: 'Time',
  graphqlErrors: (count: number) => `${n(count)} ${count === 1 ? 'error' : 'errors'}`,
  framesNeedLiveMode: 'frames need Live mode',

  // Detail
  copyAs: 'Copy as',
  compare: 'Compare',
  editAndResend: 'Edit and resend',
  comingWithLiveMode: 'Coming in v1.1 with Live mode',
  initiator: (file: string, line: number) => `from ${file}:${line}`,
  tabHeaders: 'Headers',
  tabRequest: 'Request',
  tabRaw: 'Raw',
  tabTiming: 'Timing',
  tabCookies: 'Cookies',
  tabEvents: 'Events',

  // JSON viewer
  searchKeysValues: 'Search keys and values',
  matchCount: (current: number, total: number) => `${n(current)} of ${n(total)}`,
  expandAll: 'Expand all',
  copyPath: 'Copy path',
  copyValue: 'Copy value',
  moreItems: (from: number, to: number, count: number) => `${n(from)} to ${n(to)}: ${n(count)} more items`,

  // Event stream viewer
  searchEventData: 'Search event data',
  eventsSummary: (events: number, types: number) => `${n(events)} events, ${n(types)} types`,
  emptyEventData: '(empty)',

  // AI chat viewer
  roleSystem: 'System',
  roleUser: 'User',
  roleAssistant: 'Assistant',
  roleTool: 'Tool result',
  toolCall: 'Tool call',
  responseMarker: 'response',
  streamedJoined: (events: number) => `streamed, ${n(events)} events joined`,

  // GraphQL viewer
  graphqlOperation: 'Operation',
  graphqlVariables: 'Variables',
  graphqlResponse: 'Response',
  graphqlErrorBanner: (count: number) =>
    `The server answered 200 but returned ${n(count)} ${count === 1 ? 'error' : 'errors'}`,

  // Errors
  serverError: (status: number) => `Server error ${status}`,

  // Copy as
  copyCurl: 'Copy cURL',
  secretsMasked: (count: number) => `${n(count)} ${count === 1 ? 'secret' : 'secrets'} masked`,
  revealForThisCopy: 'Reveal for this copy',

  // Compare
  compareTitle: 'Compare',
  closeCompare: 'Close compare',
  onlyDifferences: 'Only differences',
  beforeReload: (n: number) => `before reload ${n}`,

  // Command palette
  paletteLabel: 'Search commands and requests',
  paletteCommands: 'Commands',
  paletteRequestsMatching: (query: string) => `Requests matching "${query}"`,
  paletteSavedFilters: 'Saved filters',
  paletteHint: 'Type > for commands only, / for requests only',

  // Empty state
  emptyTitle: 'Recording network activity',
  emptyBody: 'Use the page to see its requests here. Requests made before DevTools opened are not captured.',
  reloadPage: 'Reload page',
  importHar: 'Import HAR file',
  shortcutPalette: 'Command palette',

  // Status bar
  capturingStandard: 'Capturing in standard mode',
  transferred: (size: string) => `${size} transferred`,
  keptAcrossReloads: (count: number) => `Kept across ${n(count)} ${count === 1 ? 'reload' : 'reloads'}`,
  secretsMaskedStatus: 'Secrets masked',
  privacyNote: 'Everything stays in this browser. Secrets are masked.',

  // Export
  exportFooter: `Captured with ${BRAND.name}`,
} as const;
