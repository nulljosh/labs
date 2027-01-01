-- Cove. Ids of members come from the sign-in service. Times are ms since 1970.
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  town TEXT NOT NULL DEFAULT '', -- where they live, in their own words. Friends only.
  paused_until INTEGER NOT NULL DEFAULT 0,
  seen_at INTEGER NOT NULL DEFAULT 0, -- when they last opened News
  face TEXT, -- photo id of their picture
  birthday TEXT, -- 'MM-DD', only if they chose to share it. No year: nobody needs your age.
  created_at INTEGER NOT NULL
);
-- One row per pair, a < b. state is 'pending' or 'friends'.
CREATE TABLE IF NOT EXISTS friendships (
  a TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  since INTEGER, -- when the second yes came
  PRIMARY KEY (a, b)
);
CREATE INDEX IF NOT EXISTS friendships_b ON friendships(b);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  edited_at INTEGER,
  group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE, -- set when it was posted to a group, not to friends
  close INTEGER NOT NULL DEFAULT 0, -- 1 when it is only for the author's close friends
  pinned INTEGER NOT NULL DEFAULT 0 -- 1 on the one post its author keeps at the top of their own page
);
CREATE INDEX IF NOT EXISTS posts_author ON posts(author, id);
CREATE INDEX IF NOT EXISTS posts_group ON posts(group_id, id);
CREATE TABLE IF NOT EXISTS likes (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, member_id)
);
-- Posts someone kept to find again. Only the saver ever knows. A saved post shows only while they can still see it.
CREATE TABLE IF NOT EXISTS saves (
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (member_id, post_id)
);
-- A question on a post, two to four answers. One pick each, and who picked what is shown by name, never as a tally.
CREATE TABLE IF NOT EXISTS poll_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  label TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS poll_options_post ON poll_options(post_id, position);
CREATE TABLE IF NOT EXISTS poll_picks (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  option_id INTEGER NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, member_id)
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  edited_at INTEGER
);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id, id);
-- A block hides two people from each other, both ways.
CREATE TABLE IF NOT EXISTS blocks (
  blocker TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  blocked TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker, blocked)
);
CREATE INDEX IF NOT EXISTS blocks_blocked ON blocks(blocked);
-- kind is 'post', 'reply', 'message', 'event' or 'member'. No copy of what was written is kept here: if its author deletes it, it is gone.
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  about TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'open',
  resolution TEXT,
  created_at INTEGER NOT NULL,
  closed_at INTEGER,
  UNIQUE (reporter, kind, target_id)
);
CREATE INDEX IF NOT EXISTS reports_open ON reports(state, id);
-- Messages between two friends. Shown only while they are friends.
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL, -- a post passed along; shown only while the reader can see that post
  edited_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_to ON messages(to_id, from_id, id);
CREATE INDEX IF NOT EXISTS messages_from ON messages(from_id, to_id, id);
-- When a member last opened their thread with someone.
CREATE TABLE IF NOT EXISTS thread_reads (
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  other_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (member_id, other_id)
);
-- Photos. The picture itself lives in the PHOTOS bucket under the same id. kind is 'post' or 'face'.
-- A post photo with no post_id and no message_id was uploaded and not used yet. One with a message_id was sent in a message.
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
  message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'post',
  position INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  words TEXT NOT NULL DEFAULT '' -- what is in the photo, for someone who can't see it
);
-- The picture itself. Gone whenever its row in photos goes, however that row went.
CREATE TABLE IF NOT EXISTS photo_files (
  id TEXT PRIMARY KEY,
  data BLOB NOT NULL
);
CREATE TRIGGER IF NOT EXISTS photos_gone AFTER DELETE ON photos BEGIN
  DELETE FROM photo_files WHERE id = OLD.id;
END;
CREATE INDEX IF NOT EXISTS photos_post ON photos(post_id, position);
CREATE INDEX IF NOT EXISTS photos_message ON photos(message_id);
CREATE INDEX IF NOT EXISTS photos_owner ON photos(owner, created_at);
-- Groups: a few people, one shared feed. Anyone in can invite their own friends; the invited person has to say yes.
CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  owner TEXT NOT NULL REFERENCES members(id),
  created_at INTEGER NOT NULL
);
-- state is 'in', 'asked' (invited, not answered) or 'no' (said no; kept so they aren't asked again).
CREATE TABLE IF NOT EXISTS group_members (
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  invited_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  quiet INTEGER NOT NULL DEFAULT 0, -- your own choice to keep this group out of Home; nobody else is shown it
  PRIMARY KEY (group_id, member_id)
);
CREATE INDEX IF NOT EXISTS group_members_member ON group_members(member_id, state);
-- Events: a date, a place, and who's coming. For the friends the host picked, or for one group.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  place TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  starts_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  moved_at INTEGER -- when the host last changed the time or the place, so guests hear about it
);
CREATE INDEX IF NOT EXISTS events_host ON events(host, starts_at);
-- One row per invited person; answer is NULL until they say 'yes', 'maybe' or 'no'. Group events get a row when someone answers.
CREATE TABLE IF NOT EXISTS event_guests (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  answer TEXT,
  created_at INTEGER NOT NULL,
  answered_at INTEGER,
  PRIMARY KEY (event_id, member_id)
);
CREATE INDEX IF NOT EXISTS event_guests_member ON event_guests(member_id);
-- Close friends: the friends you picked for posts that aren't for everyone. Only the owner sees the list.
CREATE TABLE IF NOT EXISTS close_friends (
  owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  friend TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (owner, friend)
);
CREATE INDEX IF NOT EXISTS close_friends_friend ON close_friends(friend);
-- Invite links: one use, one week. Only a hash of the link is kept, so the table can't be used to get in.
CREATE TABLE IF NOT EXISTS invite_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hash TEXT NOT NULL UNIQUE,
  owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS invite_links_owner ON invite_links(owner, created_at);
-- Mutes: still friends, but their posts stay out of your feed. They aren't told.
CREATE TABLE IF NOT EXISTS mutes (
  owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  muted TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (owner, muted)
);
