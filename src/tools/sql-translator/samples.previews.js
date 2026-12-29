// The samples of both kinds. samples.live.js is its twin for the live site.
import { withNewParts } from '../../lib/sheet/work.js';
import sample from './sample.json';
import questions from './sample.words.json';
import { shape } from './sheet.js';

const [first, ...others] = sample.translations;
const [question, ...more] = questions;

export default withNewParts(shape, {
  ...sample,
  translations: [first, question, ...others, ...more],
});
