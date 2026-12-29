import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import styles from './Timeline.module.css';

const EDGE = 336; // How far the box comes from its side.

// R12. The details of an event, over the part of the paper where it isn't.
export default function Details({ event, scene, boxRef, onGo, onClose }) {
  const ref = useRef(null);
  const [side, setSide] = useState('');
  const { name, when, took, detail, mark, title } = event;
  const aboutRef = useRef(null);
  // One that is cut off has to be reached to scroll it by keyboard.
  const [isLong, setIsLong] = useState(false);
  useLayoutEffect(() => {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = boxRef.current;
    // What was pressed is the mark with its title, as far as it is in view.
    const both = title && !title.isInside ? [mark, title] : [mark];
    const from = Math.min(...both.map(({ x }) => x)) - scrollLeft;
    const to = Math.max(...both.map(({ x, width }) => x + width)) - scrollLeft;
    const middle = mark.x + mark.width / 2 - scrollLeft;
    const [isLeftFree, isRightFree] = [from >= EDGE, to <= clientWidth - EDGE];
    const isRight =
      isLeftFree === isRightFree ? middle > clientWidth / 2 : isLeftFree;
    const isLow = mark.y + mark.height / 2 - scrollTop > clientHeight / 2;
    setSide(`${isRight ? styles.left : ''} ${isLow ? '' : styles.low}`);
    const { scrollHeight, clientHeight: tall } = aboutRef.current;
    setIsLong(scrollHeight > tall);
    ref.current.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Where it was when it opened.
  }, []);
  const lane = scene.lanes.find(({ id }) => id === event.lane);
  const era = scene.eras.find(({ id }) => id === event.era);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={name || 'No title'}
      tabIndex={-1}
      className={`${styles.details} ${side}`}
      onKeyDown={(press) => {
        if (press.key !== 'Escape') return;
        press.stopPropagation();
        onClose();
      }}
    >
      <div
        ref={aboutRef}
        data-own
        className={styles.about}
        role={isLong ? 'group' : undefined}
        aria-label={isLong ? 'Details' : undefined}
        tabIndex={isLong ? 0 : undefined}
      >
        <p className={styles.name}>{name || 'No title'}</p>
        <p>{when}</p>
        <p className={styles.facts}>
          {[took, lane && `Lane: ${lane.name}`, era && `Era: ${era.name}`]
            .filter(Boolean)
            .map((words) => (
              <span key={words}>{words}</span>
            ))}
        </p>
        {detail && <p>{detail}</p>}
      </div>
      <div className={styles.buttons}>
        <Button variant="quiet" onClick={onGo}>
          Go to its row
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
