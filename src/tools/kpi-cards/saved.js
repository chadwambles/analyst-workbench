import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'cards',
  item: 'card',
  items: 'cards',
  parts: {
    own: [
      'kind',
      'what',
      'outOf',
      'unit',
      'leftOut',
      'source',
      'every',
      'better',
      'baseline',
      'baselineFrom',
      'target',
      'targetBy',
      'owner',
      'watch',
    ],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
