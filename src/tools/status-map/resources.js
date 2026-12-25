import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'status-map',
  toolName: 'status map', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Status map template',
    format: 'Excel file',
    href: template,
    fileName: 'status-map-template.xlsx',
  },
};
