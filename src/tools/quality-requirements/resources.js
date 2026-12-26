import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'quality-requirements',
  toolName: 'quality requirements tool', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Quality requirements template',
    format: 'Excel file',
    href: template,
    fileName: 'quality-requirements-template.xlsx',
  },
};
