// Camping every month: photo strips, walk profiles, trip stops & the eclipse scrubber
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const strip of document.querySelectorAll(".camp-strip")) {
  const list = strip.querySelector("ul");
  const prev = strip.querySelector(":scope > .prev");
  const next = strip.querySelector(":scope > .next");
  const go = (dir) =>
    list.scrollBy({ left: dir * list.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });
  const update = () => {
    prev.hidden = list.scrollLeft < 8;
    next.hidden = list.scrollLeft + list.clientWidth > list.scrollWidth - 8;
  };

  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  list.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(list);
  update();
}

// play clips only while they're on screen
const clips = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    }
  },
  { threshold: 0.6 }
);
for (const video of document.querySelectorAll(".camp-clip video")) {
  if (calm) {
    video.controls = true;
  } else {
    clips.observe(video);
    video.onclick = () => (video.paused ? video.play() : video.pause());
  }
}

for (const walk of document.querySelectorAll("[data-walk]")) {
  const { xy, alt, km, day, links } = JSON.parse(walk.dataset.walk);
  const range = walk.querySelector("input");
  const profile = walk.querySelector(".camp-profile");
  const cursor = walk.querySelector(".cursor");
  const dot = walk.querySelector(".dot");
  const width = profile.viewBox.baseVal.width;
  const total = km.at(-1);

  const show = (i) => {
    dot.setAttribute("cx", xy[i][0]);
    dot.setAttribute("cy", xy[i][1]);
    const x = (km[i] / total) * width;
    cursor.setAttribute("x1", x);
    cursor.setAttribute("x2", x);
    range.value = i;
    walk.querySelector("output").textContent = `${km[i].toFixed(1)} km, ${alt[i]} m high`;
    walk.querySelector(".camp-link").href = links[day[i]];
  };

  range.addEventListener("input", () => show(+range.value));
  profile.addEventListener("pointermove", (e) => {
    const box = profile.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * total;
    const i = km.findIndex((k) => k >= at);
    show(i < 0 ? km.length - 1 : i);
  });
}

for (const trip of document.querySelectorAll("[data-stops]")) {
  const stops = JSON.parse(trip.dataset.stops);
  const dots = [...trip.querySelectorAll(".stop")];
  const img = trip.querySelector("img");
  let current = 0;

  const show = (i) => {
    current = (i + stops.length) % stops.length;
    const { name, said = "" } = stops[current];
    img.src = `/img/camping/${stops[current].img}`;
    trip.querySelector("b").textContent = name;
    trip.querySelector(".said").textContent = said;
    dots.forEach((d, n) => d.classList.toggle("on", n === current));
    trip.querySelector(".stop.on").parentNode.append(dots[current]); // draw on top
  };

  dots.forEach((d, i) => (d.onclick = () => show(i)));
  trip.querySelectorAll(".nav button").forEach((b) => (b.onclick = () => show(current + +b.dataset.step)));
  show(0);
}

for (const el of document.querySelectorAll("[data-scrub]")) {
  const video = el.querySelector("video");
  const range = el.querySelector("input");
  const seek = () => {
    if (video.duration) video.currentTime = (range.value / 1000) * video.duration;
  };

  // fetch the whole clip when it's first seen, so that scrubbing is instant
  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    const res = await fetch(video.src).catch(() => null);
    if (!res?.ok) return;
    const url = URL.createObjectURL(await res.blob());
    const playing = !video.paused;
    video.addEventListener(
      "loadedmetadata",
      () => {
        seek();
        if (playing) video.play().catch(() => {});
      },
      { once: true }
    );
    video.src = url;
    if (!playing) video.load();
  }).observe(video);

  range.addEventListener("input", () => {
    video.pause();
    seek();
  });
  video.addEventListener("timeupdate", () => {
    if (!video.paused) range.value = (video.currentTime / video.duration) * 1000;
  });
}
