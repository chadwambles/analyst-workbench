import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'assumption-tester',
  toolName: 'assumption tester', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Assumption template',
    format: 'Excel file',
    href: template,
    fileName: 'assumption-template.xlsx',
  },
};
