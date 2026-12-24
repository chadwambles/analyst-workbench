import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'kpi-cards',
  toolName: 'KPI cards', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'KPI card template',
    format: 'Excel file',
    href: template,
    fileName: 'kpi-card-template.xlsx',
  },
};
