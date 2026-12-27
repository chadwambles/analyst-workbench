import { useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router';
import { looks, lookPath, screens } from './names.js';
import styles from './LookPage.module.css';

function Bar({ look, screen }) {
  const choices = (list, current, toPath) =>
    list.map(({ id, name }) => (
      <Link
        key={id}
        to={toPath(id)}
        className={styles.choice}
        aria-current={id === current ? 'page' : undefined}
      >
        {name}
      </Link>
    ));
  return (
    <div className={styles.bar} data-not-counted>
      <nav className={styles.group} aria-label="Look">
        {choices(looks, look, (id) => lookPath(id, screen))}
      </nav>
      <nav className={styles.group} aria-label="Screen">
        {choices(screens, screen, (id) => lookPath(look, id))}
      </nav>
      <div className={styles.group}>
        <button
          type="button"
          className={`${styles.choice} ${styles.phone}`}
          onClick={() =>
            window.open(
              lookPath(look, screen),
              'looks-phone',
              'popup,width=390,height=844',
            )
          }
        >
          Open at phone width
        </button>
        <Link to="/looks" className={styles.choice}>
          Compare them
        </Link>
      </div>
    </div>
  );
}

// On top of every page once the visitor has opened a trial look, so "Today" can be
// the real page and there is always a way back. Not with ?bar=off, for counts.
export default function LooksBar() {
  const { pathname, search } = useLocation();
  const [isOn, setIsOn] = useState(false);
  const found = matchPath('/looks/:look/:screen', pathname);
  const query = new URLSearchParams(search);
  const isOff = query.get('bar') === 'off';
  if ((found || query.get('look') === 'today') && !isOff && !isOn)
    setIsOn(true);
  if (!isOn || isOff || pathname === '/looks') return null;
  const tool = matchPath('/tools/:screen/*', pathname);
  const { look, screen } = found?.params ?? {
    look: 'today',
    screen: tool?.params.screen ?? 'home',
  };
  return <Bar look={look} screen={screen} />;
}
