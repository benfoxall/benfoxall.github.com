---
layout: post.njk
title: Communicating with QR Codes (and gamepads)
description: A talk about getting data in and out of a browser without a network
permalink: 2026/09/10/communicating-with-qr-codes/
image: /img/social/gamepad-camera.jpg
---

<iframe style="display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border: 0" src="https://www.youtube-nocookie.com/embed/jo4f02uHxZQ" title="Communicating with QR Codes - Ben Foxall, BSides Belfast" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>

I gave a talk at [BSides Belfast][bsides] about sending data with QR codes and some other ways to get it in and out of a browser.
{:.lead}

## QR codes

This talk covered [offline QR codes][offline]. I talked about three different ways to send data between devices:

- **One code** - put the data in a url. If a device has a display it can send data, even if it's offline.
- **Lots of codes** - split a file into chunks and animate them. With [fountain codes][fountain] it doesn't matter if the scanner misses some.
- **Codes in both directions** - point two screens and cameras at each other. This is slow (5 KB took 23 seconds in the talk), but it's enough to set up a WebRTC connection, which is much faster.

## Other inputs

A new thing I was looking into before this talk was using other inputs into a browser to send information. There are a lot of them: camera, microphone, Bluetooth, USB, serial, MIDI, gamepads. You can even use them to reach other networks. In the talk I used Web Bluetooth to send a message over a [Meshtastic][meshtastic] radio mesh.

## Pretending to be a gamepad

The one I had a lot of fun with was the Gamepad API. The browser only knows something is a gamepad because the device says so, so the weekend before the talk, I wrote some firmware for a [little camera board][openmv] that makes it show up as a game controller.

![Gamepad Camera page, with the stick positions at the top and a pixelated picture of me with my arms up below](/img/qr-gamepads/gamepad-camera.jpg)

It sends a picture by moving the sticks:

- The **left stick** is a position in the image
- The **right stick and triggers** are the colours, four pixels at a time
- The **buttons** are for syncing, like "this is a new frame"

Each value has enough precision to hold a 16-bit colour, so the page can turn it back into a pixel:

```js
const pad = navigator.getGamepads()[0];

// -1 to 1, back to 16 bits
const v = Math.round((pad.axes[2] + 1) / 2 * 65535);

const r = v >> 11;         // 5 bits
const g = (v >> 5) & 63;   // 6 bits
const b = v & 31;          // 5 bits
```

Pages can talk back too, because gamepads can rumble. The start button on the page sends a rumble, and the board takes that as the signal to start scanning.

It's a terrible webcam, at around 0.05 frames per second, but it does work.

## Permission dialogs

The interesting thing is that using the Gamepad API lets you avoid the browser's permission dialog. If I'd connected to the same board with something like WebUSB, I'd have been asked to pick the device and approve it first.

Most other inputs have a prompt like this, though they ask in different ways:

![Chrome's prompts for camera, location, fonts, Bluetooth, USB, clipboard and files, next to a gamepad page with no prompt](/img/qr-gamepads/permissions.jpg)

Camera, location, fonts and clipboard are a question about the site. For Bluetooth, USB and serial you have to pick a device too.

Gamepads don't have a prompt at all. I guess you just want to play a game. But it means that page was getting a live picture from a device I'd plugged in, and the browser never asked me about it.

One gotcha: browsers don't tell a page about a gamepad until you've pressed a button or moved a stick. That doesn't help much here, because the board can press its own buttons.

## Links

- [Gamepad Camera][gamepad] - the page from the talk (you'd need the board for it to do anything)
- [Offline QR Codes][offline] - more about the QR code side, with demos
- [QR-TX][qrtx] - chat, speed test and video call over QR codes
- [qrss][qrss] - send files with animated QR codes

[bsides]: https://bsidesbelfast.org
[offline]: /2025/08/19/offline-qr-codes/
[fountain]: https://divan.dev/posts/fountaincodes/
[meshtastic]: https://meshtastic.org/
[openmv]: https://openmv.io/products/openmv-ae3
[gamepad]: https://benjaminbenben.com/gamepad-webcam/
[qrtx]: https://remotehack.space/QR-TX/
[qrss]: https://qrss.netlify.app/
