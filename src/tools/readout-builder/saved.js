import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'readouts',
  item: 'readout',
  items: 'readouts',
  parts: {
    own: [
      'asOf',
      'bottomLine',
      'need',
      'needWhat',
      'needBy',
      'noProblemReason',
      'oneVersionReason',
      'facts',
    ],
    facts: ['text', 'kind', 'goesTo', 'sponsor', 'team'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
