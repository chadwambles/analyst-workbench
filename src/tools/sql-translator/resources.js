import guide from './guide.md?raw';
import template from './template.previews.js';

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
