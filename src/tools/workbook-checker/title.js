// A workbook without a name gets that of its file, as in the CSV inspector.
import { cutText } from '../../lib/cutText.js';
import { isFilled, TITLE_LIMIT } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

export function titled(item, file) {
  const name = file.replace(/\.xls\w?$/i, '');
  return item.title === sheet.untitled && isFilled(name)
    ? { ...item, title: cutText(name.trim(), TITLE_LIMIT) }
    : item;
}
