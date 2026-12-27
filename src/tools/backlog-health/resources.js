import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'backlog-health',
  toolName: 'backlog health check', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Backlog template',
    format: 'Excel file',
    href: template,
    fileName: 'backlog-template.xlsx',
  },
};
