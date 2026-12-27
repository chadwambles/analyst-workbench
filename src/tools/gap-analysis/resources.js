import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'gap-analysis',
  toolName: 'gap analysis', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Gap analysis template',
    format: 'Excel file',
    href: template,
    fileName: 'gap-analysis-template.xlsx',
  },
};
