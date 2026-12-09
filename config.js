// VE Course Tracker – configuration
// Paste the Apps Script Web App URL (ending in /exec) below after deployment.
window.VCT_CONFIG = {
  API_URL: 'PASTE_APPS_SCRIPT_WEB_APP_URL_HERE',
  APP_VERSION: '2.3.0',
  OFFLINE_LOGIN_DAYS: 30,   // must come online at least once in these many days
  BACKDATE_DAYS: 1,         // session can be entered for today or yesterday (V1; Admin can change)
  LATE_HOUR: 18             // entries after 6 pm, or for an earlier date, are marked late (KP rule W7)
};
