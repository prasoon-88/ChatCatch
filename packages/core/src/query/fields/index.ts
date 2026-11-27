import type { FilterField } from '../filter-field.ts';
import { domainField } from './domain.ts';
import { hasField } from './has.ts';
import { methodField } from './method.ts';
import { sizeField } from './size.ts';
import { statusField } from './status.ts';
import { timeField } from './time.ts';
import { typeField } from './type.ts';

/** Built-in filter fields, in the order autocomplete lists them. */
export const DEFAULT_FILTER_FIELDS: readonly FilterField[] = [
  statusField,
  methodField,
  domainField,
  typeField,
  sizeField,
  timeField,
  hasField,
];
