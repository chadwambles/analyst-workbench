import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'risk-log',
  toolName: 'risk log', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Risk log template',
    format: 'Excel file',
    href: template,
    fileName: 'risk-log-template.xlsx',
  },
};
