# Heartwood

**Drop one skill into your agent. A family tree creator opens. Watch your family fade in.**

You add what you know. Your agent does the research, and every person it finds joins the tree in front of you, with the record that proves it.

![The fan chart with an invented example family](docs/fan.png)

## Start

1. Copy `skills/heartwood` into your agent's skills folder. For Claude Code that is `~/.claude/skills/heartwood`.
2. Say: **"Open my family tree."**

That's all. You need an agent that runs on your computer and [Node.js](https://nodejs.org) 20 or newer. There is nothing else to install.

Just want to look? Run `npm run demo`. Everyone in that family is invented.

## What you get

- **Tree**: a fan chart, or branches that grow like a real tree. Zoom in and the names appear.
- **Stories**: told like a magazine, with old photographs of the places.
- **Places**: follow your family from town to town on a map. Switch to Origins to see where each generation was born.
- **Records**: the original words, a translation, and where to find the paper.
- **Famous**: well-known relatives, with every step between you.
- **Plan**: what your agent is doing and what comes next. Reorder or skip steps.
- **Checklist**: the records your agent needs and can't open itself, each with its links. Paste a screenshot, and your agent reads it and ticks it off. The best one to do next pops up in the corner.
- **Outlines**: sketch someone by role, like "Grandad's sister", and your agent tries to find out who they were.
- **While you were away**: come back and watch the new people fade in.
- **Save and share**: a picture, a family page in one file, or a GEDCOM file for other programs.

It has guides for the UK, the US, Poland, Galicia, Jewish families, and Russia and Ukraine.

## Who reads what

**[Context.dev](https://www.context.dev) reads the open web for your agent.** It searches, reads town histories, old newspapers and archive guides. It works without a key, up to a daily limit. A free key gives you more.

**You open the sites that only let people in**, such as FamilySearch, Ancestry, Geneteka and JewishGen. Heartwood never opens those by itself. It checks a register of more than 200 archives and each site's own rules before it reads a page, and it stays out if the rules are not clear.

## Your family's data

- The tree and your files are saved on your computer, in `~/Heartwood`.
- Your agent sees what you send it, so your AI provider does too. Web searches go to Context.dev, and picture searches go to Wikimedia Commons.
- Living people's full names are kept out of web searches and out of shared copies. Check a shared copy yourself before you post it.

## What it can't do

- Many records are not online, or cost money. Heartwood tells you where they are.
- AI misreads old handwriting. Look at the original before you trust a name.

MIT licence. [Credits](NOTICE.md).
