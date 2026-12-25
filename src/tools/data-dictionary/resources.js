import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'data-dictionary',
  toolName: 'data dictionary', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Data dictionary template',
    format: 'Excel file',
    href: template,
    fileName: 'data-dictionary-template.xlsx',
  },
};
