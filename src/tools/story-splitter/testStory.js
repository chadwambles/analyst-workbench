import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A story for the tests of this folder. slices: [[text, by, gives, who, keep]]. The ids are
// s1, s2. parts: other fields, such as who.
export const storyOf = (slices = [], parts = {}) => ({
  ...createItem(sheet, 'story', '2027-05-20T09:00:00.000Z'),
  title: 'Order online',
  who: 'customer',
  what: 'order online',
  why: "I don't have to call",
  slices: slices.map(
    ([text = '', by = '', gives = '', who = '', keep = ''], index) =>
      newRow(sheet, 'slices', `s${index + 1}`, { text, by, gives, who, keep }),
  ),
  ...parts,
});

export const CAKE = [
  'order one cake and pay at the bakery',
  'path',
  'I can order at night',
];
export const CARD = ['pay by card', 'step', "I don't need cash"];

// The story under "Exports" in the spec.
export const ONLINE = storyOf([CAKE, CARD]);
