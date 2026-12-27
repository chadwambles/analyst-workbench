import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'rankings',
  item: 'ranking',
  items: 'rankings',
  parts: {
    own: ['method', 'reachUnit', 'mustReason', 'options'],
    options: [
      'name',
      'reach',
      'impact',
      'confidence',
      'effort',
      'value',
      'urgency',
      'risk',
      'size',
      'group',
      'work',
      'why',
    ],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
