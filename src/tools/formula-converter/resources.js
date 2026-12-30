import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'formula-converter',
  toolName: 'formula converter', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Formula conversion template',
    format: 'Excel file',
    href: template,
    fileName: 'formula-conversion-template.xlsx',
  },
};
