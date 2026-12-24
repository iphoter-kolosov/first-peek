// Names are picked, never typed: no keyboard on the booth, no personal data, nothing rude on the big screen.
const A = ['Quiet', 'Steady', 'Neon', 'Late', 'Lucky', 'Cold', 'Rapid', 'Velvet', 'Static', 'Golden', 'Silver', 'Hidden', 'Paper', 'Solar', 'Lunar', 'Brisk', 'Humble', 'Loud', 'Polar', 'Amber'];
const B = ['Otter', 'Falcon', 'Badger', 'Comet', 'Lynx', 'Heron', 'Mantis', 'Raven', 'Gecko', 'Bison', 'Marten', 'Pixel', 'Kestrel', 'Walrus', 'Cobra', 'Moth', 'Ferret', 'Orca', 'Magpie', 'Wolf'];
export const callsign = (rand) => `${A[Math.floor(rand() * A.length)]} ${B[Math.floor(rand() * B.length)]} ${10 + Math.floor(rand() * 90)}`;
export const isCallsign = (s) => {
  const m = /^(\w+) (\w+) \d\d$/.exec(typeof s === 'string' ? s : '');
  return !!m && A.includes(m[1]) && B.includes(m[2]);
};
