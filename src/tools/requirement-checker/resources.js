import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'requirement-checker',
  toolName: 'requirement checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Requirements template',
    format: 'Excel file',
    href: template,
    fileName: 'requirements-template.xlsx',
  },
};
