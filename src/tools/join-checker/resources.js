import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'join-checker',
  toolName: 'join checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Join check template',
    format: 'Excel file',
    href: template,
    fileName: 'join-check-template.xlsx',
  },
};
