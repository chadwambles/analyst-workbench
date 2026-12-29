import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'maps',
  item: 'map',
  items: 'maps',
  parts: {
    own: ['nobodyReason', 'people'],
    people: [
      'name',
      'influence',
      'interest',
      'belief',
      'test',
      'result',
      'found',
    ],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
