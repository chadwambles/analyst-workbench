import { inGroups, tools } from '../../../../tools/registry.js';
import { pages } from '../../../pages.js';
import { lookPath } from '../names.js';

export const toolGroups = inGroups(tools, ({ id }) => id);
export const toolLink = ({ id }) => lookPath('side', id);
export const sitePages = [...pages, { path: '/about', name: 'About' }];
export const NONE_FOUND = 'No tools match. Try another word, such as story.';
