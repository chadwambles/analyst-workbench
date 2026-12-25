import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'outcome-roadmap',
  toolName: 'outcome roadmap', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Outcome roadmap template',
    format: 'Excel file',
    href: template,
    fileName: 'outcome-roadmap-template.xlsx',
  },
};
