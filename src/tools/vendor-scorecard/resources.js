import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'vendor-scorecard',
  toolName: 'vendor scorecard', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Vendor scorecard template',
    format: 'Excel file',
    href: template,
    fileName: 'vendor-scorecard-template.xlsx',
  },
};
