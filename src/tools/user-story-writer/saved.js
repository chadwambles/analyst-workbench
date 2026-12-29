import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'stories',
  item: 'story',
  items: 'stories',
  parts: {
    own: ['renamed', 'who', 'what', 'why', 'checks'],
    checks: ['kind', 'given', 'when', 'then'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
