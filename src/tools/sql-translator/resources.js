import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'sql-translator',
  toolName: 'SQL translator', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'SQL translation template',
    format: 'Excel file',
    href: template,
    fileName: 'sql-translation-template.xlsx',
  },
};
