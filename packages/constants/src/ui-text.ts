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
  socketMessages: (count: number) => `${n(count)} ${count === 1 ? 'message' : 'messages'}`,
  streamingNow: 'Streaming now',
  failedRequest: 'Failed',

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

  // Toolbar menu
  menuCaptureTitle: 'Capture this site?',
  menuNotCaptured: 'is not being captured.',
  menuCaptureSite: 'Capture this site',
  menuCaptureNote: `Chrome will ask once to allow ${BRAND.name} on this site. From then on, every request is recorded, even with DevTools closed. Nothing leaves your browser.`,
  menuOpenWindow: `Open ${BRAND.name} window`,
  menuCapturing: 'Capturing',
  menuPaused: 'Paused',
  menuStatus: (requests: number, errors: number, since: string) =>
    `${n(requests)} ${requests === 1 ? 'request' : 'requests'} · ${n(errors)} capture ${errors === 1 ? 'error' : 'errors'} · since ${since}`,
  menuPause: 'Pause',
  menuResume: 'Resume',
  menuStop: 'Stop capturing this site',
  menuStopQuestion: 'Keep the requests captured so far?',
  menuKeepLog: 'Keep them',
  menuDeleteLog: 'Delete them',
  menuSites: (count: number) => `Sites you're capturing (${n(count)})`,
  menuUnsupported: `${BRAND.name} can't capture this page. It works on websites (http and https), not on Chrome's own pages or the Chrome Web Store.`,
  menuAccessDenied: 'Chrome did not give access, so nothing is captured. Click Capture this site and choose Allow.',
  menuReloadHint: 'Reload the page to capture it from the start.',
  menuReload: 'Reload page',
  shortcutOpenWindow: 'Alt+Shift+N',
  commandOpenWindow: `Open the ${BRAND.name} window`,
  somethingWentWrong: (detail: string) => `Something went wrong: ${detail}`,
  errorNotCapturing: (origin: string) => `${BRAND.name} is not capturing ${origin}.`,
  errorNoAccess: (origin: string) =>
    `Chrome has not given ${BRAND.name} access to ${origin}. Click Capture this site and choose Allow.`,
  errorUnreadableRecorder: `The page recorder sent a message ${BRAND.name} could not read.`,
  errorStorage: (action: string, detail: string) => `Could not ${action} in ${BRAND.name}'s local storage (IndexedDB): ${detail}`,

  // Floating window
  windowTitle: (site: string) => `${BRAND.name} · ${site}`,
  windowNoSite: BRAND.name,
  panelTurnOn: `Click the ${BRAND.name} icon in the toolbar and choose Capture this site. Requests then appear here and in the floating window, even when DevTools is closed.`,
  pickSite: 'Choose a site',
  siteNotCapturing: 'Not capturing',
  showLabel: 'Show',
  showThisTab: 'This tab',
  showAllTabs: 'All tabs on this site',
  windowOffTitle: (site: string) => `${BRAND.name} isn't capturing ${site} yet`,
  windowOffBody:
    "Turn it on to record every request on this site, even with DevTools closed. Requests made before you turn it on can't be recovered, so reload to catch the page from the start.",
  captureAndReload: 'Capture and reload',
  captureFromNow: 'Capture from now on',
  sitesCapturing: "Sites you're capturing",
  noSites: 'No sites yet. Open a website and click the toolbar icon to start.',
  noRequestsOnSite: 'No requests on this site',
  dataStays: 'Data stays in this browser',
  waitingFirst: 'Waiting for the first request. Use the site to see its traffic here.',
  noMatches: 'No requests match this filter.',
  selectRequest: 'Select a request to see its details.',
  noBody: 'No body',
  binaryBody: (size: string) => `Binary body, ${size}. The Raw tab shows it as base64.`,
  bodyGone: 'This body is no longer stored.',
  captureErrors: (count: number) => `${n(count)} capture ${count === 1 ? 'error' : 'errors'}`,
  captureErrorsTitle: 'Capture errors',
  requestHeadersTitle: 'Request headers',
  responseHeadersTitle: 'Response headers',
  generalTitle: 'General',
  noHeaders: 'No headers',
  socketOut: 'Sent',
  socketIn: 'Received',
  socketBinary: (bytes: number) => `binary, ${n(bytes)} bytes`,
  socketDropped: (count: number) => `${n(count)} older messages dropped`,
  filterError: (message: string) => message,
  tabResponse: 'Response',
  tabMessages: 'Messages',
  tabJson: 'JSON',
  tabPreview: 'Preview',
  fieldUrl: 'URL',
  fieldMethod: 'Method',
  fieldStatus: 'Status',
  fieldProtocol: 'Protocol',
  fieldStarted: 'Started',
  fieldDuration: 'Duration',
  columnData: 'Data',
  bodyTruncatedView: (shown: string, total: string) => `Showing the first ${shown} of ${total}.`,
} as const;
