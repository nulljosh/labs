// Maud Pell of the Securities Commission. She comes by after every deal, and she has a reason.
// A scene is what she says and what you can say back. heat is what your answer does.
import { MARKS, CREW } from './cast.js';
const owed = s => s.victims.filter(v => !v.paid).sort((a, b) => b.lost - a.lost)[0];
export function scene(s) {
  const v = owed(s), who = v && MARKS[v.id].name, last = CREW.find(c => c.id === s.crew[s.crew.length - 1]);
  return [
    { lines: ['You did not hear her come in.', '"Maud Pell. Securities Commission. That\'s a nice lamp."', '"I like to meet people early. Later on they have lawyers."'], say: [
      { t: 'Offer her a coffee', heat: -3, back: '"I brought my own. But thank you. Mostly people offer me shares."' },
      { t: 'Say nothing', heat: 0, back: '"That\'s all right. I\'m patient. It\'s most of the job."' }] },
    { lines: ['She is looking at your names board.', '"My father bought into a silver mine in 1961. Whistle Creek. There was a hole. I\'m told there was a lovely brochure."', '"He kept the certificate in the cutlery drawer. We saw it every night at supper."'], say: [
      { t: 'Ask what he lost', heat: -4, back: '"The boat. Then the house. Then he stopped whistling. You don\'t notice that one until later."' },
      { t: 'Say he should have read it', heat: 4, back: '"He read it every night. That was the trouble."' }] },
    { lines: ['She has brought a photograph of a chair.', '"It\'s in my office. It is for the first person on your floor who comes and sits in it."', '"After that it\'s only a chair."'], say: last ? [
      { t: `Give her ${last.name}`, heat: -30, gave: last.id, back: `"${last.name} came quietly. I gave them the good tissues." There is an empty desk tonight.` },
      { t: 'Show her the door', heat: 3, back: '"I know where it is. I\'ll be using it again."' }] : [
      { t: 'Say you work alone', heat: 0, back: '"Yes. I can see that. It makes for a short list."' }, { t: 'Ask if it is comfortable', heat: -4, back: '"No," she says. She almost smiles.' }] },
    { lines: v ? ['She does not say hello.', `"I phoned ${who} this morning. We talked for an hour."`, '"They asked if you were all right. I didn\'t know what to tell them."'] : ['She does not say hello.', '"I phoned everyone on your list. Not one complaint."', '"I\'ve never had that before. It\'s keeping me up."'], say: v ? [
      { t: 'Ask how they are', heat: -5, back: '"Wearing a coat indoors." She writes down that you asked.' },
      { t: 'Say it was only business', heat: 5, back: '"I\'ll quote you on that," she says, and presses hard with the pen.' }] : [
      { t: 'Tell her to get some rest', heat: -6, back: '"You first," she says.' }] },
    { lines: ['She has left her folder outside.', '"This is the Whistle Creek certificate. One thousand shares of a hole. It was in his coat."', '"Would you hold it for me? I\'d like somebody else to have it for a while."'], say: [
      { t: 'Take it', heat: -5, cert: 1, back: '"There. It doesn\'t weigh anything, does it? He never got over that."' },
      { t: 'Leave it in her hand', heat: 0, back: '"No," she says. "Nobody takes one, once they know."' }] },
  ][s.deal];
}
