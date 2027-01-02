import { savedSheet } from '../../lib/sheet/saved.js';
import { savedData } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const saved = savedSheet(sheet);
export default {
  ...saved,
  // A file that somebody changed can have words in it that are not kept.
  complete: (data) => savedData(sheet, saved.complete(data)),
};
