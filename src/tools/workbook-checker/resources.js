import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'workbook-checker',
  toolName: 'workbook checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Workbook check template',
    format: 'Excel file',
    href: template,
    fileName: 'workbook-check-template.xlsx',
  },
};
