import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'bug-report',
  toolName: 'bug report writer', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Bug report template',
    format: 'Excel file',
    href: template,
    fileName: 'bug-report-template.xlsx',
  },
};
