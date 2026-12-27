import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import styles from './Timeline.module.css';

// R12. The details of an event, over the half of the paper where it isn't.
export default function Details({ event, scene, boxRef, onGo, onClose }) {
  const ref = useRef(null);
  const [side, setSide] = useState('');
  const { name, when, took, detail, mark } = event;
  useLayoutEffect(() => {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = boxRef.current;
    const isRight = mark.x + mark.width / 2 - scrollLeft > clientWidth / 2;
    const isLow = mark.y + mark.height / 2 - scrollTop > clientHeight / 2;
    setSide(`${isRight ? styles.left : ''} ${isLow ? '' : styles.low}`);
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
      <div data-own className={styles.about}>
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
