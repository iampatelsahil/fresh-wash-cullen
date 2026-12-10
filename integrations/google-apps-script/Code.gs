/**
 * FreshWash Washateria – employment applications (Google Apps Script).
 * Runs in the owner's Google account (cullenswift101@gmail.com). It:
 *   - saves each application as one row in the private Google Sheet "FreshWash Job Applications",
 *   - saves the applicant photo in the private Drive folder "FreshWash Job Application Photos",
 *   - sends the owner ONE summary email a day (about 7 PM), only on days with new applications
 *     (names, phone, availability and links; no birth date or background answers),
 *   - once a month, deletes applications and photos older than 3 years.
 * Only the website's server knows the secret key, so nobody else can post to it.
 *
 * Setup: paste this file at script.google.com, run setup() once, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the Web app URL and the secret key from the setup log.
 */

const NOTIFY_EMAIL = 'cullenswift101@gmail.com';
const KEEP_YEARS = 3;
const FIRST_COLUMNS = ['Submitted', 'Reference', 'Name', 'Status', 'Photo'];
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
  if (!props.getProperty('APPLY_SECRET')) props.setProperty('APPLY_SECRET', Utilities.getUuid() + Utilities.getUuid().slice(0, 8));
  if (!props.getProperty('LAST_SUMMARY')) props.setProperty('LAST_SUMMARY', String(Date.now()));
  const handlers = ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction());
  if (handlers.indexOf('deleteOldApplications') === -1) ScriptApp.newTrigger('deleteOldApplications').timeBased().onMonthDay(1).atHour(3).create();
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

    const sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('Applications');
    const header = ensureColumns(sheet, data.row.map((pair) => pair[0]));
    const record = { Submitted: new Date(), Reference: data.ref, Name: data.name, Status: 'New', Photo: file.getUrl() };
    data.row.forEach((pair) => (record[pair[0]] = pair[1]));
    // Text is stored as plain text (leading apostrophe), so phone numbers stay intact and no answer can run as a formula.
    const cell = (val) => (typeof val === 'string' && val !== '' ? "'" + val : val);
    sheet.appendRow(header.map((col) => (col === 'Photo' ? record.Photo : col in record ? cell(record[col]) : '')));
    return json({ ok: true, ref: data.ref });
  } finally {
    lock.releaseLock();
  }
}

// Runs daily at about SUMMARY_HOUR: one email listing everyone who applied since the last summary. No email if nobody did.
function sendDailySummary() {
  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('Applications');
  const since = Number(props.getProperty('LAST_SUMMARY') || 0);
  const now = Date.now();
  const values = sheet.getDataRange().getValues();
  const h = values[0];
  const get = (r, name) => (h.indexOf(name) === -1 ? '' : r[h.indexOf(name)]);
  const fresh = [];
  for (let i = 1; i < values.length; i++) {
    const t = values[i][0] instanceof Date ? values[i][0].getTime() : 0;
    if (t > since && t <= now) fresh.push({ r: values[i], row: i + 1 });
  }
  props.setProperty('LAST_SUMMARY', String(now));
  if (!fresh.length) return;
  const base = sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId() + '&range=A';
  const cells = (list) => list.map((c) => '<td style="padding:6px 10px;border-bottom:1px solid #eee">' + c + '</td>').join('');
  const rows = fresh.map(({ r, row }) =>
    '<tr>' + cells([
      '<a href="' + base + row + '">' + esc(get(r, 'Name')) + '</a>',
      esc(get(r, 'Phone number')),
      esc(get(r, 'Date available for employment')),
      esc(get(r, 'Total hours available per week')),
      esc(get(r, 'Do you have a reliable vehicle for transportation to and from work?')),
      '<a href="' + esc(get(r, 'Photo')) + '">Photo</a>',
    ]) + '</tr>').join('');
  const head = '<tr>' + ['Name', 'Phone', 'Available from', 'Hours/week', 'Vehicle', ''].map((x) => '<th align="left" style="padding:6px 10px">' + x + '</th>').join('') + '</tr>';
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'FreshWash: ' + fresh.length + ' new job application' + (fresh.length > 1 ? 's' : '') + ' today',
    htmlBody: '<p>New Washateria Attendant applications from freshwashcullen.com/apply:</p><table style="border-collapse:collapse">' + head + rows + '</table>' +
      '<p><a href="' + sheet.getParent().getUrl() + '">Open all applications</a></p><p style="color:#666">Links open only when signed in as the owner.</p>',
  });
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

// Runs monthly: removes applications (and their photos) submitted more than KEEP_YEARS ago.
function deleteOldApplications() {
  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('Applications');
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - KEEP_YEARS);
  const values = sheet.getDataRange().getValues();
  const photoCol = values[0].indexOf('Photo');
  for (let r = values.length - 1; r >= 1; r--) {
    if (values[r][0] instanceof Date && values[r][0] < cutoff) {
      const id = String(values[r][photoCol]).match(/[-\w]{25,}/);
      if (id) try { DriveApp.getFileById(id[0]).setTrashed(true); } catch (err) {}
      sheet.deleteRow(r + 1);
    }
  }
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
