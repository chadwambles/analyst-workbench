import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'interview-planner',
  toolName: 'interview planner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Interview template',
    format: 'Excel file',
    href: template,
    fileName: 'interview-template.xlsx',
  },
};
