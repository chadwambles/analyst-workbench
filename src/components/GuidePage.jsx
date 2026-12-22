import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router';
import { headingId, readGuide, readInline } from '../lib/guide.js';
import styles from './GuidePage.module.css';
import Panel from './Panel.jsx';

function Inline({ line }) {
  return readInline(line).map(({ text, bold, href }, index) => {
    if (href) {
      return (
        <a key={index} href={href} rel="noreferrer">
          {text}
        </a>
      );
    }
    return bold ? <strong key={index}>{text}</strong> : text;
  });
}

function Block({ block: { type, text, items } }) {
  switch (type) {
    case 'title':
      return <h1 tabIndex={-1}>{text}</h1>;
    case 'heading':
      return (
        <h2 id={headingId(text)} tabIndex={-1} className={styles.heading}>
          {text}
        </h2>
      );
    case 'list':
      return (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item}>
              <Inline line={item} />
            </li>
          ))}
        </ul>
      );
    default:
      return (
        <p>
          <Inline line={text} />
        </p>
      );
  }
}

// A tool's guide. text: its guide.md. toolName and toolPath: for the links
// back to the tool.
export default function GuidePage({ text, toolName, toolPath }) {
  const pageRef = useRef(null);
  const { hash } = useLocation();
  const cameByLink = useNavigationType() !== 'POP';

  // Start at the top, or at the part the link asked for. Going back in the
  // browser returns to where the page was.
  useLayoutEffect(() => {
    if (!hash && !cameByLink) return;
    const page = pageRef.current;
    const id = hash.slice(1);
    const part = id ? page.querySelector(`#${CSS.escape(id)}`) : null;
    if (!part) window.scrollTo(0, 0);
    (part || page.querySelector('h1')).focus({ preventScroll: true });
    part?.scrollIntoView();
  }, [hash, cameByLink]);

  const back = (
    <p>
      <Link to={toolPath} onClick={() => window.scrollTo(0, 0)}>
        Back to the {toolName}
      </Link>
    </p>
  );

  return (
    <main ref={pageRef}>
      <Panel>
        <article className={styles.guide}>
          {back}
          {readGuide(text).map((block, index) => (
            <Block key={index} block={block} />
          ))}
          {back}
        </article>
      </Panel>
    </main>
  );
}
