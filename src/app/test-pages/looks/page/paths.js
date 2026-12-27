import { lookPath } from '../names.js';

// Where a tool is in this look, also one that isn't in the trial.
export const pathOf = ({ id }) => lookPath('page', id);
