import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'business-case',
  toolName: 'Business case', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Business case template',
    format: 'Excel file',
    href: template,
    fileName: 'business-case-template.xlsx',
  },
};
