import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'query-checker',
  toolName: 'query checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Query check template',
    format: 'Excel file',
    href: template,
    fileName: 'query-check-template.xlsx',
  },
};
