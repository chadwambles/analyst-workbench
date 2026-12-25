import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'story-map',
  toolName: 'story map', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Story map template',
    format: 'Excel file',
    href: template,
    fileName: 'story-map-template.xlsx',
  },
};
