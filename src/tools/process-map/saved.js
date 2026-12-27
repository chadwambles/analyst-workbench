import { addImported, isSavedWork } from './logic.js';

export default {
  key: 'maps',
  item: 'map',
  items: 'maps',
  parts: {
    own: ['noQuestionReason', 'steps'],
    steps: ['name', 'who', 'next', 'ifNo'],
  },
  isSaved: isSavedWork,
  complete: (data) => data,
  add: addImported,
};
