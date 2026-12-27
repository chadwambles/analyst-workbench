import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'test-result-reader',
  toolName: 'test result reader', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Test result template',
    format: 'Excel file',
    href: template,
    fileName: 'test-result-template.xlsx',
  },
};
