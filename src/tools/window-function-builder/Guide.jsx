import GuidePage from '../../components/GuidePage.jsx';
import resources from './resources.js';

export default function Guide() {
  return (
    <GuidePage
      text={resources.guide}
      toolName={resources.toolName}
      toolPath="/tools/window-function-builder"
      template={resources.template}
    />
  );
}
