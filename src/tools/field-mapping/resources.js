import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'field-mapping',
  toolName: 'Field mapping', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Field mapping template',
    format: 'Excel file',
    href: template,
    fileName: 'field-mapping-template.xlsx',
  },
};
