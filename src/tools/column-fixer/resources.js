import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'column-fixer',
  toolName: 'date and number fixer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Column template',
    format: 'Excel file',
    href: template,
    fileName: 'column-template.xlsx',
  },
};
