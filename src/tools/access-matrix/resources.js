import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'access-matrix',
  toolName: 'access matrix', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Access matrix template',
    format: 'Excel file',
    href: template,
    fileName: 'access-matrix-template.xlsx',
  },
};
