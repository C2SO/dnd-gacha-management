/**
 * Everything the announcer can say. Edit freely: nothing else in the app depends on the wording.
 *
 * He is in his mid-fifties, has called 23 of the 41 seasons, and it is all for the audience. He
 * revels in it, he never raises his voice, and he is always taking notes. He does not lie.
 *
 * Lines are grouped by what just happened, then by how high the stakes are. `{name}` becomes the
 * contender in question. Lines about an asset can also use `{asset}`, `{round}` (the one it was
 * lost in) and `{count}` (how many that contender has lost so far).
 */

export type Cue = 'idle' | 'five' | 'jackpot' | 'dud' | 'draw' | 'death' | 'revive' | 'class' | 'lost' | 'back' | 'full'
/** Low stakes, then the money, then the night nobody gets to see twice. */
export type Stakes = 'low' | 'money' | 'once'

/** The upcoming round at which each kind of night begins. */
export const STAKES: { stakes: Stakes; from: number }[] = [
  { stakes: 'once', from: 5 },
  { stakes: 'money', from: 3 },
  { stakes: 'low', from: 1 },
]

export const LINES: Record<Cue, Record<Stakes, string[]>> = {
  idle: {
    low: [
      'Welcome back to the Thunderdome! If you’re just joining us, so are they.',
      'Take your time, contenders. The clock is decorative. The exits are too.',
      'A reminder that flash photography may startle whatever is under the floor.',
      'Four walked in. The house always wonders who mops up.',
      'Tonight’s broadcast is brought to you by the lowest bidder.',
      'Early rounds, small bets, big smiles. Pace yourselves, everyone. I always do.',
      'I write everything down, you know. Twenty-three seasons of it. The handwriting is exquisite.',
    ],
    money: [
      'The betting windows have asked for more betting windows!',
      'Listen to that crowd! You can’t buy that. You can charge for it, though, and we do.',
      'Somebody just bet their house on this. Somebody else just bet that same house.',
      'You’re quieter than last season’s lot. They were chatty. Right up to the end.',
      'I’ve called twenty-three seasons. You learn to spot the ones worth watching.',
      'Somebody down there keeps looking at the cameras. Good instinct.',
      'I do love this bit. Everyone still thinks it’s about the draws.',
    ],
    once: [
      'Two hundred and fifty years this building has stood, and I wouldn’t trade one of them for tonight!',
      'Tell your children you were here! Tell them what the seats cost, too.',
      'You will only ever see this once. Some of you down there, especially.',
      'I’ve been keeping notes on each of you. Handwritten. It’s more respectful.',
      'Such a strong team. It would be a shame if someone had been preparing for it.',
      'Do you know, I haven’t been down on the arena floor in years. I do miss it.',
      'Don’t get up. I’ll come to you.',
    ],
  },
  five: {
    low: ['A five-star! {name}, wave to the people who bet against you!', 'Gold on the grid! Somebody check that die. No? Fine. Gold on the grid!'],
    money: [
      'Another five-star for {name}. I’m updating my notes.',
      'Gold for {name}! The odds board just caught fire, and I have never been happier!',
      'Gold for {name}. That one might actually hurt somebody.',
    ],
    once: [
      'Gold, tonight of all nights! {name}, take a bow. Take two, they paid for two.',
      'Lovely. I was hoping {name} would bring that one.',
      '{name}, you’re collecting all the ones I asked for.',
    ],
  },
  jackpot: {
    low: ['More than one five-star in a single summon! The accountants are screaming!'],
    money: ['{name} just drew an army. The crowd is thrilled. I’m thrilled. This is my thrilled voice.'],
    once: ['Good. Good! It’s no fun otherwise.'],
  },
  dud: {
    low: ['All three-stars. Statistically fine. Emotionally, less so.', 'And nothing! Give {name} a hand, they’ll need a spare.'],
    money: ['Oh, {name}. The odds are even. You’re just unlucky.', 'All three-stars! Somewhere, a very smart bettor is dancing.'],
    once: ['I’d offer {name} a redraw, but I’d hate to look soft.'],
  },
  draw: {
    low: ['New blood on the grid for {name}!', 'The sponsors have spoken, and they said “sure, why not.”'],
    money: ['Noted, {name}. Noted.', 'The board has already priced that in, {name}.'],
    once: ['Yes. That one I can work with.', 'Look at that, {name}. They’ll be talking about that one for years.'],
  },
  death: {
    low: ['And {name} is down! What a career. Eleven minutes, was it?', 'We’ve lost {name}. The gift shop has not.'],
    money: ['Goodbye, {name}. I had you going out later than that.', 'There goes {name}, and there goes somebody’s rent!'],
    once: ['Oh, {name}. I was saving you.', 'And {name} falls, on the biggest night there is! You couldn’t write it. I did, but you couldn’t.'],
  },
  revive: {
    low: ['{name} is back! Refunds are not!'],
    money: ['{name} got up. Nobody gets up. Interesting.'],
    once: ['Welcome back, {name}. I left your page open.'],
  },
  class: {
    low: ['The deck has spoken. The deck does not take feedback.'],
    money: ['Funny how those classes fell. Funny to me, anyway.'],
    once: ['I know exactly what to do with that lineup.'],
  },
  lost: {
    low: [
      '{asset} is down! Let’s hear it for {asset}! That’s enough.',
      'We’ve lost {asset}. The sponsor has been notified by invoice.',
      '{asset}, round {round}. Don’t worry, I’ve made a note.',
    ],
    money: [
      'That’s {count} gone for {name}. I have every one of them written down.',
      'There goes {asset}! Half of you just got rich. The other half, please remain seated.',
      'Oh, the crowd liked that one. They’ll like the replay more.',
    ],
    once: [
      'Goodnight, {asset}. Beautifully done. I’ll look after the details.',
      'That’s {count} gone, {name}. I haven’t forgotten a single one.',
      'And {asset} goes out on the biggest night of all! I’d have paid to see that. Don’t tell anyone.',
    ],
  },
  /** Every asset on every banner is out. */
  full: {
    low: ['That’s the whole roster already! The sponsors are checking behind the sofa.'],
    money: ['Every last one of them, drawn! I’m going to need a bigger notebook.'],
    once: ['Everyone is here. Every single one. You have no idea how long I’ve wanted to say that.'],
  },
  back: {
    low: ['{asset} is back on the grid! The sponsor has been invoiced again.'],
    money: ['{asset} returns! Nobody had money on that. I checked.'],
    once: [
      'I remember that one. Round {round}. Rough draw.',
      'Oh, {asset}. How nice to see that one again.',
      '{asset}, round {round}. I kept the page.',
    ],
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
