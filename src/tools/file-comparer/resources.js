import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'file-comparer',
  toolName: 'file comparer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'File comparison template',
    format: 'Excel file',
    href: template,
    fileName: 'file-comparison-template.xlsx',
  },
};
