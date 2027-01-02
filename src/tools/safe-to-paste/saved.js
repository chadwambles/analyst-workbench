import { savedSheet } from '../../lib/sheet/saved.js';
import { savedOf, sheet } from './logic.js';

const saved = savedSheet(sheet);
export default {
  ...saved,
  // A file that somebody changed can have words in it that are not kept.
  complete(given) {
    const data = saved.complete(given);
    // A broken list is looked at later, by itself.
    const own = (item) => (Array.isArray(item?.words) ? savedOf(item) : item);
    return { ...data, [sheet.key]: data[sheet.key].map(own) };
  },
};
