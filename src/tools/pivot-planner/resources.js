import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'pivot-planner',
  toolName: 'pivot planner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Pivot template',
    format: 'Excel file',
    href: template,
    fileName: 'pivot-template.xlsx',
  },
};
