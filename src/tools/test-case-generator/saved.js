import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'sets',
  item: 'test set',
  items: 'test sets',
  parts: {
    own: ['renamed', 'rule', 'check', 'drafted', 'cases'],
    check: [
      'setup',
      'steps',
      'expected',
      'limitName',
      'lowest',
      'highest',
      'step',
    ],
    drafted: [
      'setup',
      'steps',
      'expected',
      'limitName',
      'lowest',
      'highest',
      'step',
    ],
    cases: ['kind', 'setup', 'steps', 'data', 'expected'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
