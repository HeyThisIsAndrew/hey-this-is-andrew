/**
 * Email-client-hardened HTML box generator for the shared newsletter engine.
 *
 * Uses table-based layout, inline styles, Outlook ghost tables, dark-mode safe
 * contrast, and zero external dependencies so any site can generate Kit email
 * templates and pre-rendered /dispatch.json story boxes with its own theme.
 */

export const ISSUE_MARKER_TOKEN = '%%DISPATCH_ISSUE_MARKER%%';
export const EDITOR_NOTE_TOKEN = '%%DISPATCH_EDITOR_NOTE%%';

export const DEFAULT_NEWSLETTER_THEME = {
  brandName: 'CREATOR',
  newsletterName: 'Weekly Dispatch',
  siteUrl: 'https://example.com',
  bg: '#040405',
  surface: '#111216',
  border: '#262830',
  ink: '#ffffff',
  muted: '#a3a3a3',
  accent: '#ffffff',
  accentText: '#040405',
  kickerLabel: 'This week',
  latestKicker: 'The dispatch',
  latestHeading: 'Latest updates',
  alsoHeading: 'Also this week',
  editorNoteLabel: 'From the editor',
  managePrefsUrl: '',
  footerLine: 'You are receiving this because you subscribed.',
};

const FONT_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_CONDENSED = "'Barlow Condensed', 'Oswald', 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif";
const FONT_MONO = "'JetBrains Mono', 'SF Mono', Menlo, Consolas, 'Courier New', monospace";

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mergeTheme(theme) {
  return { ...DEFAULT_NEWSLETTER_THEME, ...(theme && typeof theme === 'object' ? theme : {}) };
}

function safeUrl(value) {
  const s = String(value ?? '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function sectionHeaderHtml(kicker, heading, t, paddingTop = 8) {
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `  <tr>`,
    `    <td align="left" style="padding:${paddingTop}px 0 20px 0; text-align:left;">`,
    kicker
      ? `      <p style="margin:0 0 8px 0; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.14em; text-transform:uppercase; color:${t.muted};">${escapeHtml(kicker)}</p>`
      : '',
    `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `        <tr>`,
    `          <td style="white-space:nowrap; border-left:3px solid ${t.accent}; padding:0 14px 0 12px;">`,
    `            <h2 style="margin:0; font-family:${FONT_CONDENSED}; font-size:28px; line-height:30px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase; color:${t.ink};">${escapeHtml(heading)}</h2>`,
    `          </td>`,
    `          <td width="100%" style="width:100%;">`,
    `            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;"><tr><td height="1" bgcolor="${t.border}" style="height:1px; line-height:1px; font-size:0; background-color:${t.border};">&nbsp;</td></tr></table>`,
    `          </td>`,
    `        </tr>`,
    `      </table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].filter(Boolean).join('\n');
}

export function renderIssueMarkerHtml(theme) {
  const t = mergeTheme(theme);
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `  <tr>`,
    `    <td align="center" style="padding:0 0 24px 0; text-align:center;">`,
    `      <p style="margin:0; font-family:${FONT_MONO}; font-size:12px; line-height:18px; font-weight:700; letter-spacing:0.22em; text-transform:uppercase; color:${t.muted};">${ISSUE_MARKER_TOKEN}</p>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].join('\n');
}

export function renderEditorNoteHtml(theme) {
  const t = mergeTheme(theme);
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${t.surface}" style="width:100%; background-color:${t.surface}; border:1px solid ${t.border}; border-left:3px solid ${t.accent};">`,
    `  <tr>`,
    `    <td style="padding:18px 22px;">`,
    `      <p style="margin:0 0 8px 0; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.18em; text-transform:uppercase; color:${t.muted};">${escapeHtml(t.editorNoteLabel)}</p>`,
    `      <p style="margin:0; font-family:${FONT_SANS}; font-size:16px; line-height:26px; color:${t.ink};">${EDITOR_NOTE_TOKEN}</p>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
    `<div style="height:28px; line-height:28px; font-size:0;">&nbsp;</div>`,
  ].join('\n');
}

export function renderLatestHeadingHtml(theme) {
  const t = mergeTheme(theme);
  return sectionHeaderHtml(t.latestKicker, t.latestHeading, t, 44);
}

export function renderAlsoHeadingHtml(theme) {
  const t = mergeTheme(theme);
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `  <tr>`,
    `    <td align="left" style="padding:32px 0 10px 0; text-align:left; border-bottom:1px solid ${t.border};">`,
    `      <h2 style="margin:0; font-family:${FONT_CONDENSED}; font-size:18px; line-height:22px; font-weight:700; letter-spacing:0.08em; border-left:3px solid ${t.accent}; padding-left:10px; text-transform:uppercase; color:${t.ink};">${escapeHtml(t.alsoHeading)}</h2>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].join('\n');
}

function categoryLabel(item) {
  const parts = Array.isArray(item.categories) ? item.categories.filter(Boolean) : [];
  if (!parts.length) return item.kind === 'video' ? 'Video' : 'Article';
  return parts.slice(0, 2).join(' | ');
}

function ctaLabel(item) {
  if (item.kind === 'video' || (item.categories ?? []).includes('Video') || (item.categories ?? []).includes('Short')) {
    return 'Watch now';
  }
  if ((item.categories ?? []).includes('Upcoming')) return 'Event details';
  return 'Read the story';
}

/**
 * Renders FEATURED, LATEST, and ALSO story HTML boxes plus honest missing-copy
 * flags. Never invents a subtitle or blurb when the author has not written one.
 */
export function renderStoryBoxes(item, theme) {
  const t = mergeTheme(theme);
  const url = escapeHtml(safeUrl(item.link) || '#');
  const title = escapeHtml(item.title ?? '');
  const img = safeUrl(item.imageUrl);
  const cat = escapeHtml(categoryLabel(item));
  const cta = escapeHtml(ctaLabel(item));

  const subtitle = String(item.subtitle ?? item.summary ?? '').replace(/\s+/g, ' ').trim();
  const blurb = String(item.blurb ?? item.summary ?? '').replace(/\s+/g, ' ').trim();
  const missing = [];
  if (!subtitle) missing.push('subtitle');
  if (!blurb) missing.push('blurb');

  const featuredHeader = sectionHeaderHtml(t.kickerLabel, 'Featured', t, 8);
  const featuredHtml = [
    featuredHeader,
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${t.surface}" style="width:100%; background-color:${t.surface}; border:1px solid ${t.border};">`,
    img
      ? [
          `  <tr>`,
          `    <td style="padding:0; font-size:0; line-height:0;">`,
          `      <a href="${url}" style="display:block; text-decoration:none;">`,
          `        <img src="${escapeHtml(img)}" width="550" height="309" alt="${title}" style="display:block; width:100%; max-width:550px; height:auto; border:0; outline:none; background-color:${t.bg}; color:${t.muted}; font-family:${FONT_SANS}; font-size:14px; line-height:20px;">`,
          `      </a>`,
          `    </td>`,
          `  </tr>`,
          `  <tr><td height="2" bgcolor="${t.accent}" style="height:2px; line-height:2px; font-size:0; background-color:${t.accent};">&nbsp;</td></tr>`,
        ].join('\n')
      : '',
    `  <tr>`,
    `    <td style="padding:26px 28px 30px 28px;">`,
    `      <p style="margin:0 0 12px 0; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.18em; text-transform:uppercase; color:${t.muted};">${cat}</p>`,
    `      <h3 style="margin:0 0 14px 0; font-family:${FONT_CONDENSED}; font-size:28px; line-height:33px; font-weight:700; letter-spacing:0.01em; text-transform:uppercase; color:${t.ink};"><a href="${url}" style="color:${t.ink}; text-decoration:none;">${title}</a></h3>`,
    subtitle
      ? `      <p style="margin:0 0 18px 0; font-family:${FONT_SANS}; font-size:16px; line-height:26px; color:${t.muted};">${escapeHtml(subtitle)}</p>`
      : '',
    `      <table role="presentation" cellspacing="0" cellpadding="0" border="0">`,
    `        <tr>`,
    `          <td bgcolor="${t.accent}" style="background-color:${t.accent}; border:1px solid ${t.accent};">`,
    `            <a href="${url}" style="display:inline-block; padding:13px 32px; font-family:${FONT_MONO}; font-size:12px; line-height:18px; font-weight:700; letter-spacing:0.16em; text-transform:uppercase; color:${t.accentText}; text-decoration:none; white-space:nowrap;">${cta}</a>`,
    `          </td>`,
    `        </tr>`,
    `      </table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].filter(Boolean).join('\n');

  const latestHtml = [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `  <tr>`,
    `    <td style="padding:0 0 16px 0;">`,
    `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${t.surface}" style="width:100%; background-color:${t.surface}; border:1px solid ${t.border};">`,
    `        <tr>`,
    `          <td style="padding:16px; font-size:0; vertical-align:middle;" valign="middle">`,
    img
      ? [
          `            <!--[if mso]><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td width="192" valign="middle"><![endif]-->`,
          `            <div style="display:inline-block; width:100%; max-width:192px; vertical-align:middle; padding:0 16px 8px 0; box-sizing:border-box;">`,
          `              <a href="${url}" style="display:block; text-decoration:none;"><img src="${escapeHtml(img)}" width="176" height="99" alt="${title}" style="display:block; width:100%; max-width:176px; height:auto; border:0; outline:none; background-color:${t.bg};"></a>`,
          `            </div>`,
          `            <!--[if mso]></td><td width="322" valign="middle"><![endif]-->`,
          `            <div style="display:inline-block; width:100%; max-width:322px; vertical-align:middle; text-align:left;">`,
        ].join('\n')
      : `            <div style="text-align:left;">`,
    `              <p style="margin:0 0 6px 0; font-family:${FONT_MONO}; font-size:10px; line-height:14px; font-weight:700; letter-spacing:0.18em; text-transform:uppercase; color:${t.muted};">${cat}</p>`,
    `              <p style="margin:0 0 6px 0; font-family:${FONT_SANS}; font-size:17px; line-height:23px; font-weight:700; color:${t.ink};"><a href="${url}" style="color:${t.ink}; text-decoration:none;">${title}</a></p>`,
    blurb
      ? `              <p style="margin:0 0 10px 0; font-family:${FONT_SANS}; font-size:14px; line-height:21px; color:${t.muted};">${escapeHtml(blurb)}</p>`
      : '',
    `              <a href="${url}" style="display:inline-block; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.14em; text-transform:uppercase; color:${t.ink}; text-decoration:none;">${cta} &rsaquo;</a>`,
    `            </div>`,
    img ? `            <!--[if mso]></td></tr></table><![endif]-->` : '',
    `          </td>`,
    `        </tr>`,
    `      </table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].filter(Boolean).join('\n');

  const alsoHtml = [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">`,
    `  <tr>`,
    `    <td style="padding:14px 0; border-bottom:1px solid ${t.border}; text-align:left;">`,
    `      <p style="margin:0 0 4px 0; font-family:${FONT_MONO}; font-size:10px; line-height:14px; font-weight:700; letter-spacing:0.18em; text-transform:uppercase; color:${t.muted};">${cat}</p>`,
    `      <p style="margin:0;"><a href="${url}" style="font-family:${FONT_SANS}; font-size:16px; line-height:22px; font-weight:700; color:${t.ink}; text-decoration:none;">${title}</a></p>`,
    `      <a href="${url}" style="display:inline-block; padding-top:8px; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.14em; text-transform:uppercase; color:${t.ink}; text-decoration:none;">${cta} &rsaquo;</a>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].join('\n');

  return {
    featuredHtml,
    latestHtml,
    alsoHtml,
    newsletter: { subtitle, blurb, missing },
  };
}

/**
 * Full outer Kit HTML email template containing `{{ message_content }}` and
 * `{{ unsubscribe_url }}`. Upload this once into Kit's email template editor.
 */
export function buildKitEmailTemplate(theme) {
  const t = mergeTheme(theme);
  const siteUrl = escapeHtml(t.siteUrl);
  const prefsLinkHtml = t.managePrefsUrl
    ? ` &nbsp;&middot;&nbsp; <a href="${escapeHtml(t.managePrefsUrl)}" style="color:${t.muted}; text-decoration:underline;">Manage topics</a>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${escapeHtml(t.newsletterName)}</title>
  <style>
    body { margin: 0; padding: 0; background-color: ${t.bg}; color: ${t.ink}; }
    a { color: ${t.ink}; }
    @media (max-width: 600px) {
      .dispatch-wrap { padding: 20px 12px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:${t.bg}; color:${t.ink}; font-family:${FONT_SANS};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${t.bg}" style="width:100%; background-color:${t.bg};">
    <tr>
      <td class="dispatch-wrap" align="center" style="padding:36px 16px;">
        <!--[if mso]><table role="presentation" width="550" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:550px;">
          <tr>
            <td align="center" style="padding:0 0 28px 0; border-bottom:1px solid ${t.border}; text-align:center;">
              <p style="margin:0 0 6px 0; font-family:${FONT_MONO}; font-size:11px; line-height:16px; font-weight:700; letter-spacing:0.22em; text-transform:uppercase; color:${t.muted};"><a href="${siteUrl}" style="color:${t.muted}; text-decoration:none;">${escapeHtml(t.brandName)}</a></p>
              <h1 style="margin:0; font-family:${FONT_CONDENSED}; font-size:32px; line-height:36px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; color:${t.ink};">${escapeHtml(t.newsletterName)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 0 36px 0;">
              {{ message_content }}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:24px 0 0 0; border-top:1px solid ${t.border}; text-align:center;">
              <p style="margin:0 0 10px 0; font-family:${FONT_SANS}; font-size:12px; line-height:19px; color:${t.muted};">${escapeHtml(t.footerLine)}</p>
              <p style="margin:0 0 10px 0; font-family:${FONT_MONO}; font-size:11px; line-height:18px; letter-spacing:0.08em; text-transform:uppercase; color:${t.muted};">
                <a href="${siteUrl}" style="color:${t.muted}; text-decoration:underline;">Visit site</a>${prefsLinkHtml} &nbsp;&middot;&nbsp; <a href="{{ unsubscribe_url }}" style="color:${t.muted}; text-decoration:underline;">Unsubscribe</a>
              </p>
              <p style="margin:0; font-family:${FONT_SANS}; font-size:11px; line-height:16px; color:${t.muted};">{{ address }}</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

/** Wraps a planned newsletter issue's HTML inside the full email template for browser preview. */
export function renderNewsletterPreviewDocument(plan, theme) {
  const shell = buildKitEmailTemplate(theme);
  return shell
    .replace('{{ message_content }}', plan?.content ?? '')
    .replace('{{ unsubscribe_url }}', '#unsubscribe-preview')
    .replace('{{ address }}', 'Mailing address inserted by Kit on send');
}
