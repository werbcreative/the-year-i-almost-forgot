export const MAX_CHARS = 400;
export const MIN_ANSWERS = 2;

export const QUESTIONS = [
  {
    q: 'What is one ordinary moment from this year you want to keep?',
    hint: 'A kitchen, a commute, a Tuesday. Small is good.',
    placeholder: 'The bus was late, so I watched the river for ten minutes…',
  },
  {
    q: 'Who made 2026 a little easier, and do they know it?',
    hint: 'A friend, a stranger, a dog. Say what they did.',
    placeholder: 'My sister, who sent a voice note every morning in June…',
  },
  {
    q: 'What did you carry this year that nobody saw?',
    hint: 'Be as vague or as specific as you like.',
    placeholder: 'Keeping things steady while my dad was in hospital…',
  },
  {
    q: 'What surprised you about yourself?',
    hint: 'Something you started, stopped, or finally said out loud.',
    placeholder: 'I ran a 10k. I also learned to say no without apologising…',
  },
  {
    q: 'Picture next December. What do you hope is different?',
    hint: 'One wish is plenty.',
    placeholder: 'I hope I am calling people back sooner…',
  },
];

export const SAMPLE_FILM = {
  title: 'The Kettle Still Sings',
  tagline: 'Three lopsided bowls, one loyal friend, and a very long summer.',
  chapters: [
    {
      title: 'March, Mostly Mornings',
      scene: 'kitchen',
      text: 'Most mornings began the same way: the kettle, the window, the street still deciding whether to wake. You did not know you would miss this. The quiet was holding you up.',
    },
    {
      title: 'Someone Who Stayed',
      scene: 'town',
      text: 'Mara texted every Sunday, even in the weeks you did not answer. She never asked why. When you finally called, she picked up on the first ring.',
    },
    {
      title: 'What Nobody Saw',
      scene: 'rain',
      text: 'There was a stretch in late summer you would rather not name. You kept the lights on and walked the long way home to breathe before the door. That was the brave part.',
    },
    {
      title: 'Clay Under Your Nails',
      scene: 'sea',
      text: 'You signed up for pottery as a joke and stayed for the clay under your nails. Three bowls, all lopsided. You eat from the worst one every day.',
    },
    {
      title: 'Next December',
      scene: 'shore',
      text: 'You hope to be a little slower and a lot less sorry. You hope to call people back sooner.',
    },
  ],
  closing: 'You almost forgot this year. The kettle did not.',
  cast: [
    { name: 'Mara', role: 'The One Who Texted Sundays' },
    { name: 'The kettle', role: 'Itself, Every Morning' },
    { name: 'Three lopsided bowls', role: 'Proof of Something' },
  ],
  places: ['The kitchen window', 'The long way home', 'Pottery class'],
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const roman = (n) => ROMAN[n - 1] || String(n);
