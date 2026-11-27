import { CAPTURE } from '@netsift/constants';
import { installRecorder } from './recorder.ts';

// Runs in the page's own world at document_start, before any page script. Grab the
// built-ins the hand-off needs now, so a page that later replaces them cannot break or
// read the hand-off.
const dispatch = EventTarget.prototype.dispatchEvent;
const NativeCustomEvent = CustomEvent;
const stringify = JSON.stringify;
const doc = document;

installRecorder(window, (message) => {
  dispatch.call(doc, new NativeCustomEvent(CAPTURE.pageEvent, { detail: stringify(message) }));
});
