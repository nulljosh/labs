// The same page on the same day as ios/App/Tips.swift. test.mjs checks the same dates.
export const tipOn = (tips, date) => {
  const day = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2027, 0, 1)) / 864e5;
  return tips[((day * 27) % tips.length + tips.length) % tips.length];
};
export const topics = {   // name, icon
  flip: ['Flips', 'refresh-cw'], side: ['Quick cash', 'zap'], online: ['Internet money', 'globe'], business: ['Start something', 'lightbulb'],
  sell: ['Sell anything', 'tag'], deals: ['Deals', 'scissors'], big: ['Get properly rich', 'crown'], traps: ['Traps', 'triangle-alert'],
};
