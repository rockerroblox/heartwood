<div align="center">

<img src="docs/banner.webp" alt="Heartwood. Grow your family tree with your AI agent. Behind the title, a pastel fan chart of ancestors" width="100%">

<br><br>

**Drop one skill into your agent. A family tree opens. Watch your family fade in.**

[![Tests](https://img.shields.io/github/actions/workflow/status/rockerroblox/heartwood/test.yml?branch=main&style=for-the-badge&labelColor=2a2924&color=b9dbb4&label=tests)](https://github.com/rockerroblox/heartwood/actions/workflows/test.yml)
[![Stars](https://img.shields.io/github/stars/rockerroblox/heartwood?style=for-the-badge&labelColor=2a2924&color=dccb9c)](https://github.com/rockerroblox/heartwood/stargazers)
[![Agent Skill](https://img.shields.io/badge/agent-skill-b9dbb4?style=for-the-badge&labelColor=2a2924)](skills/heartwood/SKILL.md)
[![Node.js 20+](https://img.shields.io/badge/node-20%2B-afc7d5?style=for-the-badge&labelColor=2a2924&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Dependencies: none](https://img.shields.io/badge/dependencies-none-d8bdb9?style=for-the-badge&labelColor=2a2924)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-cfc5ae?style=for-the-badge&labelColor=2a2924)](LICENSE)

[![Reads the web with Context.dev](https://img.shields.io/badge/reads%20the%20web%20with-Context.dev-54774f?style=for-the-badge&labelColor=2a2924)](https://www.context.dev)

[**Start**](#start) · [**What you get**](#what-you-get) · [**How it works**](#how-it-works) · [**Context.dev**](#powered-by-contextdev) · [**Privacy**](#your-familys-data)

<br>

<img src="docs/demo.gif" alt="The tree grows ring by ring, then shows a great-grandfather, a map of origins, an illustrated story and the checklist" width="100%">

<sub>Everyone in this example family is invented. The photographs are real, and in the public domain.</sub>

</div>

## Start

**1. Add the skill**

```bash
npx skills add rockerroblox/heartwood
```

**2. Tell your agent**

```text
Open my family tree
```

That's all. The page asks you a few questions, and your agent gets to work. You need an agent that runs on your computer and [Node.js](https://nodejs.org) 20 or newer.

<details>
<summary>Install by hand, or just look around</summary>

<br>

Copy `skills/heartwood` into your agent's skills folder. For Claude Code that is `~/.claude/skills/heartwood`.

To see the example family, download this repository and run:

```bash
npm run demo
```

</details>

## What you get

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/stories.webp" alt="A story page with a photograph of arrivals at Ellis Island">
<h3>Stories with real pictures</h3>
Told like a magazine, with old photographs of the places. Each one says what a record proves, and what is still a family memory.
</td>
<td width="50%" valign="top">
<img src="docs/origins.webp" alt="A map with a circle for each homeland, sized by its share">
<h3>Where you come from</h3>
Follow your family from town to town on a map. Switch to Origins to see where each generation was born.
</td>
</tr>
<tr>
<td valign="top">
<img src="docs/checklist.webp" alt="A checklist of records with links to the sites that may hold them">
<h3>A checklist, with links</h3>
Some archives only let people in. Where the site allows it, the link opens with the search already filled in. Paste a screenshot, and your agent reads it and ticks it off.
</td>
<td valign="top">
<img src="docs/outline.webp" alt="A dashed outline of a person, with the best clue so far">
<h3>People you half remember</h3>
Sketch someone as "Grandad's sister who went to Canada". Your agent tries to find out who she was.
</td>
</tr>
<tr>
<td valign="top">
<img src="docs/branches.webp" alt="The family as branches growing upwards">
<h3>Two ways to see everyone</h3>
A fan chart, or branches that grow like a real tree. Colour them by grandparent, by origin or by how sure you are.
</td>
<td valign="top">
<img src="docs/tree.webp" alt="The fan chart, with a small pop-up asking for a record">
<h3>A nudge when it needs you</h3>
A small pop-up brings you the next record that would help most. Come back later, and watch the new people fade in.
</td>
</tr>
</table>

**Also in there:** well-known relatives with every step between you, a plan you can reorder, the original words of each record with a translation, and exports as a picture, a one-file family page or a GEDCOM file.

## How it works

```mermaid
flowchart LR
    A("You add<br/>what you know") --> B("Your agent<br/>makes a plan")
    B --> C("Context.dev reads<br/>the open web")
    B --> D("You open the sites<br/>that only let people in")
    C --> E("New people<br/>fade into the tree")
    D --> E
    E --> F("You keep them,<br/>or say not ours")
    F --> B
    classDef sand fill:#cfc5ae,stroke:#a8946b,color:#2a2924
    classDef green fill:#b9dbb4,stroke:#74a56c,color:#2a2924
    classDef blue fill:#afc7d5,stroke:#6c97af,color:#2a2924
    classDef rose fill:#d8bdb9,stroke:#bb8079,color:#2a2924
    class A,F sand
    class B,C green
    class D blue
    class E rose
```

It comes with guides for the **UK and Ireland, the United States, Poland, Galicia, Jewish families, and Russia and Ukraine**: which records exist, who keeps them, what the towns used to be called, and how names change between languages.

**It doesn't guess.** Your agent can only call something proven when a record backs it. Everything else is marked as likely, a lead or a family memory.

## Powered by Context.dev

<div align="center">

[![Get a free Context.dev key](https://img.shields.io/badge/Get%20a%20free%20key-context.dev-54774f?style=for-the-badge&labelColor=2a2924)](https://www.context.dev/dashboard/api-keys)

</div>

[**Context.dev**](https://www.context.dev) is how your agent reads the web. It searches and reads town histories, old newspapers, cemetery lists and archive guides, and turns each page into clean text.

- **No key needed to start.** You get a daily allowance.
- **A free key gives you more.** [Create one here](https://www.context.dev/dashboard/api-keys), then add it under **Family Tree → Connect Context.dev**.
- **It stays where it's allowed.** Before it reads a page, Heartwood checks a register of more than 200 archives and the site's own rules. If the rules aren't clear, it stays out and puts the record on your checklist instead.

## Your family's data

- Your tree and files are saved on your computer, in `~/Heartwood`.
- Your agent sees what you send it, so your AI provider does too. Web searches go to [Context.dev](https://www.context.dev), and picture searches go to Wikimedia Commons.
- Living people's full names are kept out of web searches and shared copies. Check a shared copy yourself before you post it.

## Good to know

- Many records aren't online, or cost money. Heartwood tells you where they are.
- AI misreads old handwriting. Look at the original before you trust a name.
- Some sites have rules about what you can do with their pages. Check them before you upload one.

## Credits

The fan chart is inspired by [Tyler Beauchamp's family tree](https://x.com/TylerJBeauchamp/status/2135126507156906114), and the stories and map by [Alex Volkov's family books](https://x.com/altryne/status/2135834412248174857). The archive register comes from the [Ethical Genealogy Agent Kit](https://github.com/starl3xx/ethical-genealogy-agent-kit). Everything else is listed in [NOTICE.md](NOTICE.md).

<div align="center">
<br>
<sub>MIT licence. Made with <a href="https://www.context.dev">Context.dev</a>.</sub>
</div>
