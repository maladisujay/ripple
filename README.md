# Ripple

A Jira app that shows what a design change does before anyone builds it.

Someone comments on a ticket: "Make the photo bigger." On a phone, that pushes everything below it down, and at some point the booking button leaves the screen. Ripple lets you drag the photo on the screenshot itself, tells you when the button is gone, and suggests layouts where both fit.

![Ripple with a 380 px photo and a sale banner. The button is 128 px too low, and three layouts that fit are listed below.](preview.png)

[Watch the demo (2:42)](https://youtu.be/ddE4MDslYS4)

Built on Atlassian Forge for Codegeist 2026, in the category Apps for Business Teams.

## What it does

- **Tries the change.** Pick a phone screenshot attached to the ticket and drag the photo. Ripple measures how far down the button ends up and whether it's still on the first screen.
- **Suggests layouts that fit.** Up to three, each with its trade-off: a smaller photo, the button moved up, or the banner moved down.
- **Checks the banner's colors.** White text on yellow gets a warning.
- **Keeps the decision.** The designer gets the order, the sizes, the reason, and a line that says when the page is right.
- **Notices when it's out of date.** If the design is edited later, the old decision is flagged when someone opens it again.
- **Compares two other details.** The venue on an event page, guest pass and reminder, and the price at checkout after a discount. You type these in. Ripple doesn't read them from the picture.

## Run it on your computer

You need Node.js 24. No Jira site or Forge account is needed for this part.

```sh
npm ci
npm test
npm run try
```

Then open:

| Address | What you get |
|---|---|
| http://127.0.0.1:8791 | The travel sample |
| http://127.0.0.1:8791/?home | The start page, where you can open your own screenshot |
| http://127.0.0.1:8791/?ticket | A pretend Jira ticket with an attachment |

This version uses a stand-in for Jira and for Forge storage. Decisions last until you reload.

To run the browser checks, keep that server running, install Google Chrome, and use a second terminal. They save screenshots in `shots/`, so create that folder first.

```sh
mkdir -p shots
node dev/shots.mjs
node dev/keyboard.mjs
node dev/images.mjs
node dev/details.mjs
node dev/fit.mjs
node dev/proportions.mjs
```

## Put it in your own Jira

`manifest.yml` contains the ID of my app. Register your own copy first:

```sh
npm install -g @forge/cli
forge login
forge register
npm run build
forge deploy
forge install
```

Then open **Apps > Ripple** in Jira, or **View app actions > Ripple** in a ticket.

## Where things are

| Path | What's in it |
|---|---|
| `src/engine.js` | The layout engine: section detection, measuring, contrast and suggestions |
| `src/model.js` | Default rules and input checks |
| `src/details.js` | The venue and price checks |
| `src/service.js` | Permissions, versions and saving |
| `src/jira.js`, `src/index.js` | Reading Jira, and the Forge entry point |
| `ui/` | The screens, in React and Canvas |
| `dev/` | The local version and the browser checks |

There is no AI model in the app. The same change always gives the same result.

On save, the Forge function reads the ticket as the signed-in person, checks what they may do and repeats the calculation. A decision that breaks the rules can't be saved from the browser. If two people save at once, one save goes through and the other person sees the newer decision.

Ripple asks for two permissions, `read:jira-work` and `storage:app`. It never writes to Jira, and it has no outside server. See [PRIVACY.md](PRIVACY.md).

## What it can't do

- It works with one column of sections, from top to bottom. Parts that sit side by side count as one section.
- It suggests where sections begin and end. A ridge in a mountain photo can fool it, so check the lines.
- It can only check the colors of a banner it draws itself, not text that's already in the screenshot.
- Images have to be upright PNG or JPEG files, under 3 MB and at least 160 px wide.
- Switching to another check clears changes you haven't saved.
- On a new ticket, the price and venue checks start with example values. Replace them with your own before you save.

## Tests

`npm test` runs 38 tests. One builds 5,000 random layouts and checks that every suggestion keeps the button on the first screen. Others cover permissions, two people saving at once, and rounding to the cent.

I've used the app on my own Jira development site. No outside team has tried it yet.

## Credits

Made by Sujay Maladi. Claude and OpenAI Codex helped with the plan, the code, the tests and the texts. The example photos were generated with OpenAI. The typeface is [Inter](ui/Inter-LICENSE.txt).
