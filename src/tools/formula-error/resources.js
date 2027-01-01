import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'formula-error',
  toolName: 'formula error helper', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Formula error template',
    format: 'Excel file',
    href: template,
    fileName: 'formula-error-template.xlsx',
  },
};
