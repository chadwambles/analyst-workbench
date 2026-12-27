import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'tables',
  item: 'table',
  items: 'tables',
  parts: {
    own: ['name', 'database', 'columns'],
    columns: ['name', 'type', 'needed', 'allowed', 'foundIn', 'notChecked'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
