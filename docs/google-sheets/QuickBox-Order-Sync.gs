/**

 * QuickBox Courier — Google Sheets order push

 *

 * Setup:

 * 1. Extensions → Apps Script → paste this file

 * 2. Set WEBHOOK_URL to your deployed API (Merchant → Import / Sheets)

 * 3. Set WEBHOOK_SECRET to match merchant settings (Generate secret in app)

 * 4. Run setup() once, then use QuickBox menu or installHourlyTrigger()

 */

const WEBHOOK_URL =

  'https://YOUR_PROJECT.cloudfunctions.net/api/v1/merchants/YOUR_MERCHANT_ID/orders/bulk';

const WEBHOOK_SECRET = 'your-secret-here';

const SHEET_NAME = 'Orders';



const HEADERS = [

  'customer_name',

  'phone',

  'address',

  'city',

  'zone',

  'product',

  'quantity',

  'unit_price',

  'cod',

  'delivery_fee',

  'payment_method',

  'scheduled_date',

  'notes',

  'external_ref',

];



function setup() {

  const sheet = getOrCreateSheet_();

  if (sheet.getLastRow() === 0) {

    sheet.appendRow(HEADERS);

  }

  SpreadsheetApp.getUi()

    .createMenu('QuickBox')

    .addItem('Send all rows', 'sendAllRows')

    .addItem('Send new rows only', 'sendNewRows')

    .addItem('Install hourly auto-send', 'installHourlyTrigger')

    .addItem('Remove auto-send triggers', 'removeTriggers')

    .addToUi();

}



function getOrCreateSheet_() {

  const ss = SpreadsheetApp.getActive();

  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {

    sheet = ss.insertSheet(SHEET_NAME);

  }

  return sheet;

}



function sendAllRows() {

  sendRows_(false);

}



function sendNewRows() {

  sendRows_(true);

}



function sendRows_(onlyNew) {

  const sheet = getOrCreateSheet_();

  const data = sheet.getDataRange().getValues();

  if (data.length < 2) {

    SpreadsheetApp.getUi().alert('No data rows found.');

    return;

  }

  const headers = data[0].map(function (h) {

    return String(h).trim().toLowerCase().replace(/\s+/g, '_');

  });

  const orders = [];

  for (var i = 1; i < data.length; i++) {

    var row = data[i];

    if (!row[0]) continue;

    var obj = {};

    for (var c = 0; c < headers.length; c++) {

      obj[headers[c]] = row[c];

    }

    if (onlyNew && String(obj['status'] || '').toLowerCase() === 'sent') continue;

    orders.push(obj);

  }

  if (!orders.length) {

    SpreadsheetApp.getUi().alert('Nothing to send.');

    return;

  }

  var payload = JSON.stringify({ orders: orders });

  var response = UrlFetchApp.fetch(WEBHOOK_URL, {

    method: 'post',

    contentType: 'application/json',

    headers: {

      Authorization: 'Bearer ' + WEBHOOK_SECRET,

      'X-QuickBox-Source': 'google-sheets',

    },

    payload: payload,

    muteHttpExceptions: true,

  });

  var code = response.getResponseCode();

  if (code >= 200 && code < 300) {

    if (!onlyNew) {

      SpreadsheetApp.getUi().alert('Sent ' + orders.length + ' order(s) to QuickBox.');

    }

    markRowsSent_(sheet, data.length, orders.length);

  } else {

    SpreadsheetApp.getUi().alert('Error ' + code + ': ' + response.getContentText());

  }

}



/** Runs automatically every hour when installed via menu. */

function hourlyQuickBoxSync() {

  sendRows_(true);

}



function installHourlyTrigger() {

  removeTriggers();

  ScriptApp.newTrigger('hourlyQuickBoxSync')

    .timeBased()

    .everyHours(1)

    .create();

  SpreadsheetApp.getUi().alert('Hourly QuickBox sync enabled.');

}



function removeTriggers() {

  ScriptApp.getProjectTriggers().forEach(function (t) {

    if (t.getHandlerFunction() === 'hourlyQuickBoxSync') {

      ScriptApp.deleteTrigger(t);

    }

  });

}



function markRowsSent_(sheet, totalRows, sentCount) {

  // Optional: add a status column in your sheet template to track pushed rows

}



function onOpen() {

  setup();

}


