// How a key starts, by the pages of the makers ("maker") or only by others ("others", the
// open list of a scanner for secrets or the questions of users). Read by ai-checker. The
// makers change these forms, so the length is never a reason to pass a key over.
export const KEYS_READ = '2027-01-01';

const maker = (address, starts, more) =>
  starts.map((start) => ({ start, by: 'maker', address, ...more }));
const others = (starts, more) =>
  starts.map((start) => ({
    start,
    by: 'others',
    address: 'https://github.com/gitleaks/gitleaks',
    ...more,
  }));

// Several makers use "sk-", so it is called an API key and nothing else. needsDigit: it is
// also the start of ordinary words, such as sk-learn.
export const KEY_STARTS = [
  ...others(['sk-'], { needsDigit: true }),
  ...maker('https://platform.claude.com/docs/en/get-api-key', ['sk-ant-']),
  ...maker('https://docs.cloud.google.com/docs/authentication/api-keys', [
    'AIza',
  ]),
  ...maker(
    'https://blog.github.com/engineering/platform-security/behind-githubs-new-authentication-token-formats/',
    ['ghp_', 'gho_', 'ghu_', 'ghr_'],
  ),
  ...maker(
    'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github',
    ['ghs_', 'github_pat_'],
  ),
  ...maker('https://docs.gitlab.com/security/tokens/', [
    'glpat-',
    'gldt-',
    'glrt-',
    'glrtr-',
    'glcbt-',
    'glptt-',
    'glft-',
    'glimt-',
    'glagent-',
    'gloas-',
    'glsoat-',
    'glffct-',
    'gljsrt-',
    'glwt-',
    'glhcat-',
  ]),
  ...maker('https://docs.slack.dev/authentication/tokens', [
    'xoxb-',
    'xoxp-',
    'xapp-',
    'xwfp-',
    'xoxe.xapp-',
  ]),
  ...maker('https://docs.stripe.com/keys', [
    'sk_live_',
    'sk_test_',
    'rk_live_',
    'rk_test_',
    'sk_org_live_',
    'sk_org_test_',
  ]),
  ...maker('https://docs.stripe.com/webhooks', ['whsec_']),
  ...maker('https://huggingface.co/docs/hub/security-tokens', ['hf_'], {
    needsDigit: true,
  }),
  ...maker('https://developers.notion.com/page/changelog', ['ntn_']),
  ...maker('https://developer.hashicorp.com/vault/docs/concepts/tokens', [
    'hvs.',
    'hvb.',
  ]),
  ...maker('https://supabase.com/docs/guides/api/api-keys', ['sb_secret_']),
  ...others([
    'dop_v1_',
    'shpat_',
    'shpss_',
    'PMAK-',
    'ATATT3',
    'lin_api_',
    'ABSK',
  ]),
];

// Made to stand in a web page that everybody can read.
export const PUBLIC_STARTS = maker('https://docs.stripe.com/keys', [
  'pk_live_',
  'pk_test_',
]);

// A private key starts with this line. It ends at the line with END and the same words.
export const PRIVATE_KEY = {
  form: /-{5}BEGIN ((?:[A-Z0-9]+ ){0,4}PRIVATE KEY(?: BLOCK)?)-{5}/g,
  by: 'maker',
  address: 'https://www.rfc-editor.org/rfc/rfc7468.html',
};

// Addresses with their secret in the path, without a name in front of it.
export const SECRET_PATHS = [
  {
    form: /^https?:\/\/[\w-]+\.webhook\.office\.com\/webhookb2\/./i,
    by: 'maker',
    address:
      'https://learn.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/how-to/add-incoming-webhook',
  },
  {
    form: /^https?:\/\/hooks\.slack(?:-gov)?\.com\/(?:services|workflows|triggers)\/./i,
    by: 'maker',
    address:
      'https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks',
  },
  {
    form: /^https?:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/./i,
    by: 'maker',
    address: 'https://docs.discord.com/developers/resources/webhook',
  },
];

// The start is an ordinary word or a name too, so these need their whole form.
export const KEY_FORMS = [
  {
    form: /(?<![A-Za-z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9])/g,
    by: 'maker',
    address:
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html',
  },
  {
    form: /(?<![A-Za-z0-9])(?:SK|AC)[0-9a-f]{32}(?![A-Za-z0-9])/g,
    by: 'maker',
    address: 'https://www.twilio.com/docs/glossary/what-is-a-sid',
  },
  {
    form: /(?<![A-Za-z0-9])SG\.[\w-]{16,64}\.[\w-]{16,128}/g,
    by: 'others',
    address:
      'https://www.twilio.com/docs/sendgrid/ui/account-and-settings/api-keys',
  },
  {
    form: /(?<![A-Za-z0-9])npm_[A-Za-z0-9]{36,255}(?![A-Za-z0-9])/g,
    by: 'maker',
    address:
      'https://blog.github.com/changelog/2021-09-23-npm-has-a-new-access-token-format/',
  },
  {
    form: /(?<![A-Za-z0-9])pypi-[\w-]{85,512}/g,
    by: 'maker',
    address: 'https://docs.pypi.org/api/secrets/',
  },
  {
    form: /(?<![A-Za-z0-9])secret_[A-Za-z0-9]{40,64}(?![A-Za-z0-9])/g,
    by: 'maker',
    address: 'https://developers.notion.com/page/changelog',
  },
  {
    form: /(?<!\d)\d{8,10}:[\w-]{35}(?![\w-])/g,
    by: 'maker',
    address: 'https://core.telegram.org/bots/features',
  },
  {
    form: /(?<=AccountKey=)[A-Za-z0-9+/]{86}==/g,
    by: 'maker',
    address:
      'https://learn.microsoft.com/en-us/purview/sit-defn-azure-storage-account-key',
  },
  {
    form: /(?<![A-Za-z0-9])dapi[0-9a-f]{32}(?:-\d)?(?![A-Za-z0-9])/g,
    by: 'others',
    address: 'https://docs.databricks.com/aws/en/dev-tools/auth/pat',
  },
  {
    form: /(?<![A-Za-z0-9])pat[A-Za-z0-9]{14}\.[0-9a-f]{64}/g,
    by: 'others',
    address: 'https://github.com/gitleaks/gitleaks',
  },
  {
    // A JSON Web Token.
    form: /(?<![A-Za-z0-9])eyJ[\w-]{8,4096}\.[\w-]{8,8192}(?:\.[\w-]{0,4096})?/g,
    by: 'maker',
    address: 'https://www.rfc-editor.org/rfc/rfc7519.html',
  },
];
