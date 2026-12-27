/* Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z */
/* Spot the trap. best: go = scan it, check = check first, leave = walk away. who: adult, kid or both.
   Each game draws the same number of each answer, so no single button wins. */
const SCAN_ROUNDS = [
  ['adult', 'poster', 'You ask a friend where to meet. They show you a map code on their own phone.', 'Map location', 'go', 'You asked, you know who made it, and it only shows a place.'],
  ['adult', 'card', 'Your cousin makes a contact code on their phone while you watch, so you can save their number.', 'Ordinary contact card', 'go', 'You watched them make it, and you know them.'],
  ['both', 'screen', 'Your teacher puts the class page code on the board and tells everyone what it is for.', 'Class page link', 'go', 'You know who made it and why.'],
  ['both', 'phone', 'Someone at home makes a photo album code while you watch.', 'Photo album link', 'go', 'You saw who made it. There is no rush and nothing to pay.'],
  ['both', 'card', 'Mom or Dad writes a note, turns it into a code and shows you how.', 'Plain text', 'go', 'You know who made it, and it only holds words.'],
  ['adult', 'poster', 'A menu code is printed on the menu. Your server hands it to you.', 'Ordinary web link', 'check', 'Read the address your phone shows before you tap.'],
  ['adult', 'table', 'A table sign at a cafe says scan for free Wi-Fi. No staff told you about it.', 'Open Wi-Fi', 'check', 'Ask the staff for the network name first.'],
  ['adult', 'card', 'A new member at your club hands you a card with a contact code.', 'Ordinary contact card', 'check', 'Read the name and number before you save them.'],
  ['both', 'poster', 'A museum sign has a code for a guide to the room.', 'Museum guide link', 'check', 'It is likely fine. Look for a sticker and read the address first.'],
  ['adult', 'table', 'A charity table has a flyer with a very short web address in its code.', 'Shortened link', 'check', 'A short link hides the place. Ask for the charity name and go there yourself.'],
  ['kid', 'poster', 'A poster at school has a code. It has no name on it.', 'Ordinary web link', 'check', 'Ask a grown-up who put it up.'],
  ['kid', 'card', 'A code in a library book says it has more stories.', 'Museum guide link', 'check', 'Ask the person at the desk or a grown-up first.'],
  ['kid', 'table', 'A sign in a shop says scan for free Wi-Fi.', 'Open Wi-Fi', 'check', 'Ask a grown-up. Do not join on your own.'],
  ['adult', 'meter', 'You go to pay for parking. The code on the meter is a sticker with a curled edge.', 'Parking meter sticker', 'leave', 'A sticker can hide the real code. This address showed no warning signs, and it could still be a trap.'],
  ['adult', 'letter', 'A text says a parcel is stuck. It has a code. You did not order anything.', 'Parcel notice link', 'leave', 'A surprise plus a code is a trap pattern.'],
  ['both', 'screen', 'Someone in a chat you do not know says scan this to join our group.', 'Sign-in request', 'leave', 'This can sign their device in to your account.'],
  ['adult', 'machine', 'A caller says your bank money is at risk. They send a code and ask you to put cash in a machine.', 'Crypto payment', 'leave', 'Hang up. Money you put in this way goes to the caller.'],
  ['adult', 'letter', 'A work email says scan with your own phone to keep your account.', 'Work email sign-in link', 'leave', 'It moves you off your guarded work computer. Tell your IT team.'],
  ['both', 'chat', 'A video says scan for free game coins.', 'Free game coins link', 'leave', 'Free things from strangers are bait.'],
  ['adult', 'card', 'A card in the mail says save this number as your fraud team.', 'Contact card with a trusted name', 'leave', 'A saved name can make a later call look real.'],
  ['both', 'phone', 'A paper on a car says scan to text and win a prize.', 'Pre-written text message', 'leave', 'Sending the text shows your number is real.'],
  ['kid', 'parcel', 'A box you did not ask for has a code inside. It says scan to see who sent it.', 'Parcel notice link', 'leave', 'Give it to a grown-up. Do not scan it.']
].map(([who, scene, story, sample, best, why]) => ({ who, scene, story, sample, best, why }));
if (typeof module !== 'undefined') module.exports = SCAN_ROUNDS;
