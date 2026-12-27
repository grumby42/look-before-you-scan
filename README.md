# Look Before You Scan

A free, single-file web page that shows what a QR code would do, without opening it.

**Status:** version 0.1: the Inspector core, Seniors and Family views, lesson cards with harmless samples, the practice game, Kids mode, printables and the Facilitator view.

## What it does

- Reads a code from a photo, a pasted screenshot or the camera.
- Names the type of code, says what a phone would do with it, lists warning signs, and gives one recommended action.
- Seniors view uses large type with one line and one reason. Family view adds a question to talk about. Read aloud uses only voices that run on the device.
- 24 short lesson cards, 23 of them with a harmless sample to inspect.
- Spot the trap: each game shuffles 12 scenes with equal numbers of scan, check first and walk away, and replays missed ones.
- Kids mode has its own lessons and nine-scene game, with no camera, photo reading or outside links.
- A five-question before-and-after check. Only the two scores are stored, in the browser.
- Three one-page printables and a 20 minute facilitator guide.
- Analyst view adds parsed fields, rule IDs with evidence, defanged text and raw bytes.

## Limits

It cannot prove that a code is harmless. It reads only what is written in the code, so it cannot see where a link forwards. It does not join linked sets of codes (structured append); it says when it could not read all of a code. In a crowded picture it can miss a code, so crop to one code to be sure. Some sign-in and phone setup formats are not recognized.

## Privacy

Nothing leaves the device. There are no accounts, cookies, analytics or network requests, and a Content Security Policy tells the browser to block requests from the page's scripts. Only the chosen view, game progress and check scores are stored, in the browser.

## Use it

Open `index.html` in a browser. The camera needs a secure address (https), so some browsers block it when the file is opened directly; choosing a photo works either way. Add `#self-test` to the address to run the built-in checks. To host it, turn on GitHub Pages for the `main` branch, root folder.

## Build and test

    npm install --ignore-scripts
    npm run build
    npx playwright install chromium
    npm test

`node build.mjs some/folder` writes a stamped copy of the page and its source to that folder.

## Sources for technical details

- Sign-in formats: [Google Threat Intelligence on device-link codes](https://cloud.google.com/blog/topics/threat-intelligence/russia-targeting-signal-messenger), [Telegram QR login](https://core.telegram.org/api/qr-login), [unofficial Discord documentation](https://docs.discord.food/remote-authentication/desktop)
- Passkey codes and proximity: [FIDO Alliance working draft](https://fidoalliance.org/specs/hybrid/proximity-exchange-protocol-v1.0-wd-20260717.html)
- Browser barcode support: [MDN compatibility data](https://chromium.googlesource.com/external/github.com/mdn/browser-compat-data/+/HEAD/api/BarcodeDetector.json)
- Consumer advice: [FTC](https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information)

One sign-in pattern (`wa.me/settings/linked_devices`) is not confirmed by its maker and is labeled that way in Analyst view.

## Credits

By Ted Gransbury. Made with AI assistance (Claude). MIT license. QR reading by [jsQR](https://github.com/cozmo/jsQR) 1.4.0, Apache License 2.0, included in `vendor/` and changed at build time to report codes it cannot fully read (see `build.mjs`).

Build SCAN-20261227-0612Z | Stamped 2026-12-27T06:12:27Z
