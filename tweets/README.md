# Tweets

The tweets you saved, as a map you can search. A small Mac app and a single web page.

![Searching and opening a tweet](docs/tweets.png)

The picture uses made-up sample tweets.

## Install

```sh
git clone https://github.com/nulljosh/labs
cd labs/tweets && sh scripts/install.sh
```

Needs macOS 13 or later, Node and Apple's command line tools.

## Your own tweets

Put a `tweets.json` in the repo folder and run the install again. It is ignored by git and never leaves your Mac.

```json
[{"id": "1789000000000000000", "handle": "someone", "name": "", "date": "2026-12-01",
  "text": "The tweet.", "notes": ["why you kept it"], "topics": [], "saved": ""}]
```

## Features

- Search across words, people and notes
- Topics in colour, one tap to filter
- Lines between related tweets
- Arrow keys, `/` to search, `+` `-` `0` to zoom
- Light and dark

MIT.
