/* The cover's quotes, one a day in this order (cover.js, and the notification in sw.js). What they are about is Paul's own line (2026-12-28):
 * success is the only revenge. Reach the goal, and whoever looked down on you has nothing left to say. Add only
 * lines in that spirit, found under their author, book or film on Wikiquote or in a sourced article (not lines
 * that are only "attributed to" somebody). */
self.MorningQuotes = [
  ['I am the master of my fate: I am the captain of my soul.', 'William Ernest Henley'],
  ['Be not afraid of greatness.', 'William Shakespeare'],
  ['I can’t accept not trying.', 'Michael Jordan'],
  ['To strive, to seek, to find, and not to yield.', 'Alfred, Lord Tennyson'],
  ['Fortune favours the bold.', 'Virgil'],
  ['The reward of a thing well done is to have done it.', 'Ralph Waldo Emerson'],
  ['He who has begun has half done.', 'Horace'],
  ['Success is the only revenge.', 'Paul'],
  ['Everything I’m not made me everything I am.', 'Kanye West'],
  ['It is not the critic who counts.', 'Theodore Roosevelt'],
  ['I’ve failed over and over and over again in my life. And that is why I succeed.', 'Michael Jordan'],
  ['The best revenge is massive success.', 'Joe E. Lewis, and after him Frank Sinatra'],
  ['But still, like air, I’ll rise.', 'Maya Angelou'],
  ['The great pleasure in life is doing what people say you cannot do.', 'Walter Bagehot'],
  ['My head is bloody, but unbowed.', 'William Ernest Henley'],
  ['I came, I saw, I conquered.', 'Julius Caesar'],
  ['If there is no struggle there is no progress.', 'Frederick Douglass'],
  ['I am the greatest! I said that even before I knew I was.', 'Muhammad Ali'],
  ['It’s about how hard you can get hit and keep moving forward.', 'Rocky Balboa'],
  ['Living well is the best revenge.', 'George Herbert'],
  ['What does not kill me, makes me stronger.', 'Friedrich Nietzsche'],
  ['They can because they think they can.', 'Virgil'],
  ['The harder the conflict, the more glorious the triumph.', 'Thomas Paine'],
  ['The brick walls are there to give us a chance to show how badly we want something.', 'Randy Pausch'],
];

/* What the cover and the notification (sw.js) both say. */
(function (root) {
  'use strict';
  /* Pure: "Lovely Day - 2012 Remaster (feat. X)" reads "Lovely Day". */
  function shortTitle(t) {
    const s = String(t || '')
      .replace(/\s*[([](?:feat|ft|with)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s*[([][^)\]]*\b(?:remaster(?:ed)?|version|edit|mono|stereo)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s+-\s+[^-]*\b(?:remaster(?:ed)?|version|edit|mono|stereo|live)\b.*$/i, '').trim();
    return s || String(t || '');
  }

  /* Pure: the day's quote: the list in order, one a day, so it comes back only after the whole list. */
  const quoteOf = (list, date) => list[Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5) % list.length];

  root.MorningLines = { shortTitle, quoteOf };
})(self);
