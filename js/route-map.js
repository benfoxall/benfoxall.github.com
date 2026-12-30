// <route-map src="route.json"> draws a route as the background of a post, and
// moves along it as you scroll. The nth <h2> in the article is the nth feature
// in the GeoJSON; anything before the first <h2> shows the whole route.

const MAPLIBRE = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.7.1/dist/maplibre-gl";
const STYLES = "https://tiles.openfreemap.org/styles/";

const dark = matchMedia("(prefers-color-scheme: dark)");

customElements.define("route-map", class extends HTMLElement {
  async connectedCallback() {
    if (this.map) return;

    this.innerHTML = `
      <div class="route-map-view" aria-hidden="true"></div>
      <small>
        <a href="https://openfreemap.org">OpenFreeMap</a>
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
      </small>`;

    this.article = this.closest("article");
    this.headings = [...this.article.querySelectorAll("h2")];

    const res = await fetch(this.getAttribute("src"));
    if (!res.ok) throw new Error(`Couldn't load route: ${res.status}`);
    this.route = await res.json();
    this.route.features.forEach((feature, i) => {
      feature.id = i;
      this.headings[i]?.after(stats(feature.properties));
    });

    // links are prerendered on hover, so hold off fetching tiles until it's opened
    if (document.prerendering) {
      await new Promise((r) => document.addEventListener("prerenderingchange", r, { once: true }));
    }
    await loadMaplibre();

    this.map = new maplibregl.Map({
      container: this.querySelector(".route-map-view"),
      style: style(),
      bounds: bounds(this.route.features),
      fitBoundsOptions: this.camera(),
      interactive: false,
      attributionControl: false,
    });

    // also fires after a change between light & dark
    this.map.on("style.load", () => {
      this.draw();
      this.classList.add("ready");
    });
    this.map.on("resize", () => this.show(this.active, 0));
    dark.addEventListener("change", () => this.map.setStyle(style(), { diff: false }));

    addEventListener("scroll", () => this.update(), { passive: true });
    this.update();
  }

  draw() {
    const color = accent(this.article);
    const layout = { "line-join": "round", "line-cap": "round" };

    this.map.addSource("route", { type: "geojson", data: this.route });
    this.map.addLayer({
      id: "route", type: "line", source: "route", layout,
      paint: { "line-color": color, "line-width": 2.5, "line-opacity": 0.45 },
    });
    this.map.addLayer({
      id: "active", type: "line", source: "route", layout,
      paint: {
        "line-color": color,
        "line-width": 5,
        "line-opacity": ["case", ["boolean", ["feature-state", "active"], false], 1, 0],
        "line-opacity-transition": { duration: 300 },
      },
    });
    this.highlight();
  }

  highlight() {
    if (!this.map.getSource("route")) return;
    this.map.removeFeatureState({ source: "route" });
    if (this.active >= 0) {
      this.map.setFeatureState({ source: "route", id: this.active }, { active: true });
    }
  }

  // the last heading to have gone past the middle of the screen
  update() {
    const active = this.headings.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight / 2);
    if (active === this.active) return;
    this.active = active;
    this.highlight();
    this.show(active);
  }

  show(active, duration = 1500) {
    const day = this.route.features[active];
    this.map.fitBounds(bounds(day ? [day] : this.route.features), { ...this.camera(), duration });
  }

  // keep the route out from under the text, when there's space beside it
  camera() {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const text = this.article.querySelector("p").getBoundingClientRect().right;
    const edge = Math.min(width, height) / 10;
    const beside = width - text > 300;
    return {
      padding: { top: edge, bottom: edge, right: edge, left: beside ? text + edge / 2 : edge },
      maxZoom: 12,
    };
  }
});

function style() {
  return STYLES + (dark.matches ? "dark" : "positron");
}

function bounds(features) {
  const points = features.flatMap((f) => f.geometry.coordinates);
  const lon = points.map((p) => p[0]);
  const lat = points.map((p) => p[1]);
  return [[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]];
}

// the page's --accent is an oklch mix, which maplibre can't parse
function accent(element) {
  const probe = document.createElement("i");
  probe.style.color = "var(--accent)";
  element.append(probe);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

function stats({ km, up, down, elevation }) {
  const min = Math.min(...elevation);
  const range = Math.max(...elevation) - min || 1;
  const line = elevation.map((e, i) =>
    `L${(i / (elevation.length - 1) * 100).toFixed(1)} ${(20 - (e - min) / range * 20).toFixed(1)}`);

  const el = document.createElement("div");
  el.className = "route-stats";
  el.innerHTML = `
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20${line.join("")}L100 20"/></svg>
    <small><span>→ ${km} km</span> <span>↑ ${up} m</span> <span>↓ ${down} m</span></small>`;
  return el;
}

function loadMaplibre() {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = `${MAPLIBRE}.css`;

  const js = document.createElement("script");
  js.src = `${MAPLIBRE}.js`;

  return Promise.all([css, js].map((el) => new Promise((resolve, reject) => {
    el.onload = resolve;
    el.onerror = () => reject(new Error("Couldn't load maplibre"));
    document.head.append(el);
  })));
}
