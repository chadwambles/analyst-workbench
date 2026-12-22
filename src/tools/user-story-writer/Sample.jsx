import UserStoryWriter from './index.jsx';
import sample from './sample.json';

// R11. The tool with invented stories in it, for trying things out. It is
// saved apart from the visitor's own stories.
export default function Sample() {
  return <UserStoryWriter saveAs="user-story-writer-sample" samples={sample} />;
}
