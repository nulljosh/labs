# Why chudflare

## The problem

A small site has two bad days. The server falls over, or bots eat it. The usual fix is to hand every visitor to a very large company, which then reads all your traffic.

## The idea

Put one small program in front of your own server, on a machine you control.

- It saves copies of pages. When the server stops answering, visitors still get them.
- It limits how fast one visitor can ask, and blocks by address, path or agent.
- It can ask a browser to do a small sum before coming in. No picture puzzles, nothing stored about the person.
- It reads an access log and says what each bot cost in bandwidth, on your machine.

## Choices

- One binary. The only dependency outside Go's standard library is the certificate package from the Go team.
- Certificates are asked for on a schedule, never because a visitor turned up.
- A saved page is never served to someone it was not meant for. When in doubt, it is not saved.
- The dashboard stays on localhost unless you set a token.

## What it is not

It is not a global network. It runs where you put it, so faraway visitors get no nearby copy, and a flood bigger than your line still wins. For that you want Cloudflare or one of its rivals.

## Where it could go

Hosted reports are listed as "not yet" on the site. Nothing else is promised.
