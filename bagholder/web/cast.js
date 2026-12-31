// Everyone here is invented. want = the mood they open on. room and look feed art.js.
export const MOVES = {
  greed:  { name: 'Numbers', lines: ['Forty cents today. Four dollars by Friday.', 'My last pick paid for a man\'s roof. And the house under it.', 'Put in one, take out ten. That is the whole pitch.', 'The drill hit something shiny. I can say no more.', 'You could earn a year\'s wages before lunch.'] },
  fear:   { name: 'Hurry', lines: ['The window shuts at noon. I can hear it shutting.', 'I have two other people holding on this block.', 'Tomorrow this is a story about someone else.', 'After the bell I can\'t get you this price.', 'You waited last time. How did waiting feel?'] },
  pride:  { name: 'Flatter', lines: ['Most people need this explained. You don\'t.', 'I only call the ones who can decide on their own.', 'You ask better questions than my analysts.', 'They underrated you, didn\'t they? I don\'t.', 'I can hear it. You have the instinct.'] },
  warmth: { name: 'Befriend', lines: ['Forget the stock a second. How are you holding up?', 'My mother has the same kettle. I can hear it.', 'I wouldn\'t call if I didn\'t think of you as a friend.', 'Take your time. I like talking to you.', 'Tell me about them. I\'ve got all day.'] },
};
// What they say when a mood is on them. The player reads these.
export const TELLS = {
  greed: ['So what would a thousand turn into?', 'My neighbour bought a boat off one of these.', 'And that\'s per share? Say that number again.', 'What did the last one pay out?', 'I\'ve got the calculator here. Go on.', 'The bank gives me four percent. Four!', 'How high did you say it could go?', 'I could do a lot with a bit extra.'],
  fear: ['Maybe I\'ll sleep on it.', 'Could you call me again next week?', 'I missed the last one of these. Still think about it.', 'Is there any rush, really?', 'I always get to these things too late.', 'I should wait until after the holidays.', 'What if the price moves while I\'m thinking?', 'Is there any left?'],
  pride: ['They think I don\'t understand money.', 'I\'m not some beginner, you know.', 'My brother-in-law says I\'ve got no head for this.', 'I did call the oil thing. Nobody listened.', 'I read the business page. Every day.', 'I make my own decisions in this house.', 'I suppose you explain this to everybody.', 'People don\'t usually ask what I think.'],
  warmth: ['It\'s quiet here since the kids left.', 'You\'re the first call I\'ve had all week.', 'Sorry, I do go on. Nobody stops me anymore.', 'You sound young. Are you eating?', 'I don\'t really know you, do I?', 'It\'s nice, someone calling.', 'We used to decide these things together.', 'You remind me of my nephew.'],
};
export const AGENT_TELLS = {
  greed: ['And you are guaranteeing that return?', 'Would you repeat that figure, slowly?', 'So that is a promise, in those words?'],
  fear: ['What time exactly does this window close? For my notes.', 'And who told you about the noon deadline?', 'Say the part about the deadline again, closer to the phone.'],
  pride: ['Interesting. And you say that to every client?', 'How do you spell your last name?', 'And your licence number would be?'],
  warmth: ['That\'s kind. Which office are you calling from?', 'I have plenty of time. Please, keep talking.', 'Lovely. Is anyone else on the line with you?'],
};
export const HITS = ['Huh. Go on.', 'You know, that\'s right.', 'Well. When you put it like that.', 'Nobody\'s said that to me before.', 'All right. I\'m listening.', 'Let me get a pencil.'];
export const MISSES = ['That\'s not what I asked.', 'Hm. You\'re reading that off a card.', 'I don\'t like how that sounded.', 'Are you even listening?', 'My sister says hang up on people like you.', 'I think the soup\'s boiling.'];
export const LIES = ['Between us? The Premier\'s brother is in.', 'The gold is already in the truck.', 'It is insured by the government. All of it.', 'I put my own mother in this one.', 'The Japanese have signed. It\'s in the drawer.'];
const m = (name, age, job, town, want, savings, room, look, why, court, body) => ({ name, age, job, town, want, savings, room, look, why, court, body });
export const MARKS = [
  // tier 0
  m('Walt Pruden', 61, 'ferry mechanic', 'Nanaimo', 'greed', 6000, 'boat', { hair: 'bald', skin: 1, top: 'overall', brow: 2, stache: 1 }, 'a new outboard', 'I told the fellas on the dock about it. Eleven of them bought in.', 'male_adult_05'),
  m('Doreen Lack', 68, 'retired, plays bingo', 'Surrey', 'warmth', 5200, 'kitchen', { hair: 'curls', skin: 0, top: 'cardigan', glasses: 1 }, 'a trip to see her sister', 'You asked about my kettle. I thought that was nice.', 'female_adult_09'),
  m('Marcel Obi', 34, 'night baker', 'Burnaby', 'pride', 4400, 'shop', { hair: 'flat', skin: 3, top: 'apron' }, 'his own oven', 'I still work nights. It\'s still not my oven.', 'male_adult_11'),
  m('Ines Falk', 47, 'school bus driver', 'Hope', 'fear', 5800, 'hall', { hair: 'bob', skin: 1, top: 'coat' }, 'her son\'s tuition', 'He got in. We told him to wait a year. That was two years ago.', 'female_adult_07'),
  m('Cy Bellweather', 72, 'widower', 'Chilliwack', 'warmth', 7000, 'farm', { hair: 'side', skin: 0, top: 'cardigan', brow: 2 }, 'nothing. He liked the company', 'I knew by the second call. I bought anyway. You kept phoning.', 'male_adult_03'),
  m('Tammy Rusk', 29, 'waitress', 'Langley', 'greed', 3600, 'shop', { hair: 'pony', skin: 1, top: 'apron' }, 'a deposit on a flat', 'That was tips. Four years of tips.', 'female_adult_01'),
  // tier 1
  m('Hal Dimmock', 55, 'dentist', 'Kelowna', 'pride', 26000, 'office', { hair: 'side', skin: 0, top: 'suit', glasses: 1 }, 'to beat his brother', 'I haven\'t told my brother. You can put that in the record.', 'suit_m5'),
  m('Rosa Quill', 63, 'runs a flower shop', 'Victoria', 'warmth', 22000, 'shop', { hair: 'bun', skin: 2, top: 'cardigan' }, 'to hand the shop to her girls', 'There is no shop. It\'s a phone store now.', 'female_adult_09'),
  m('Dev Anand Roy', 41, 'taxi owner', 'Richmond', 'fear', 19000, 'hall', { hair: 'flat', skin: 3, top: 'coat', stache: 1 }, 'a second cab', 'I sold the first cab to cover it.', 'male_adult_07'),
  m('Peg Thorsen', 58, 'hockey rink manager', 'Prince George', 'greed', 24000, 'office', { hair: 'bob', skin: 0, top: 'coat', brow: 2 }, 'a new ice machine', 'That was the rink\'s money. I put it in my own name, so it\'s my own fault, they say.', 'female_adult_07'),
  m('Leonard Moy', 66, 'retired machinist', 'New Westminster', 'pride', 28000, 'kitchen', { hair: 'bald', skin: 2, top: 'overall', glasses: 1 }, 'his pension, doubled', 'I checked your arithmetic. It was good arithmetic.', 'male_adult_05'),
  m('June Hathersage', 52, 'choir director', 'Kamloops', 'fear', 21000, 'hall', { hair: 'curls', skin: 3, top: 'dress' }, 'a proper organ', 'We sing without one. It sounds all right.', 'female_adult_11'),
  // tier 2
  m('Father Emmet Sallow', 64, 'parish priest', 'Mission', 'warmth', 74000, 'church', { hair: 'side', skin: 0, top: 'collar' }, 'the church roof', 'It rains on the left side. We sit on the right.', 'suit_m1'),
  m('Gloria Van Tassen', 59, 'car dealer', 'Abbotsford', 'pride', 96000, 'office', { hair: 'big', skin: 1, top: 'suit' }, 'to be first', 'I sell used cars. I should have known the voice.', 'suit_f3'),
  m('Otis Greer', 70, 'cattle rancher', 'Williams Lake', 'greed', 110000, 'farm', { hair: 'hat', skin: 1, top: 'coat', stache: 1 }, 'the next valley over', 'They\'re building condos on it now.', 'male_adult_03'),
  m('Dr. Lin Castellan', 48, 'surgeon', 'West Vancouver', 'fear', 120000, 'office', { hair: 'bun', skin: 2, top: 'suit', glasses: 1 }, 'to retire at fifty', 'I\'m sixty next year. I start at six tomorrow.', 'female_adult_05'),
  m('Birdie Novak', 81, 'won the lottery once', 'Penticton', 'warmth', 88000, 'kitchen', { hair: 'big', skin: 0, top: 'dress', glasses: 1 }, 'someone to talk to', 'Is he the one with the nice voice? Hello, dear.', 'female_adult_09'),
  m('Stan Kowalchuk', 57, 'union treasurer', 'Trail', 'pride', 130000, 'hall', { hair: 'flat', skin: 0, top: 'overall', stache: 1, brow: 2 }, 'the strike fund', 'Three hundred families. I read them the balance out loud.', 'suit_m7'),
];
export const AGENTS = [
  m('Pat Smith', 40, 'just a regular investor', 'downtown', 'greed', 30000, 'office', { hair: 'side', skin: 1, top: 'suit' }, '', ''),
  m('Chris Jones', 38, 'says "homemaker"', 'an office, by the sound', 'pride', 45000, 'office', { hair: 'bob', skin: 2, top: 'suit', glasses: 1 }, '', ''),
  m('Lee Brown', 44, 'a person with money', 'Vancouver, probably', 'warmth', 90000, 'office', { hair: 'flat', skin: 0, top: 'suit' }, '', ''),
];
export const DEALS = [
  { tick: 'MUD', name: 'Lucky Mud Gold', blurb: 'A gold mine near Hope. There is a hole. There is no gold.', rule: '', news: ['Lucky Mud says hole "getting deeper"', 'Geologist seen smiling near Hope', 'Lucky Mud buys second shovel'] },
  { tick: 'FIZZ', name: 'Pacific Fizz', blurb: 'Seltzer from a glacier. The glacier belongs to someone else.', rule: 'It fizzes. The price jumps hard, both ways.', news: ['Fizz "in talks" with a restaurant', 'Glacier declines to comment', 'Pacific Fizz hires a man with a truck'] },
  { tick: 'SUBM', name: 'Prairie Submarine', blurb: 'Tourist submarines for Saskatchewan. Two investors have asked about the sea.', rule: 'It dives, then comes back up. Once.', news: ['Submarine "ahead of schedule"', 'Saskatchewan "very interested" in depth', 'Periscope arrives by bus'] },
  { tick: 'HAIR', name: 'Follicle Dynamics', blurb: 'A cure for baldness. The chairman wears a hat.', rule: 'People are touchy about hair. You get two chances, not three. Cheques run half as big again.', news: ['Test rabbit now "too hairy"', 'Chairman keeps hat on', 'Follicle rents a laboratory, by the hour'] },
  { tick: 'MOON', name: 'Lunar Cement', blurb: 'Concrete, for the moon. It is the biggest deal the street has ever seen.', rule: 'No gravity. It climbs faster, and the quiet lasts half as long.', news: ['Moon "still available", says Lunar', 'Cement mixer passes altitude test', 'Lunar books a rocket, pending rocket'] },
];
export const TOYS = [
  { id: 'moose', name: 'A stuffed moose', bio: 'Head only. The rest is extra. Callers can hear it, somehow.' },
  { id: 'fax', name: 'A gold fax machine', bio: 'Nobody has your number. It hums beautifully.' },
  { id: 'lobster', name: 'A tank of lobsters', bio: 'You named them all. You can\'t eat them now.' },
];
export const HINTS = { greed: 'They want to hear about money. Numbers fits.', fear: 'They are afraid of missing out. Hurry fits.', pride: 'They want respect. Flatter fits.', warmth: 'They want company. Befriend fits.' };
export const CREW = [
  { id: 'dot', name: 'Dot Mazur', bio: 'Called bingo for thirty years. Nobody hangs up on Dot.', cost: 6000, pull: .45, heat: 1, look: { hair: 'curls', skin: 0, top: 'dress', glasses: 1 } },
  { id: 'gord', name: 'Little Gord', bio: 'Six foot six. Cries on the phone when he needs to.', cost: 14000, pull: .7, heat: 3, look: { hair: 'flat', skin: 1, top: 'suit', brow: 2 } },
  { id: 'pat', name: 'Sister Agnes', bio: 'Left the convent. Kept the voice.', cost: 40000, pull: 1.0, heat: 2, look: { hair: 'bun', skin: 2, top: 'collar' } },
  { id: 'rex', name: 'Rex Valentine', bio: 'Radio voice, no radio job. Sells louder than the law allows.', cost: 90000, pull: 1.6, heat: 6, look: { hair: 'big', skin: 3, top: 'suit', stache: 1 } },
];
// What the money was for, as a sentence.
export const wanted = m => m.why.startsWith('to ') ? `They wanted ${m.why}.` : `It was for ${m.why}.`;
