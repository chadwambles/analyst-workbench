import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'capacity-planner',
  toolName: 'capacity planner', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Capacity plan template',
    format: 'Excel file',
    href: template,
    fileName: 'capacity-plan-template.xlsx',
  },
};
