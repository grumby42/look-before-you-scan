/* Build SCAN-20261227-0601Z | Stamped 2026-12-27T06:01:00Z */
/* Spot the trap. best: go = scan it, check = check first, leave = walk away. */
const SCAN_ROUNDS = [
  ['meter', 'You go to pay for parking. The code on the meter is a sticker with a curled edge.', 'Parking meter sticker', 'leave', 'A sticker can hide the real code. This address showed no warning signs, and it could still be a trap.'],
  ['letter', 'A text says a parcel is stuck. It has a code. You did not order anything.', 'Parcel notice link', 'leave', 'A surprise plus a code is a trap pattern.'],
  ['table', 'A table sign at a cafe says scan for free Wi-Fi. No staff told you about it.', 'Open Wi-Fi', 'check', 'Ask the staff for the network name first.'],
  ['screen', 'Someone in a chat says scan this to join our group.', 'Sign-in request', 'leave', 'This can sign their device in to your account.'],
  ['machine', 'A caller says your bank money is at risk. They send a code and ask you to put cash in a machine.', 'Crypto payment', 'leave', 'Hang up. Money you put in this way goes to the caller.'],
  ['poster', 'You ask a friend where to meet. They show you a map code on their own phone.', 'Map location', 'go', 'You asked, you know who made it, and it only shows a place.'],
  ['poster', 'A menu code is printed on the menu. Your server hands it to you.', 'Ordinary web link', 'check', 'Read the address your phone shows before you tap.'],
  ['letter', 'A work email says scan with your own phone to keep your account.', 'Work email sign-in link', 'leave', 'It moves you off your guarded work computer. Tell your IT team.'],
  ['chat', 'A video says scan for free game coins.', 'Free game coins link', 'leave', 'Free things from strangers are bait. Show a grown-up.'],
  ['card', 'A card in the mail says save this number as your fraud team.', 'Contact card with a trusted name', 'leave', 'A saved name can make a later call look real.'],
  ['phone', 'A flyer on your car says scan to text and win a prize.', 'Pre-written text message', 'leave', 'Sending the text shows your number is real.'],
  ['card', 'A new friend at a club hands you a card with a code for their contact details.', 'Ordinary contact card', 'check', 'Read the name and number before you save them.']
].map(([scene, story, sample, best, why]) => ({ scene, story, sample, best, why }));
if (typeof module !== 'undefined') module.exports = SCAN_ROUNDS;
