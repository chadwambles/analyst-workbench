import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'prompt-checker',
  toolName: 'prompt checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Prompt list template',
    format: 'Excel file',
    href: template,
    fileName: 'prompt-list-template.xlsx',
  },
};
