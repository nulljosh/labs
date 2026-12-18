<img src="icon.svg" width="80" style="border-radius:18px">

# Hormuz

![version](https://img.shields.io/badge/version-v1.0.0-blue) ![license](https://img.shields.io/badge/license-MIT-green) [![GitHub](https://img.shields.io/badge/GitHub-nulljosh%2Fhormuz-black?logo=github)](https://github.com/nulljosh/labs/tree/main/hormuz)

This started as a joke. The Strait of Hormuz never closes, so here is a site that always says open. Then in February 2026 it closed, and the joke was wrong. Now the site counts ships and tells the truth.

Hormuz checks. Live map of the strait, live WTI crude price with a daily/monthly/yearly chart, a long/short momentum read, and the actual answer, computed from real ship counts.

**[hormuz.jaybulb.com →](https://hormuz.jaybulb.com)**

<img src="progress.svg" width="460">

## Features

- **Live map.** The strait itself, Google Maps embed.
- **Open or closed.** Computed from IMF PortWatch daily transits, not the headline.
- **Oil price.** WTI crude, daily/monthly/yearly, drawn live.
- **Long or short.** A momentum read off the chart you're looking at.
- **85 tiles.** One for each ship on a normal day, lit for the ones that still get through.
- **The story.** How it shut, date by date.

## Platforms

| | |
|---|---|
| Web | This repo, deployed to Cloudflare Workers |

## API

```
GET /api/status          → { open, transits_per_day, baseline_per_day, as_of, last_closure, note, source, history }
GET /api/oil?range=5d    → { price, prevClose, timestamps, closes }
```

`range` is `5d`, `1mo`, or `1y`.

## Running locally

```bash
npx wrangler dev
```

## Deploying

```bash
npx wrangler deploy
```

## Architecture

<img src="architecture.svg" width="600">
