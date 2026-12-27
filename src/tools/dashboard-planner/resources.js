import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'dashboard-planner',
  toolName: 'dashboard planner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Dashboard plan template',
    format: 'Excel file',
    href: template,
    fileName: 'dashboard-plan-template.xlsx',
  },
};
