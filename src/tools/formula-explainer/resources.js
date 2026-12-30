import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'formula-explainer',
  toolName: 'formula explainer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Formula list template',
    format: 'Excel file',
    href: template,
    fileName: 'formula-list-template.xlsx',
  },
};
