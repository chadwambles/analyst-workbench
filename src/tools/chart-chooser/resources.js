import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'chart-chooser',
  toolName: 'chart chooser', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Chart plan template',
    format: 'Excel file',
    href: template,
    fileName: 'chart-plan-template.xlsx',
  },
};
