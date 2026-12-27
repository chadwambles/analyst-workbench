import { expect, test } from './test.js';
import { pageMeta } from '../src/app/meta.js';

// Another site that would answer, so only the browser's refusal can stop these.
const OUTSIDE = 'https://outside.example';

async function answerOutside(page) {
  const reached = [];
  await page.route(`${OUTSIDE}/**`, (route) => {
    reached.push(new URL(route.request().url()).pathname);
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'text/javascript',
      body: 'window.outsideRan = true;',
    });
  });
  return reached;
}

test('the browser refuses to send anything to another site', async ({
  page,
}) => {
  const reached = await answerOutside(page);
  await page.goto('/tools/user-story-writer/sample');
  await expect(page.getByRole('main')).toBeVisible();

  const refused = await page.evaluate(async (outside) => {
    const found = new Set();
    document.addEventListener('securitypolicyviolation', (event) =>
      found.add(event.effectiveDirective),
    );
    const add = (tag, parts) =>
      new Promise((resolve) => {
        const element = Object.assign(document.createElement(tag), parts);
        element.onload = () => resolve('loaded');
        element.onerror = () => resolve('refused');
        document.head.append(element);
      });
    const answers = {
      fetch: await fetch(`${outside}/fetch`).then(
        () => 'loaded',
        () => 'refused',
      ),
      image: await add('img', { src: `${outside}/image.png` }),
      script: await add('script', { src: `${outside}/script.js` }),
      style: await add('link', {
        rel: 'stylesheet',
        href: `${outside}/style.css`,
      }),
    };
    navigator.sendBeacon(`${outside}/beacon`, 'text');
    const form = Object.assign(document.createElement('form'), {
      action: `${outside}/form`,
      method: 'post',
    });
    document.body.append(form);
    try {
      form.submit();
    } catch {
      // Firefox says no with an error.
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    return {
      answers,
      found: [...found].sort(),
      ran: window.outsideRan,
      stillAt: window.location.pathname,
    };
  }, OUTSIDE);

  expect(refused).toEqual({
    answers: {
      fetch: 'refused',
      image: 'refused',
      script: 'refused',
      style: 'refused',
    },
    found: [
      'connect-src',
      'form-action',
      'img-src',
      'script-src-elem',
      'style-src-elem',
    ],
    ran: undefined,
    stillAt: '/tools/user-story-writer/sample',
  });
  expect(reached).toEqual([]);
});

// In parts, so that each one is quick.
const PARTS = 10;
for (let part = 0; part < PARTS; part += 1) {
  const paths = pageMeta
    .map(({ path }) => path)
    .filter((_, index) => index % PARTS === part);

  test(`the browser refuses nothing of our own on ${paths.length} pages, part ${part + 1} of ${PARTS}`, async ({
    page,
  }) => {
    const problems = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    for (const path of paths) {
      const answer = await page.goto(path);
      expect(answer.headers()['content-security-policy']).toContain(
        "default-src 'none'",
      );
      await expect(
        page.getByRole('heading', { level: 1 }).first(),
      ).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
    }
    expect(problems).toEqual([]);
  });
}
