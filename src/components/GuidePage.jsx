import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router';
import { headingId, readGuide, readInline } from '../lib/guide.js';
import styles from './GuidePage.module.css';
import Workspace from './Workspace.jsx';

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
    case 'steps': {
      const List = type === 'steps' ? 'ol' : 'ul';
      return (
        <List className={styles.list}>
          {items.map((item) => (
            <li key={item}>
              <Inline line={item} />
            </li>
          ))}
        </List>
      );
    }
    default:
      return (
        <p>
          <Inline line={text} />
        </p>
      );
  }
}

// A tool's guide. text: its guide.md. toolName and toolPath: for the links
// back to the tool. template: its blank template, as { href, fileName }.
export default function GuidePage({ text, toolName, toolPath, template }) {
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
    <Workspace
      pageRef={pageRef}
      editor={
        <article className={styles.guide}>
          {back}
          {readGuide(text).map((block, index) => (
            <Block key={index} block={block} />
          ))}
          <h2 className={styles.heading}>When you can&apos;t use the site</h2>
          <p>
            Fill in the blank template in Excel. Its second sheet shows an
            example and how to bring your work into the tool.
          </p>
          <p>
            <a href={template.href} download={template.fileName}>
              Download a blank template
            </a>
          </p>
          {back}
        </article>
      }
    />
  );
}
