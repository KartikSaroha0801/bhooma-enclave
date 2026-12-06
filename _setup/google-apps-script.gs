/**
 * Bhooma Enclave — enquiry form backend (Google Apps Script)
 * ----------------------------------------------------------
 * Every website enquiry is:
 *   1. appended as a row in the "Leads" tab of the Google Sheet this script is bound to
 *   2. emailed to NOTIFY_EMAILS
 *
 * Setup (5 minutes, free) — see README.md → "Form submissions":
 *   Google Sheet → Extensions → Apps Script → paste this file → Deploy → New deployment
 *   → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy
 *   → copy the /exec URL into assets/js/config.js → FORM_ENDPOINT.
 *
 * This folder starts with "_" so GitHub Pages (Jekyll) does not publish it.
 */

const NOTIFY_EMAILS = 'care@bhoomaenclave.in';      // comma-separate to add more people
const SHEET_NAME = 'Leads';
const HEADERS = [
  'Received at', 'Form', 'Name', 'Phone', 'Email', 'Plot size', 'Preferred visit date', 'Message',
  'Page', 'UTM source', 'UTM medium', 'UTM campaign', 'UTM term', 'UTM content', 'gclid', 'fbclid',
  'Landing page', 'First referrer', 'Status', 'Notes'
];
const FIELDS = [
  'form_type', 'name', 'phone', 'email', 'plot_size', 'visit_date', 'message',
  'page', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid',
  'landing_page', 'first_referrer'
];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: real people never fill the hidden "website" field
  if (p.website) return json_({ ok: true });

  // Minimal server-side validation
  const phone = String(p.phone || '').replace(/[^\d+]/g, '');
  if (!p.name || phone.replace(/\D/g, '').length < 10) return json_({ ok: false, error: 'invalid' });

  // Simple flood protection: the same phone number at most once per 2 minutes
  const cache = CacheService.getScriptCache();
  const key = 'lead_' + phone + '_' + (p.form_type || '');
  if (cache.get(key)) return json_({ ok: true, duplicate: true });
  cache.put(key, '1', 120);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#f1e8d8');
      sheet.setFrozenRows(1);
    }
    const row = [new Date()].concat(FIELDS.map(function (f) { return clean_(p[f]); }), ['New', '']);
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }

  try {
    notify_(p);
  } catch (err) {
    console.error('Email failed: ' + err); // the lead is already saved in the sheet
  }
  return json_({ ok: true });
}

// Lets you open the /exec URL in a browser to check the deployment is live
function doGet() {
  return json_({ ok: true, service: 'Bhooma Enclave enquiries' });
}

function notify_(p) {
  const rows = [
    ['Form', p.form_type], ['Name', p.name], ['Phone', p.phone], ['Email', p.email],
    ['Plot size', p.plot_size], ['Preferred visit date', p.visit_date], ['Message', p.message],
    ['Source', [p.utm_source, p.utm_medium, p.utm_campaign].filter(String).join(' / ') || p.first_referrer],
    ['Page', p.page]
  ].filter(function (r) { return r[1]; });

  const html =
    '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">' +
    '<h2 style="color:#a8742f;margin:0 0 12px">New website enquiry</h2>' +
    '<table cellpadding="6" style="border-collapse:collapse">' +
    rows.map(function (r) {
      return '<tr><td style="color:#777;border-bottom:1px solid #eee">' + esc_(r[0]) +
        '</td><td style="border-bottom:1px solid #eee"><b>' + esc_(r[1]) + '</b></td></tr>';
    }).join('') +
    '</table>' +
    '<p style="margin-top:16px"><a href="tel:' + esc_(p.phone) + '">Call now</a> · ' +
    '<a href="https://wa.me/' + String(p.phone || '').replace(/\D/g, '') + '">WhatsApp</a> · ' +
    '<a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '">Open lead sheet</a></p></div>';

  const opts = { to: NOTIFY_EMAILS, subject: 'New enquiry: ' + p.name + ' (' + p.phone + ') — ' + (p.form_type || 'Website'), htmlBody: html, name: 'Bhooma Enclave Website' };
  if (p.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) opts.replyTo = p.email;
  MailApp.sendEmail(opts);
}

// Neutralise spreadsheet formulas (=, +, -, @) and trim long input
function clean_(v) {
  let s = String(v == null ? '' : v).slice(0, 2000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to grant permissions and send yourself a test email. */
function testSetup() {
  doPost({ parameter: { form_type: 'Test', name: 'Test Lead', phone: '+91 9999999999', message: 'Setup test' } });
}
