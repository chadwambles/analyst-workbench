import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'ai-cost',
  toolName: 'AI cost estimator', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'AI cost estimator template',
    format: 'Excel file',
    href: template,
    fileName: 'ai-cost-estimator-template.xlsx',
  },
};
