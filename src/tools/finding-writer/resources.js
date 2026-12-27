import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'finding-writer',
  toolName: 'finding writer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Finding template',
    format: 'Excel file',
    href: template,
    fileName: 'finding-template.xlsx',
  },
};
