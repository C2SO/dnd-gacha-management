/**
 * Everything the announcer can say. Edit freely: nothing else in the app depends on the wording.
 *
 * `{name}` becomes the contender in question. Lines are grouped by what just happened, then by
 * how far into the session the table is: the announcer starts out selling the show and gets
 * steadily more interested in the people in it.
 */

export type Cue = 'idle' | 'five' | 'jackpot' | 'dud' | 'draw' | 'death' | 'revive' | 'class'
export type Act = 'showtime' | 'warming' | 'personal'

/** Total draws at which each act begins. */
export const ACTS: { act: Act; from: number }[] = [
  { act: 'personal', from: 36 },
  { act: 'warming', from: 14 },
  { act: 'showtime', from: 0 },
]

export const LINES: Record<Cue, Record<Act, string[]>> = {
  idle: {
    showtime: [
      'Welcome back to the Thunderdome! If you’re just joining us, so are they.',
      'Take your time, contenders. The clock is decorative. The exits are too.',
      'A reminder that flash photography may startle whatever is under the floor.',
      'Four walked in. The house always wonders who mops up.',
      'Tonight’s broadcast is brought to you by the lowest bidder.',
    ],
    warming: [
      'You’re quieter than last season’s lot. They were chatty. Right up to the end.',
      'I’ve called forty seasons. You learn to spot the ones worth watching.',
      'Somebody down there keeps looking at the cameras. Good instinct.',
      'I do love this bit. Everyone still thinks it’s about the draws.',
    ],
    personal: [
      'I’ve been keeping notes on each of you. Handwritten. It’s more respectful.',
      'Such a strong team. It would be a shame if someone had been preparing for it.',
      'Do you know, I haven’t been down on the arena floor in years. I do miss it.',
      'Don’t get up. I’ll come to you.',
    ],
  },
  five: {
    showtime: ['A five-star! {name}, wave to the people who bet against you!', 'Gold on the grid! Somebody check that die. No? Fine. Gold on the grid!'],
    warming: ['Another five-star for {name}. I’m updating my notes.', 'Gold for {name}. That one might actually hurt somebody.'],
    personal: ['Lovely. I was hoping {name} would bring that one.', '{name}, you’re collecting all the ones I asked for.'],
  },
  jackpot: {
    showtime: ['More than one five-star in a single summon! The accountants are screaming!'],
    warming: ['{name} just drew an army. The crowd is thrilled. I’m thrilled. This is my thrilled voice.'],
    personal: ['Good. Good! It’s no fun otherwise.'],
  },
  dud: {
    showtime: ['All three-stars. Statistically fine. Emotionally, less so.', 'And nothing! Give {name} a hand, they’ll need a spare.'],
    warming: ['Oh, {name}. The odds are even. You’re just unlucky.'],
    personal: ['I’d offer {name} a redraw, but I’d hate to look soft.'],
  },
  draw: {
    showtime: ['New blood on the grid for {name}!', 'The sponsors have spoken, and they said “sure, why not.”'],
    warming: ['Noted, {name}. Noted.'],
    personal: ['Yes. That one I can work with.'],
  },
  death: {
    showtime: ['And {name} is down! What a career. Eleven minutes, was it?', 'We’ve lost {name}. The gift shop has not.'],
    warming: ['Goodbye, {name}. I had you going out later than that.'],
    personal: ['Oh, {name}. I was saving you.'],
  },
  revive: {
    showtime: ['{name} is back! Refunds are not!'],
    warming: ['{name} got up. Nobody gets up. Interesting.'],
    personal: ['Welcome back, {name}. I left your page open.'],
  },
  class: {
    showtime: ['The deck has spoken. The deck does not take feedback.'],
    warming: ['Funny how those classes fell. Funny to me, anyway.'],
    personal: ['I know exactly what to do with that lineup.'],
  },
}

/** For anyone who keeps poking the microphone. In order; the last one repeats. */
export const INTERRUPTED = [
  'I’m speaking.',
  'I’m still speaking.',
  'Do you interrupt everyone, or just the person with the button that opens the floor?',
  'Security. No? Nobody? We really must hire some.',
  'I can see your screen, you know.',
  'Keep going. I’m learning so much about you.',
  '…',
  'You have my full attention now. Most people don’t enjoy that.',
]
