import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'user-story-writer',
  toolName: 'user story writer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'User story template',
    format: 'Excel file',
    href: template,
    fileName: 'user-story-template.xlsx',
  },
};
