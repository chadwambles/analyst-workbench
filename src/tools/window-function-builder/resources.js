import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'window-function-builder',
  toolName: 'window function builder', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Window function template',
    format: 'Excel file',
    href: template,
    fileName: 'window-function-template.xlsx',
  },
};
