/* Build SCAN-20261227-0623Z | Stamped 2026-12-27T06:23:36Z */
/* Before-and-after check. Each question: text, three answers, index of the best one. */
const SCAN_QUIZ = [
  ['A code on a parking meter looks like a sticker. What do you do?', ['Scan it and read the page', 'Pay another way', 'Pay only a small amount'], 1],
  ['A scan asks you to sign in to a chat app. You did not start a sign-in. What do you do?', ['Do not scan or approve it', 'Sign in to see who it is', 'Scan it, then sign out'], 0],
  ['Your camera shows a web address after a scan. What matters most?', ['It starts with https', 'The page looks like your bank', 'The name is exactly the one you know'], 2],
  ['A caller sends a code and says to move your money to keep it from harm. What do you do?', ['Ask them for their name', 'Scan it to check', 'Hang up and call your bank on a number you know'], 2],
  ['A page you scanned asks for your location. You do not know why. What do you do?', ['Tap Don\'t allow and close it', 'Tap Allow once', 'Allow it, then turn it off later'], 0]
];
if (typeof module !== 'undefined') module.exports = SCAN_QUIZ;
