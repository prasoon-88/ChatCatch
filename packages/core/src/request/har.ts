/**
 * The subset of HAR 1.2 that Chrome's chrome.devtools.network API and HAR files provide.
 * Typed here so the core can normalize entries without depending on Chrome typings.
 * Spec: http://www.softwareishard.com/blog/har-12-spec/
 */
export interface HarHeader {
  name: string;
  value: string;
}

export interface HarPostData {
  mimeType?: string;
  text?: string;
}

export interface HarContent {
  size?: number;
  mimeType?: string;
  text?: string;
  encoding?: string;
}

export interface HarEntry {
  startedDateTime: string;
  time: number;
  request: {
    method: string;
    url: string;
    httpVersion?: string;
    headers: HarHeader[];
    postData?: HarPostData;
  };
  response: {
    status: number;
    statusText: string;
    httpVersion?: string;
    headers: HarHeader[];
    content: HarContent;
    _transferSize?: number;
  };
  _resourceType?: string;
}
