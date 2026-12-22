import GuidePage from '../../components/GuidePage.jsx';
import guide from './guide.md?raw';
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

export default function Guide() {
  return (
    <GuidePage
      text={guide}
      toolName="user story writer"
      toolPath="/tools/user-story-writer"
      template={{ href: template, fileName: 'user-story-template.xlsx' }}
    />
  );
}
