/**
 * FreshWash Washateria – employment applications (Google Apps Script).
 * Runs in the owner's Google account (cullenswift101@gmail.com). It:
 *   - saves each application as one row in the private Google Sheet "FreshWash Job Applications",
 *   - saves the applicant photo in the private Drive folder "FreshWash Job Application Photos",
 *   - makes a filled-in application PDF (answers + photo) in the private Drive folder
 *     "FreshWash Job Application PDFs" and links it in the row's "Application PDF" column,
 *   - keeps the invite-only gas station applications on their own tab, "Gas Station Applications",
 *   - sends the owner ONE summary email a day (about 7 PM), only on days with new applications
 *     (names, phone, availability and links; no birth date or background answers),
 *   - keeps every application until the owner deletes it (no automatic deletion).
 * Only the website's server knows the secret key, so nobody else can post to it.
 *
 * Setup: paste this file at script.google.com, run setup() once, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the Web app URL and the secret key from the setup log.
 */

const NOTIFY_EMAIL = 'cullenswift101@gmail.com';
const FIRST_COLUMNS = ['Submitted', 'Reference', 'Name', 'Status', 'Photo', 'Application PDF'];
const LINK_COLUMNS = ['Photo', 'Application PDF'];
const SHEETS = ['Applications', 'Gas Station Applications']; // one tab per job application form
const STATUS_OPTIONS = ['New', 'Contacted', 'Interviewed', 'Hired', 'Not a fit'];
const SUMMARY_HOUR = 19; // 7 PM in the script's time zone (File > Project settings)
const OFFICE_COLUMNS = ['Interviewer 1', 'Interviewer 1 guide results', 'Interviewer 1 date', 'Interviewer 2', 'Interviewer 2 guide results', 'Interviewer 2 date', 'Notes'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  let sheetId = props.getProperty('SHEET_ID');
  if (!sheetId) {
    const ss = SpreadsheetApp.create('FreshWash Job Applications');
    const sheet = ss.getSheets()[0].setName('Applications');
    sheet.getRange(1, 1, 1, FIRST_COLUMNS.length).setValues([FIRST_COLUMNS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange('D2:D').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPTIONS, true).build());
    sheetId = ss.getId();
    props.setProperty('SHEET_ID', sheetId);
  }
  if (!props.getProperty('FOLDER_ID')) props.setProperty('FOLDER_ID', DriveApp.createFolder('FreshWash Job Application Photos').getId());
  pdfFolder();
  if (!props.getProperty('APPLY_SECRET')) props.setProperty('APPLY_SECRET', Utilities.getUuid() + Utilities.getUuid().slice(0, 8));
  if (!props.getProperty('LAST_SUMMARY')) props.setProperty('LAST_SUMMARY', String(Date.now()));
  const handlers = ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction());
  if (handlers.indexOf('sendDailySummary') === -1) ScriptApp.newTrigger('sendDailySummary').timeBased().everyDays(1).atHour(SUMMARY_HOUR).create();
  MailApp.getRemainingDailyQuota(); // asks for email permission during setup, not on the first application
  Logger.log('Sheet: ' + SpreadsheetApp.openById(sheetId).getUrl());
  Logger.log('APPLY_SCRIPT_SECRET (copy into Vercel): ' + props.getProperty('APPLY_SECRET'));
}

function doGet() {
  return json({ ok: true, service: 'FreshWash applications' });
}

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'bad request' });
  }
  if (!data || data.secret !== props.getProperty('APPLY_SECRET')) return json({ ok: false, error: 'unauthorized' });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    const ext = data.photo.mime === 'image/png' ? 'png' : 'jpg';
    const blob = Utilities.newBlob(Utilities.base64Decode(data.photo.base64), data.photo.mime, data.ref + ' - ' + data.name + '.' + ext);
    const file = folder.createFile(blob); // private: only the owner can open it

    const sheet = applicationsSheet(data.sheet);
    const header = ensureColumns(sheet, data.row.map((pair) => pair[0]));
    const submitted = new Date();
    const record = { Submitted: submitted, Reference: data.ref, Name: data.name, Status: 'New', Photo: file.getUrl() };
    data.row.forEach((pair) => (record[pair[0]] = pair[1]));
    // A PDF problem must never lose the application: the row is saved either way.
    try {
      record['Application PDF'] = makeApplicationPdf(data.ref, data.name, submitted, data.row, data.photo.mime, data.photo.base64, { subtitle: data.pdfSubtitle, notices: data.notices }).getUrl();
    } catch (err) {
      record['Application PDF'] = 'PDF not made: ' + err.message;
    }
    // Text is stored as plain text (leading apostrophe), so phone numbers stay intact and no answer can run as a formula.
    const cell = (val) => (typeof val === 'string' && val !== '' ? "'" + val : val);
    sheet.appendRow(header.map((col) => (LINK_COLUMNS.indexOf(col) !== -1 ? record[col] || '' : col in record ? cell(record[col]) : '')));
    return json({ ok: true, ref: data.ref });
  } finally {
    lock.releaseLock();
  }
}

// Runs daily at about SUMMARY_HOUR: one email listing everyone who applied since the last summary, on every tab. No email if nobody did.
function sendDailySummary() {
  const props = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  const since = Number(props.getProperty('LAST_SUMMARY') || 0);
  const now = Date.now();
  const fresh = [];
  SHEETS.forEach((name) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    const values = sheet.getDataRange().getValues();
    const h = values[0];
    const get = (r, col) => (h.indexOf(col) === -1 ? '' : r[h.indexOf(col)]);
    const base = ss.getUrl() + '#gid=' + sheet.getSheetId() + '&range=A';
    for (let i = 1; i < values.length; i++) {
      const t = values[i][0] instanceof Date ? values[i][0].getTime() : 0;
      if (t > since && t <= now) fresh.push({ r: values[i], get: get, link: base + (i + 1) });
    }
  });
  props.setProperty('LAST_SUMMARY', String(now));
  if (!fresh.length) return;
  const cells = (list) => list.map((c) => '<td style="padding:6px 10px;border-bottom:1px solid #eee">' + c + '</td>').join('');
  const rows = fresh.map(({ r, get, link }) =>
    '<tr>' + cells([
      esc(get(r, 'Position')),
      '<a href="' + link + '">' + esc(get(r, 'Name')) + '</a>',
      esc(get(r, 'Phone number')),
      esc(get(r, 'Date available for employment')),
      esc(get(r, 'Total hours available per week')),
      esc(get(r, 'Do you have a reliable vehicle for transportation to and from work?')),
      '<a href="' + esc(get(r, 'Photo')) + '">Photo</a>',
      /^https:/.test(get(r, 'Application PDF')) ? '<a href="' + esc(get(r, 'Application PDF')) + '">Application PDF</a>' : '',
    ]) + '</tr>').join('');
  const head = '<tr>' + ['Job', 'Name', 'Phone', 'Available from', 'Hours/week', 'Vehicle', '', ''].map((x) => '<th align="left" style="padding:6px 10px">' + x + '</th>').join('') + '</tr>';
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'FreshWash: ' + fresh.length + ' new job application' + (fresh.length > 1 ? 's' : '') + ' today',
    htmlBody: '<p>New job applications:</p><table style="border-collapse:collapse">' + head + rows + '</table>' +
      '<p><a href="' + ss.getUrl() + '">Open all applications</a></p><p style="color:#666">Links open only when signed in as the owner.</p>',
  });
}

// The tab for a form (unknown names fall back to "Applications"); a missing tab is created with the standard first columns.
function applicationsSheet(name) {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const tab = SHEETS.indexOf(name) !== -1 ? name : SHEETS[0];
  let sheet = ss.getSheetByName(tab);
  if (!sheet) {
    sheet = ss.insertSheet(tab);
    sheet.getRange(1, 1, 1, FIRST_COLUMNS.length).setValues([FIRST_COLUMNS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange('D2:D').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPTIONS, true).build());
  }
  return sheet;
}

// Adds any new columns (FIRST_COLUMNS, then the form's columns, then office-use columns) and returns the header.
function ensureColumns(sheet, formColumns) {
  const width = Math.max(sheet.getLastColumn(), 1);
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].filter(String);
  const wanted = FIRST_COLUMNS.concat(formColumns, OFFICE_COLUMNS);
  const missing = wanted.filter((c) => header.indexOf(c) === -1);
  if (missing.length) {
    sheet.getRange(1, header.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    return header.concat(missing);
  }
  return header;
}

// ---------- Filled-in application PDF ----------

const PDF_SECTIONS = [
  ['Personal', 'Position'],
  ['Availability', 'What led you to contact us for employment?'],
  ['Education', 'High school name and location'],
  ['Work history', 'Have you worked for Swift or Mr. Express?'],
  ['Work history', 'Have you ever worked before?'],
  ['Miscellaneous', 'Have you previously worked for us?'],
  ['Applicant signature', 'I have read and agree to the statements above.'],
];
const PDF_NOTICES = [
  'FreshWash Washateria promotes a drug-free work environment.',
  'We hire only people who are authorized to work in the United States.',
  'The law prohibits discrimination because of race, color, religion, sex, age, national origin, or a disability which may be reasonably accommodated.',
  'I certify that to the best of my knowledge and belief, the statements made by me in this application are correct and complete without omission of any kind. I understand that any false information I give when applying for employment, whether in this application or otherwise, will cause termination of my employment, regardless of when discovered. You are hereby authorized to investigate all statements made in this application, except for any information about disability and medical conditions or treatment, which is prohibited by the Americans with Disabilities Act.',
  'I further agree that I do not have an employment contract and that my employment can be terminated or modified with or without notice or cause at any time by the company or me.',
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function pdfFolder() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('PDF_FOLDER_ID');
  if (!id) {
    id = DriveApp.createFolder('FreshWash Job Application PDFs').getId();
    props.setProperty('PDF_FOLDER_ID', id);
  }
  return DriveApp.getFolderById(id);
}

// pairs: [[question, answer], ...] in form order. Saves a private PDF in the PDFs folder and returns the file.
// opts.subtitle: line under the title (default: the washateria and its address); opts.notices: the statements the applicant signed.
function makeApplicationPdf(ref, name, submitted, pairs, photoMime, photoBase64, opts) {
  const html = applicationHtml(ref, name, submitted, pairs, photoMime, photoBase64, opts || {});
  const pdf = Utilities.newBlob(html, 'text/html', 'application.html').getAs('application/pdf').setName(ref + ' - ' + name + ' - Application.pdf');
  return pdfFolder().createFile(pdf);
}

function applicationHtml(ref, name, submitted, pairs, photoMime, photoBase64, opts) {
  opts = opts || {};
  const subtitle = opts.subtitle || 'FreshWash Washateria \u00b7 14450 Old Chocolate Bayou Rd Suite A, Houston, TX 77048';
  const notices = opts.notices && opts.notices.length ? opts.notices : PDF_NOTICES;
  const tz = Session.getScriptTimeZone();
  const when = submitted instanceof Date ? Utilities.formatDate(submitted, tz, 'MMMM d, yyyy, h:mm a') : String(submitted || '');
  const val = (v) => (v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v == null ? '' : v).replace(/^'/, ''));
  const blue = '#0070b5';
  const td = 'style="border:1px solid #c9d6e3;padding:4px 6px;font-size:9.5pt;vertical-align:top"';
  const qa = (q, a) => '<tr><td ' + td + ' width="48%"><font color="#444444">' + esc(q) + '</font></td><td ' + td + '><b>' + esc(val(a)).replace(/\n/g, '<br>') + '</b></td></tr>';
  const table = (inner) => '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:6px">' + inner + '</table>';
  const heading = (t) => '<p style="margin:12px 0 4px 0;font-size:11pt;color:' + blue + '"><b>' + esc(t.toUpperCase()) + '</b></p>';

  // Split the answers into the paper form's sections.
  const sections = [];
  pairs.forEach((pair) => {
    const start = PDF_SECTIONS.filter((s) => s[1] === pair[0])[0];
    const last = sections[sections.length - 1];
    if (!last || (start && start[0] !== last.title)) sections.push({ title: start ? start[0] : 'Application', pairs: [] });
    sections[sections.length - 1].pairs.push(pair);
  });

  let body = '';
  sections.forEach((sec) => {
    body += heading(sec.title);
    if (sec.title === 'Applicant signature') body += notices.map((n) => '<p style="font-size:8.5pt;margin:0 0 4px 0">' + esc(n) + '</p>').join('');
    let rows = '';
    const jobs = {};
    const dayCells = [];
    sec.pairs.forEach((pair) => {
      const job = /^Job (\d+): (.*)$/.exec(pair[0]);
      const day = /^Available (\w+)$/.exec(pair[0]);
      if (job) (jobs[job[1]] = jobs[job[1]] || []).push([job[2], pair[1]]);
      else if (day && DAYS.indexOf(day[1]) !== -1) dayCells.push([day[1], pair[1]]);
      else rows += qa(pair[0], pair[1]);
    });
    if (dayCells.length) {
      rows += '<tr><td ' + td + ' colspan="2"><font color="#444444">Hours available</font><br>' + table(
        '<tr>' + dayCells.map((d) => '<td ' + td + ' align="center"><b>' + esc(d[0].slice(0, 3)) + '</b></td>').join('') + '</tr>' +
        '<tr>' + dayCells.map((d) => '<td ' + td + ' align="center">' + esc(val(d[1])) + '</td>').join('') + '</tr>') + '</td></tr>';
    }
    // "Have you ever worked before?" stays on top; each filled job gets its own box.
    const first = rows;
    rows = '';
    let jobHtml = '';
    Object.keys(jobs).sort().forEach((n) => {
      if (!jobs[n].some((p) => val(p[1]) !== '')) return;
      jobHtml += '<p style="margin:6px 0 2px 0;font-size:10pt"><b>Job ' + n + '</b></p>' + table(jobs[n].map((p) => qa(p[0], p[1])).join(''));
    });
    if (sec.title === 'Work history') {
      const lines = first.split('</tr>').filter(String).map((r) => r + '</tr>');
      body += table(lines.slice(0, 1).join('')) + jobHtml + (lines.length > 1 ? table(lines.slice(1).join('')) : '');
    } else {
      body += table(first) + jobHtml;
    }
  });

  const photo = photoBase64 ? '<img src="data:' + (photoMime || 'image/jpeg') + ';base64,' + photoBase64 + '" width="130" style="border:1px solid #c9d6e3">' : '';
  const top = '<table width="100%" cellspacing="0" cellpadding="0"><tr>' +
    '<td style="vertical-align:top">' +
    '<p style="margin:0;font-size:18pt;color:' + blue + '"><b>Employment Application</b></p>' +
    '<p style="margin:2px 0 10px 0;font-size:11pt">' + esc(subtitle) + '</p>' +
    '<p style="margin:0;font-size:13pt"><b>' + esc(name) + '</b></p>' +
    '<p style="margin:2px 0 0 0;font-size:9.5pt">Reference: <b>' + esc(ref) + '</b><br>Submitted online: ' + esc(when) + '<br>freshwashcullen.com/apply</p>' +
    '</td><td width="140" align="right" style="vertical-align:top">' + photo + '</td></tr></table>';
  const office = heading('Company use only') + table(
    ['Interviewer 1', 'Interviewer 2'].map((w) => '<tr><td ' + td + ' width="34%">' + w + ':</td><td ' + td + ' width="40%">Interviewer guide results:</td><td ' + td + '>Date:</td></tr>').join(''));

  return '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;color:#111111">' +
    top + body + office + '<p style="font-size:8pt;color:#666666">Confidential applicant information. Store securely; share only with people involved in hiring.</p></body></html>';
}

// Run once from the editor to make PDFs for applications saved before this feature (rows with an empty "Application PDF").
function makeMissingPdfs() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  let made = 0;
  SHEETS.forEach((tab) => {
  const sheet = ss.getSheetByName(tab);
  if (!sheet) return;
  const header = ensureColumns(sheet, []);
  const values = sheet.getDataRange().getValues();
  const col = (n) => header.indexOf(n);
  const skip = FIRST_COLUMNS.concat(OFFICE_COLUMNS);
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r[col('Reference')] || /^https:/.test(String(r[col('Application PDF')]))) continue;
    const pairs = header.map((h, j) => [h, r[j]]).filter((p) => p[0] && skip.indexOf(p[0]) === -1);
    let mime = '', b64 = '';
    const m = /\/d\/([\w-]+)/.exec(String(r[col('Photo')]));
    if (m) {
      try {
        const b = DriveApp.getFileById(m[1]).getBlob();
        mime = b.getContentType();
        b64 = Utilities.base64Encode(b.getBytes());
      } catch (err) {}
    }
    const opts = tab === 'Gas Station Applications'
      ? { subtitle: 'Gas station \u00b7 ' + String(r[col('Position')] || ''), notices: ['We promote a drug-free work environment.'].concat(PDF_NOTICES.slice(1)) }
      : {};
    const file = makeApplicationPdf(String(r[col('Reference')]), String(r[col('Name')]), r[col('Submitted')], pairs, mime, b64, opts);
    sheet.getRange(i + 1, col('Application PDF') + 1).setValue(file.getUrl());
    made++;
  }
  });
  Logger.log('PDFs made: ' + made);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
