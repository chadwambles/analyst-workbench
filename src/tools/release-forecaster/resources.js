import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default {
  toolId: 'release-forecaster',
  toolName: 'release forecaster', // As it reads in the middle of a sentence.
  guide,
  template: {
    name: 'Release forecast template',
    format: 'Excel file',
    href: template,
    fileName: 'release-forecast-template.xlsx',
  },
};
