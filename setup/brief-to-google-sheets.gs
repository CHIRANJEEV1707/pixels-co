/**
 * Pixels&Co: briefs from the website, into this Google Sheet.
 *
 * Each brief becomes a row in the "Briefs" tab. A voice note is saved to a
 * "Voice briefs" folder next to this sheet in Google Drive, and its link goes
 * in the row. The folder and the files stay private to your Google account.
 *
 * Setup is in README.md, under "The brief form".
 */

const SHEET_NAME = 'Briefs';
const FOLDER_NAME = 'Voice briefs';
const HEADERS = ['Received', 'Name', 'Company', 'Email', 'Phone', 'Scale', 'Brief type', 'Brief', 'Voice note', 'Status'];
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

/** The website sends each brief here. */
function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false, error: 'unreadable' });
  }

  // A hidden field only bots fill in. Say thanks and drop it.
  if (data.website) return reply_({ ok: true });

  const voice = data.mode === 'voice';
  if (!data.name || !data.email || (voice ? !(data.audio && data.audio.data) : !data.message)) {
    return reply_({ ok: false, error: 'missing' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    let voiceLink = '';
    if (voice) {
      const bytes = Utilities.base64Decode(data.audio.data);
      if (bytes.length > MAX_AUDIO_BYTES) return reply_({ ok: false, error: 'too-large' });
      const type = String(data.audio.type || 'audio/webm').split(';')[0];
      const name = fileName_(data, type);
      const file = folder_().createFile(Utilities.newBlob(bytes, type, name));
      voiceLink = file.getUrl();
    }

    sheet_().appendRow([
      new Date(),
      text_(data.name, 200),
      text_(data.company, 200),
      text_(data.email, 200),
      text_(data.phone, 60),
      text_(data.scale, 60),
      voice ? 'Voice note' : 'Written',
      voice ? '' : text_(data.message, 20000),
      voiceLink,
      'New',
    ]);
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'not-saved' });
  } finally {
    lock.releaseLock();
  }
}

/** Open the web app link in a browser to check it's running. */
function doGet() {
  return ContentService.createTextOutput('The Pixels&Co brief inbox is running. The website sends briefs here.');
}

/** Run once from the editor to create the tab and folder, and to grant access. */
function setup() {
  sheet_();
  folder_();
}

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = book.insertSheet(SHEET_NAME, 0);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.getRange('A:A').setNumberFormat('d mmm yyyy, h:mm am/pm');
    sheet.setColumnWidth(8, 420);
    sheet.getRange('H:H').setWrap(true);
  }
  return sheet;
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (err) {
      // The folder was deleted; make a new one below.
    }
  }
  const book = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId());
  const parents = book.getParents();
  const parent = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  const folder = parent.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

/** Plain text, trimmed and capped. A leading = + - or @ would make Sheets read it as a formula. */
function text_(value, max) {
  const s = String(value == null ? '' : value).trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/** "2026-12-21 1430 Halden Group, Elliot Brandt.m4a": the original file's extension, or one from its type. */
function fileName_(data, type) {
  const own = /\.([a-z0-9]{2,5})$/i.exec(String(data.audio.name || ''));
  const byType = { 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
  const ext = own ? own[1].toLowerCase() : byType[type] || 'webm';
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  const who = [data.company, data.name].filter(Boolean).join(', ').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${stamp} ${who}.${ext}`;
}

function reply_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
