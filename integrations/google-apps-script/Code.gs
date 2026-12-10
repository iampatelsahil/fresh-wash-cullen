/**
 * FreshWash Washateria – employment applications (Google Apps Script).
 * Runs in the owner's Google account (cullenswift101@gmail.com). It:
 *   - saves each application as one row in the private Google Sheet "FreshWash Job Applications",
 *   - saves the applicant photo in the private Drive folder "FreshWash Job Application Photos",
 *   - emails the owner a short notice with links (no birth date or background answers in the email),
 *   - once a month, deletes applications and photos older than 3 years.
 * Only the website's server knows the secret key, so nobody else can post to it.
 *
 * Setup: paste this file at script.google.com, run setup() once, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the Web app URL and the secret key from the setup log.
 */

const NOTIFY_EMAIL = 'cullenswift101@gmail.com';
const KEEP_YEARS = 3;
const FIRST_COLUMNS = ['Submitted', 'Reference', 'Name', 'Status', 'Photo'];
const OFFICE_COLUMNS = ['Interviewer 1', 'Interviewer 1 guide results', 'Interviewer 1 date', 'Interviewer 2', 'Interviewer 2 guide results', 'Interviewer 2 date', 'Notes'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  let sheetId = props.getProperty('SHEET_ID');
  if (!sheetId) {
    const ss = SpreadsheetApp.create('FreshWash Job Applications');
    const sheet = ss.getSheets()[0].setName('Applications');
    sheet.getRange(1, 1, 1, FIRST_COLUMNS.length).setValues([FIRST_COLUMNS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheetId = ss.getId();
    props.setProperty('SHEET_ID', sheetId);
  }
  if (!props.getProperty('FOLDER_ID')) props.setProperty('FOLDER_ID', DriveApp.createFolder('FreshWash Job Application Photos').getId());
  if (!props.getProperty('APPLY_SECRET')) props.setProperty('APPLY_SECRET', Utilities.getUuid() + Utilities.getUuid().slice(0, 8));
  if (!ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'deleteOldApplications'))
    ScriptApp.newTrigger('deleteOldApplications').timeBased().onMonthDay(1).atHour(3).create();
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
    const rowNumber = sheet.getLastRow();

    const sheetUrl = sheet.getParent().getUrl() + '#gid=' + sheet.getSheetId() + '&range=A' + rowNumber;
    const lines = Object.keys(data.summary).map((k) => '<tr><td><b>' + esc(k) + '</b></td><td>' + esc(data.summary[k]) + '</td></tr>').join('');
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: 'New job application: ' + data.name + ' (' + data.ref + ')',
      htmlBody:
        '<p>A new Washateria Attendant application arrived from freshwashcullen.com/apply.</p><table>' + lines + '</table>' +
        '<p><a href="' + sheetUrl + '">Open the full application</a> &middot; <a href="' + file.getUrl() + '">View photo</a></p>' +
        '<p style="color:#666">Links open only when signed in as the owner.</p>',
    });
    return json({ ok: true, ref: data.ref });
  } finally {
    lock.releaseLock();
  }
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
