import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'uat-planner',
  toolName: 'UAT planner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'UAT plan template',
    format: 'Excel file',
    href: template,
    fileName: 'uat-plan-template.xlsx',
  },
};
