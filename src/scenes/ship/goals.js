// The one line of advice aboard, worked out from what has happened, so that it is true whatever was taken along, given away or left lying.
const has = (f) => !!f['case.have'], lies = (f) => !!f['case.aboard'] && !f['case.have'];
export const day = {
  3: () => 'Look out of the cupola while there is still something to see',
  97: () => 'The long middle. The tape deck works, the radio nearly does',
  201: () => 'Mars is close. Sleep once more, then take your seat',
  402: (f) => (has(f) ? 'The case is still in your bag. There is a tape deck on the wall, or sleep, and wake up home' : lies(f) ? 'The case is still under its strap. Or sleep, and wake up home' : 'Sleep, and wake up home'),
};
export const landed = (f) => (f['ship.fresh'] ? 'Mars is outside the airlock. No hurry' : 'Your seat is the way home, the airlock the way back out');
export const above = () => 'Mars is in the big window for as long as you like. The berth, when you have seen enough';
