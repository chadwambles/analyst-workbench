import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'definition-of-done',
  toolName: 'definition of done', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Definition of done template',
    format: 'Excel file',
    href: template,
    fileName: 'definition-of-done-template.xlsx',
  },
};
