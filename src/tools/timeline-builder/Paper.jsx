import { memo } from 'react';
import { boxesOf, lineHeight } from './draw/paper.js';
import styles from './Paper.module.css';

function Box({ box, isNarrow, activeId, openId, on }) {
  const { look, kind, x, y, width, height, color, lines, kids, stick } = box;
  const { event, isMark, isHidden, isPale, shift } = box;
  const inside = (more) =>
    kids?.map((kid) => (
      <Box
        key={kid.key}
        box={kid}
        isNarrow={isNarrow}
        activeId={activeId}
        openId={openId}
        on={on}
        {...more}
      />
    ));
  if (event) {
    const { id, label } = event;
    return (
      <div
        className={`${styles.event} ${id === openId ? styles.on : ''}`}
        data-event={id}
        data-color={color || undefined}
        onClick={() => on.press(id)}
      >
        {inside({
          on: { id, label, isActive: id === activeId, isOpen: id === openId },
        })}
      </div>
    );
  }
  const style = {
    left: stick ? stick.left : x,
    top: stick ? stick.top : y,
    width: lines && !stick ? undefined : width,
    height: lines ? undefined : height,
    lineHeight: lines && `${lineHeight(kind, isNarrow)}px`,
    marginLeft: shift || undefined,
  };
  if (stick) style.width = undefined;
  const props = {
    className: `${styles[look]} ${kind ? styles[kind] : ''} ${stick ? styles.stick : ''} ${isPale ? styles.pale : ''}`,
    style,
    'data-color': color || undefined,
  };
  if (isMark) {
    return (
      <button
        type="button"
        {...props}
        className={`${styles.mark} ${props.className}`}
        tabIndex={on.isActive ? 0 : -1}
        aria-label={on.label}
      >
        {inside()}
      </button>
    );
  }
  return (
    <div
      {...props}
      dir={lines ? 'auto' : undefined}
      aria-hidden={isHidden || undefined}
    >
      {lines ? lines.join('\n') : inside()}
    </div>
  );
}

// The drawing. on: { press(id) }. The rest: see boxesOf.
const Paper = memo(function Paper({
  drawing,
  view,
  activeId,
  openId,
  isNarrow,
  isGoing,
  on,
}) {
  const boxes = boxesOf(drawing, {
    view,
    alwaysId: activeId,
    isNarrow,
    isGoing,
  });
  return (
    <div
      className={styles.canvas}
      data-own
      style={{
        width: drawing.isDown ? '100%' : drawing.width,
        height: drawing.height,
      }}
    >
      {boxes.map((box) => (
        <Box
          key={box.key}
          box={box}
          isNarrow={isNarrow}
          activeId={activeId}
          openId={openId}
          on={on}
        />
      ))}
    </div>
  );
});
export default Paper;
