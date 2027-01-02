import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'answer-checker',
  toolName: 'AI answer checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Answer checklist template',
    format: 'Excel file',
    href: template,
    fileName: 'answer-checklist-template.xlsx',
  },
};
