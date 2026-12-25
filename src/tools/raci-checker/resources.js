import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'raci-checker',
  toolName: 'RACI checker', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'RACI chart template',
    format: 'Excel file',
    href: template,
    fileName: 'raci-chart-template.xlsx',
  },
};
