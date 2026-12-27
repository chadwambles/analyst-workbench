import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useWholeFocus } from '../../../../lib/useWholeFocus.js';
import './tokens.css';
import Home from './Home.jsx';
import styles from './Look.module.css';
import ToolPage from './ToolPage.jsx';

// Direction 1, "Page". The work is a document in one column, and the tools and the
// other items are behind two buttons on top.
export default function Look({ screen }) {
  useWholeFocus();
  const [params] = useSearchParams();
  // Starting again with the samples makes the whole page new.
  const [times, setTimes] = useState(0);
  return (
    <div
      className={styles.look}
      data-look="page"
      data-lines={params.get('lines') ?? undefined}
    >
      {screen === 'home' ? (
        <Home />
      ) : (
        <ToolPage
          key={times}
          toolId={screen}
          onStartAgain={() => setTimes(times + 1)}
        />
      )}
    </div>
  );
}
