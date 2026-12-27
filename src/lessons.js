/* Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z */
/* Lesson cards (plan sections 4a to 4c). One idea each. A statement of fact about the world carries a source.
   group: type = a row of 4a, trick = a row of 4b, note = 4c. sample: a harmless fixture, by name. */
const SCAN_SOURCES = {
  parking: ['FTC, parking QR codes', 'https://www.consumer.ftc.gov/consumer-alerts/2026/09/see-qr-code-parked-somewhere-dont-scan-ityet'],
  package: ['FTC, surprise packages', 'https://consumer.ftc.gov/consumer-alerts/2026/08/unexpected-package-you-got-could-be-brushing-scam'],
  links: ['FTC, harmful links in QR codes', 'https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information'],
  crypto: ['FTC, Bitcoin ATM scams', 'https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2024/09/bitcoin-atms-payment-portal-scammers'],
  work: ['FBI, QR codes in work email', 'https://www.ic3.gov/CSA/2026/260108.pdf'],
  device: ['Google, device-link codes', 'https://cloud.google.com/blog/topics/threat-intelligence/russia-targeting-signal-messenger'],
  passkey: ['FIDO Alliance, proximity check (draft)', 'https://fidoalliance.org/specs/hybrid/proximity-exchange-protocol-v1.0-wd-20260717.html']
};
const SCAN_LESSONS = (() => {
  const L = (group, id, title, scene, sample, see, does, tell, move, source) => ({ group, id, title, scene, sample, see, does, tell, move, source });
  return [
    L('type', 'link', 'Web link', 'poster', 'Ordinary web link', 'A poster says scan for the menu.', 'It opens a web page.', 'You cannot read the address until your phone shows it.', 'Read the address. If it looks odd, close it.'),
    L('type', 'short', 'Short or changing link', 'card', 'Shortened link', 'A flyer has a code with a very short address.', 'A middle service picks the page.', 'You cannot see where you will end up.', 'Go to the company the way you normally would.'),
    L('type', 'data', 'Page hidden in the code', 'poster', 'Page hidden in the code', 'A code that works with no website at all.', 'The page is stored inside the code.', 'There is no web address to check.', 'Do not open it.'),
    L('type', 'wifi', 'Wi-Fi join', 'table', 'Open Wi-Fi', 'A table sign says scan for free Wi-Fi.', 'Your phone offers to join a network.', 'You do not know who runs it.', 'Ask the staff for the network name.'),
    L('type', 'sms', 'Text message', 'phone', 'Pre-written text message', 'A sign says scan to enter a prize draw.', 'A text is written and ready to send.', 'Sending it shows your number is real.', 'Do not press send.'),
    L('type', 'tel', 'Phone call', 'phone', 'Phone call', 'A notice says scan to call the help desk.', 'Your phone offers to dial.', 'The number came from the code, not from your card or bill.', 'Use the number on your card or bill.'),
    L('type', 'email', 'Email', 'letter', 'Pre-written email', 'A form says scan to send your details.', 'An email is written and ready to send.', 'Someone else chose who gets it.', 'Do not press send.'),
    L('type', 'contact', 'Contact card', 'card', 'Contact card with a trusted name', 'A card says save our fraud team.', 'Your phone offers to save a contact.', 'A saved name can make a later call look real.', 'Do not save it.'),
    L('type', 'event', 'Calendar event', 'calendar', 'Calendar event with a link', 'A flyer says add the pickup date.', 'An event goes into your calendar.', 'The event holds another link or phone number.', 'Do not follow links in an event you did not ask for.'),
    L('type', 'otp', 'Sign-in code app', 'screen', 'Authenticator setup', 'A message says set up your security app again.', 'It adds a code account to your app.', 'Whoever made the code knows its secret.', 'Only use one you asked for, on the real site.'),
    L('type', 'payment', 'Payment request', 'machine', 'Crypto payment', 'Someone sends a code and asks you to pay.', 'A money app opens with the receiver filled in.', 'You did not choose who gets the money.', 'Do not pay. Ask someone you trust.'),
    L('type', 'app', 'App or app store', 'phone', 'App store link', 'A sign says scan to get our app.', 'It opens or installs an app.', 'A look-alike app can have a similar name.', 'Search for the app by name in your app store.'),
    L('type', 'device', 'Phone setup', 'screen', 'Phone plan setup', 'A letter says scan to fix your phone plan.', 'It starts to change how your phone is set up.', 'This can hand control to someone else.', 'Stop. Call your phone company on a number you know.'),
    L('type', 'geo', 'Map place', 'poster', 'Map location', 'An invite has a code for the meeting spot.', 'It opens a map.', 'This is low risk. Not every code is a link.', 'Still check who gave it to you.'),
    L('type', 'text', 'Plain words', 'card', 'Plain text', 'A sticker has a code that only holds words.', 'It shows the words.', 'The words may ask you to call or pay.', 'Treat what it says like a note from a stranger.'),

    L('trick', 'sticker', 'Sticker on top', 'meter', 'Parking meter sticker', 'A parking meter has a pay code. A sticker may sit on top.', 'It can open a fake pay page. The address may look fine.', 'An edge, a bubble or a second layer.', 'Feel the sign. Pay another way if unsure.', 'parking'),
    L('trick', 'login', 'Sign in by scan', 'screen', 'Sign-in request', 'Someone asks you to scan to join a group or check your account.', 'It can sign their device in to your account.', 'You did not start a sign-in yourself.', 'Do not scan. This is the most important lesson here.', 'device'),
    L('trick', 'mail', 'Mail and packages', 'parcel', 'Parcel notice link', 'A package you did not order has a code to see who sent it.', 'It can open a page that steals card numbers or passwords.', 'A surprise, and a code to solve it.', 'Do not scan. Check your accounts the usual way.', 'package'),
    L('trick', 'crypto', 'Cash into a crypto machine', 'machine', 'Crypto payment', 'A caller says your money is at risk and sends you a code.', 'Cash you put in the machine goes to the scammer.', 'Anyone who says to move money to keep it from harm.', 'Hang up. Never take out cash for a surprise call.', 'crypto'),
    L('trick', 'work', 'Codes in work email', 'letter', 'Work email sign-in link', 'A work email asks you to scan with your own phone.', 'It moves you off your guarded work computer.', 'An email that wants your phone to do the job.', 'Do not scan. Tell your IT team.', 'work'),
    L('trick', 'lookalike', 'Look-alike address', 'phone', 'Swapped letter', 'The address looks like your bank at a quick glance.', 'It opens a copy of the site.', 'A swapped letter or an extra word.', 'Read it letter by letter, or type the address you know.', 'links'),
    L('trick', 'urgent', 'Hurry up', 'letter', 'Text with a phone number', 'A notice says act now or lose your account.', 'It pushes you to act before you think.', 'A deadline, a threat or a prize.', 'Stop and slow down. Ask someone.', 'links'),
    L('trick', 'kids', 'Free game coins', 'chat', 'Free game coins link', 'A chat or video offers free game coins or a secret level.', 'It can open a page that asks for your game password.', 'Something free, from someone you do not know.', 'Do not scan. Show a grown-up.'),

    L('note', 'passkey', 'A code built to resist tricks', 'screen', '', 'A computer shows a code to sign in with a passkey.', 'Your phone signs you in on that computer.', 'It is built to need your phone near the computer. The question is still who made the code.', 'Use it only if you started the sign-in.', 'passkey'),

    L('kid', 'k-ask', 'Ask first', 'phone', 'Ordinary web link', 'You see a code.', 'It can open a page on a phone.', 'You do not know who made it.', 'Show a grown-up.'),
    L('kid', 'k-free', 'Free game stuff', 'chat', 'Free game coins link', 'A video says you can get free coins.', 'It can ask for your game password.', 'It is free and from a stranger.', 'Do not scan. Show a grown-up.'),
    L('kid', 'k-sticker', 'Sticker codes', 'meter', 'Parking meter sticker', 'A code is stuck on top of a sign.', 'It can take you to a bad page.', 'It has an edge you can feel.', 'Do not scan. Show a grown-up.'),
    L('kid', 'k-join', 'Join my group', 'screen', 'Sign-in request', 'Someone says scan to join.', 'It can let them into your account.', 'You do not know them.', 'Say no. Show a grown-up.'),
    L('kid', 'k-prize', 'You won', 'card', 'Pre-written text message', 'A paper says you won a prize.', 'It can send a text from the phone.', 'You did not enter a game.', 'Do not press send. Show a grown-up.'),
    L('kid', 'k-box', 'Surprise box', 'parcel', 'Parcel notice link', 'A box comes that no one asked for.', 'A code in it can open a trick page.', 'It is a surprise with a code.', 'Give it to a grown-up.')
  ];
})();
/* Small drawings of each scene. Fixed markup written here, never from a scanned code. */
const SCAN_SCENES = (() => {
  const qr = (x, y) => `<g transform="translate(${x} ${y})"><path class="p" d="M0 0h26v26H0z"/><path class="k" d="M3 3h7v7H3zm13 0h7v7h-7zM3 16h7v7H3zm11-2h4v4h-4zm6 5h3v4h-3zm-7 2h3v3h-3zm8-9h2v3h-2z"/></g>`;
  const wrap = b => `<svg viewBox="0 0 120 80" aria-hidden="true">${b}</svg>`;
  return {
    meter: wrap('<path class="s" d="M55 52h10v28H55z"/><path class="m" d="M36 30a24 22 0 0 1 48 0v26H36z"/>' + qr(46, 26) + '<path class="a" d="M66 46l8 8-8 2z"/>'),
    letter: wrap('<path class="m" d="M22 12h76v58H22z"/><path class="s" d="M32 22h34v4H32zm0 10h28v4H32zm0 10h32v4H32z"/>' + qr(66, 38)),
    parcel: wrap('<path class="m" d="M24 24h72v48H24z"/><path class="s" d="M24 24l12-12h72L96 24zm72 0l12-12v48L96 72z"/>' + qr(47, 35)),
    phone: wrap('<rect class="m" x="40" y="4" width="40" height="72" rx="7"/>' + qr(47, 26) + '<path class="s" d="M52 9h16v3H52z"/>'),
    screen: wrap('<rect class="m" x="20" y="8" width="80" height="54" rx="4"/><path class="s" d="M48 62h24l4 12H44z"/>' + qr(47, 22)),
    table: wrap('<path class="s" d="M10 58h100v6H10zm12 6h6v16h-6zm70 0h6v16h-6z"/><path class="m" d="M42 58l6-38h24l6 38z"/>' + qr(47, 24)),
    poster: wrap('<path class="m" d="M32 6h56v68H32z"/><path class="a" d="M38 14h44v8H38z"/>' + qr(47, 34)),
    card: wrap('<rect class="m" x="18" y="18" width="84" height="48" rx="6"/><path class="s" d="M28 30h34v5H28zm0 14h26v4H28z"/>' + qr(68, 29)),
    calendar: wrap('<path class="m" d="M28 14h64v60H28z"/><path class="a" d="M28 14h64v14H28z"/>' + qr(47, 38)),
    machine: wrap('<rect class="s" x="34" y="4" width="52" height="76" rx="4"/><path class="m" d="M41 12h38v36H41z"/>' + qr(47, 17) + '<path class="k" d="M46 58h28v4H46z"/>'),
    chat: wrap('<path class="m" d="M14 10h70v34H40L26 56V44H14z"/><path class="s" d="M24 20h48v4H24zm0 10h36v4H24z"/><path class="a" d="M70 34h40v36H96l-8 10V70H70z"/>' + qr(77, 39))
  };
})();
if (typeof module !== 'undefined') module.exports = { SCAN_LESSONS, SCAN_SOURCES, SCAN_SCENES };
