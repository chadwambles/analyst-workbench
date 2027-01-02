import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'ai-test-set',
  toolName: 'AI test set builder', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'AI test set builder template',
    format: 'Excel file',
    href: template,
    fileName: 'ai-test-set-check-template.xlsx',
  },
};
