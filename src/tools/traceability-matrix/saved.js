import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'matrices',
  item: 'matrix',
  items: 'matrices',
  parts: {
    own: ['requirements', 'stories', 'tests'],
    requirements: ['reference', 'text', 'leftOut'],
    stories: ['reference', 'text', 'links'],
    tests: ['reference', 'text', 'links'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
