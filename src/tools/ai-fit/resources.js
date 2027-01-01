import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'ai-fit',
  toolName: 'AI fit check', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'AI fit check template',
    format: 'Excel file',
    href: template,
    fileName: 'ai-fit-check-template.xlsx',
  },
};
