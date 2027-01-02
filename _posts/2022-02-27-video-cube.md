---
layout: post.njk
title: Video Cube
description: Stacking the frames of a video into a cube, and slicing through time
permalink: 2022/02/27/video-cube/
image: /img/social/video-cube.jpg
---

If you take all the frames of a video and stack them up, you get a cube. Two of the sides are the width and height of the picture, and the other one is time.
{:.lead}

Drag this one to turn it, and use the sliders to cut into it:

<video-cube>
  <video src="/assets/video-cube/skate.mp4" muted playsinline controls preload="auto"></video>
</video-cube>
<script type="module" src="/js/video-cube.js"></script>

The front is a normal frame of the video. The top and the side are a single row or column of pixels, and how they change over time. The background stays still so it turns into stripes, and the person on the skateboard becomes a ribbon.

The [full version][cube] is higher resolution, and has a few more videos to try. You can also use your own.

## Getting the frames

This started out as a [scrolling demo][scroll]. I wanted to make one of those pages where a video plays as you scroll, like the [AirPods Pro][airpods] one. They're usually made by downloading every frame as a separate image, and I wanted to see if I could do it with a single video file.

I'd [tried this before][video-stills] with a video decoder compiled to WebAssembly. Now there's [WebCodecs], which gives you access to the decoders that are already in the browser:

```js
const decoder = new VideoDecoder({
  output: async (frame) => {
    const bitmap = await createImageBitmap(frame);
    frame.close();
    self.postMessage(bitmap, [bitmap]);
  },
  error: console.error,
});

decoder.configure(config);
```

It only does the decoding, so you have to get the chunks of video out of the mp4 yourself. I used [MP4Box.js][mp4box] for that, and most of the code came from the [W3C samples][samples]. It all runs in a worker, which sends each frame back to the page.

## Making a cube

For scrolling, I kept an array of frames and drew the right one to a canvas. For the cube, they all go into one 3D texture. That's a WebGL 2 feature which is like a normal texture, but you look up a colour with `x, y, z` rather than `x, y`.

Each frame gets copied into the next layer:

```js
gl.texSubImage3D(
  gl.TEXTURE_3D, 0,
  0, 0, z,       // z is the frame number
  512, 512, 1,   // one layer
  gl.RGBA, gl.UNSIGNED_BYTE,
  bitmap
);
```

Then the shader is tiny. The position of a point on the cube is also where to find its colour:

```glsl
gl_FragColor = texture(cube, position + 0.5);
```

That means slicing doesn't need anything special. If you make the box smaller, its sides are in a different part of the texture, so you see what's inside.

The downside is memory. 512 frames at 512 × 512 is half a gigabyte, so it stops there, which is about 8 seconds of video at 60fps. The one on this page is an eighth of that.

## Other shapes

Once the video is in a texture, you can look at it through any shape you like.

This is the [time warp][texture]. It's flat, but the middle of the picture is from later in the video than the edges:

![A skateboarder stretched into a curve, in front of some bins and a shed that look normal](/img/video-cube/time-warp.jpg)

And this is a [spiral][spiral] that goes through the cube, [unrolled][spiral-flat] into strips:

![Strips of stripy colours, with the skateboarder appearing sideways every so often](/img/video-cube/spiral-flat.jpg)

People have been doing this kind of thing for a long time, before computers were involved. It's called slit-scan, and Golan Levin has a [big list][slit-scan] of examples.

## Links

- [Scrub][scrub] - all of the demos
- [Source code][source]
- [video-stills][video-stills] - the earlier version, with WebAssembly
- [An Informal Catalogue of Slit-Scan Video Artworks][slit-scan]

[scrub]: https://benjaminbenben.com/scrub/
[scroll]: https://benjaminbenben.com/scrub/?scroll
[cube]: https://benjaminbenben.com/scrub/?cube
[texture]: https://benjaminbenben.com/scrub/?texture
[spiral]: https://benjaminbenben.com/scrub/?spiral
[spiral-flat]: https://benjaminbenben.com/scrub/?spiral-flat
[source]: https://github.com/benfoxall/scrub
[video-stills]: https://github.com/benfoxall/video-stills
[airpods]: https://www.apple.com/uk/airpods-pro/
[WebCodecs]: https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API
[mp4box]: https://github.com/gpac/mp4box.js
[samples]: https://github.com/w3c/webcodecs/tree/main/samples
[slit-scan]: http://www.flong.com/archive/texts/lists/slit_scan/index.html
