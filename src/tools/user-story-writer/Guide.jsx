import GuidePage from '../../components/GuidePage.jsx';
import guide from './guide.md?raw';

export default function Guide() {
  return (
    <GuidePage
      text={guide}
      toolName="user story writer"
      toolPath="/tools/user-story-writer"
    />
  );
}
