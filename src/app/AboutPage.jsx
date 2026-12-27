import { useLayoutEffect, useRef } from 'react';
import { useNavigationType } from 'react-router';
import TellMissing from '../components/TellMissing.jsx';
import Workspace from '../components/Workspace.jsx';
import { readyTools } from '../tools/registry.js';
import styles from './ListPage.module.css';

const LINKS = [
  {
    name: 'chadtheanalyst.com',
    href: 'https://www.chadtheanalyst.com',
    text: 'My website, with my projects and blog.',
  },
  {
    name: 'The code on GitHub',
    href: 'https://github.com/chadwambles/analyst-workbench',
    text: 'How this site is built, with a spec and tests for every tool.',
  },
  {
    name: 'JobFit',
    href: 'https://jobfit-web-bice.vercel.app',
    text: 'Compares job postings with what you can show, and suggests projects that close the gap.',
  },
  {
    name: 'Isla Velaluz',
    href: 'https://www.islavelaluz.com',
    text: 'A practice dataset about an invented theme park resort.',
  },
];

export default function AboutPage() {
  const headingRef = useRef(null);
  const cameByLink = useNavigationType() !== 'POP';

  // The link here is at the bottom of every page, so start at the top. Going
  // back in the browser returns to where the page was.
  useLayoutEffect(() => {
    if (!cameByLink) return;
    window.scrollTo(0, 0);
    headingRef.current.focus({ preventScroll: true });
  }, [cameByLink]);

  return (
    <Workspace
      editor={
        <div className={styles.page}>
          <h1 ref={headingRef} tabIndex={-1}>
            About
          </h1>
          <p>
            Analyst Workbench is {readyTools.length} free tools for business
            analysts, data analysts and product owners. Your work stays on this
            device.
          </p>
          <p>I&apos;m Chad Wambles, and I made it.</p>
          <ul className={styles.list} aria-label="Links">
            {LINKS.map(({ name, href, text }) => (
              <li key={name} className={styles.entry}>
                <h2 className={styles.name}>
                  <a href={href} rel="noreferrer">
                    {name}
                  </a>
                </h2>
                <p>{text}</p>
              </li>
            ))}
          </ul>
          <TellMissing />
        </div>
      }
    />
  );
}
