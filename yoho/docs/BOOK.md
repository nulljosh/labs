# The Yoho Book

## What is a database?
A database is a program that remembers for you.

You give it something and a name for it. Later, even after the power has been off, you ask by name and get it back.

The hard part is the word "after".

## Start with a file.
The simplest way to remember is to write it down.

Yoho writes to one file. Each thing you save becomes one line: the name, then the thing.

## Only add.
Changing the middle of a file is risky. If the power fails halfway, both the old and the new are gone.

So Yoho never changes a line. A newer line for the same name simply wins.

## Forgetting is writing.
How do you delete from a file you only add to?

You add a line that says this name is now empty.

## When is it really saved?
Your computer is polite and a bit dishonest. It says "saved" while the words are still on their way.

Yoho waits until the drive itself has them. It is slower, and it is true.

## The broken last line.
Pull the plug during a write and the last line stops halfway.

Nobody was told it was saved. Each line starts with a checksum of itself, so Yoho knows a broken one when it sees it. It cuts that line off and carries on.

## All or nothing.
Some changes only make sense together. Take money from one jar, put it in another.

Yoho writes them as a single line. The whole line arrives, or none of it does.

## Remember where, not what.
Reading the whole file for one thing is slow. Keeping everything in memory is costly.

So Yoho keeps a note of where each newest line starts and how long it is. Then it reads just that.

## The pile grows.
Every old version is still in the file, taking up room.

Compaction copies only the newest lines into a new file.

## Swap, never overwrite.
The new file takes the old one's name in a single step.

Before the step you have the old file. After it you have the new one. There is no in between.

## The name.
Yoho is a national park in BC. High on one of its ridges is the Burgess Shale.

Mud buried small animals there, layer on layer. Half a billion years later you can still read what was put in.

## Asking.
Getting by name is not enough. You want every poem by Ada, best first.

So you say it: where name is Ada, linked by author, sort by stars highest first. Each step takes what the last one found.

## What comes next.
A server, so many programs can share one file. Then a second engine built on a tree, to see which is faster.
