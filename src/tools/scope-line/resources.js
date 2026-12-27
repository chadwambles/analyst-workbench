import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'scope-line',
  toolName: 'scope line', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Scope template',
    format: 'Excel file',
    href: template,
    fileName: 'scope-template.xlsx',
  },
};
