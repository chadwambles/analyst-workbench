import UserStoryWriter from './index.jsx';
import sample from './sample.json';

// The tool with invented stories in it, for trying things out. It is saved
// apart from the visitor's own stories, and the live site leaves it out.
export default function Sample() {
  return <UserStoryWriter saveAs="user-story-writer-sample" start={sample} />;
}
