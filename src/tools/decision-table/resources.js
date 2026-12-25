import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'decision-table',
  toolName: 'decision table', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Decision table template',
    format: 'Excel file',
    href: template,
    fileName: 'decision-table-template.xlsx',
  },
};
