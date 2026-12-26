import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'table-diagram',
  toolName: 'table diagram', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Table diagram template',
    format: 'Excel file',
    href: template,
    fileName: 'table-diagram-template.xlsx',
  },
};
