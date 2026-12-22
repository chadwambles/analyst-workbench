import GuidePage from '../../components/GuidePage.jsx';
import guide from './guide.md?raw';
import template from './template.xlsx?url';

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
