import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'csv-inspector',
  toolName: 'CSV inspector', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Data question template',
    format: 'Excel file',
    href: template,
    fileName: 'data-question-template.xlsx',
  },
};
