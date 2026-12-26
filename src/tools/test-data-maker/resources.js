import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'test-data-maker',
  toolName: 'test data maker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Test data template',
    format: 'Excel file',
    href: template,
    fileName: 'test-data-template.xlsx',
  },
};
