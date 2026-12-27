// The trial looks and their screens. vite.config.js reads this too, so it has no
// React in it.
export const looks = [
  { id: 'today', name: 'Today' },
  { id: 'page', name: '1. Page' },
  { id: 'unfold', name: '2. Unfold' },
  { id: 'side', name: '3. Side by side' },
];

export const screens = [
  { id: 'home', name: 'Home' },
  { id: 'risk-log', name: 'Risk log' },
  { id: 'vendor-scorecard', name: 'Vendor scorecard' },
  { id: 'process-map', name: 'Process map' },
];

// Where each screen is on the site as it is now.
export const TODAY = {
  home: '/',
  'risk-log': '/tools/risk-log/sample',
  'vendor-scorecard': '/tools/vendor-scorecard/sample',
  'process-map': '/tools/process-map/sample',
};

export const lookPath = (look, screen) => `/looks/${look}/${screen}`;

export const lookPaths = [
  '/looks',
  ...looks.flatMap(({ id }) =>
    screens.map((screen) => lookPath(id, screen.id)),
  ),
];
