import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'ai-requirements',
  toolName: 'AI feature requirements tool', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'AI feature requirements template',
    format: 'Excel file',
    href: template,
    fileName: 'ai-requirements-template.xlsx',
  },
};
