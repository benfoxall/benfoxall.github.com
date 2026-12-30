---
layout: post.njk
title: Camping every month
description: A year of camping at least once a month, by motorbike, bicycle, camper van and on foot
permalink: 2026/12/31/camping-every-month/
image: /img/social/camping-every-month.jpg
---
{% import "camping.njk" as c %}
<link rel="stylesheet" href="/style/camping.css">

I went camping every month this year.

<ol class="camp-year">{% for m in [["January","album-001"],["February","album-036"],["March","album-083"],["April","album-100"],["May","album-149"],["June","album-168"],["July","album-181"],["August","album-203"],["September","album-231"],["October","album-237"],["November","album-246"],["December","album-317"]] %}<li><a href="#{{ m[0] | lower }}"><img src="/img/camping/{{ m[1] }}.jpg" alt="{{ m[0] }}"></a></li>{% endfor %}</ol>

<h2 id="january">January</h2>

Bit of a rough start; cold & wet. I parked in a car park by Lough Tay. In the morning I almost dropped my bike.

{{ c.strip(camping.jan, "Photos from January") }}

<h2 id="february">February</h2>

A really fun trip with some bikers from work to a great spot on Lough Ree. Super cold, but super fun.

{{ c.strip(camping.feb, "Photos from February") }}

<h2 id="march">March</h2>

Sarah joined me. We found a beach up past Portrane and camped in the dunes.

{{ c.strip(camping.mar, "Photos from March") }}

<h2 id="april">April</h2>

We spent two nights at [Wicklow Way Camping](https://www.wicklowwaycamping.com/), in the wilder area out the back where you get a bit more space. We got a fire pit, did some cooking on it and made some bread.

{{ c.strip(camping.apr, "Photos from April") }}

<h2 id="may">May</h2>

I camped on Portmarnock Beach and cycled back in the morning. It gets nice and quiet down the far end.

{{ c.strip(camping.may, "Photos from May") }}

<h2 id="june">June</h2>

We swapped the tent for a camper van and headed out to West Cork for a week.

{{ c.strip(camping.jun, "Photos from June") }}

<h2 id="july">July</h2>

I caught the bus to Glendalough and hiked back to Dublin along the [Wicklow Way](https://www.sportireland.ie/outdoors/walking/trails/wicklow-way), camping for a couple of nights on the way.

{{ c.strip(camping.jul, "Photos from the Wicklow Way") }}

<h3>July, Bonus</h3>

[Electromagnetic Field](https://www.emfcamp.org/) festival. I put my back out and couldn't move from the tent, so it wasn't the most fun camping trip.

{{ c.strip(camping.jul2, "Photos from later in July") }}

<h2 id="august">August</h2>

August was fun. I caught the ferry to Spain and rode through the Pyrenees to meet Sarah on the Costa Brava. On the way back, I saw the eclipse, then went via Oxford to catch up with some friends, and head to Eve's birthday party 🎉

{{ c.strip(camping.aug, "Photos from August") }}

<h2 id="september">September</h2>

Back to Lough Tay.

{{ c.strip(camping.sep, "Photos from September") }}

<h2 id="october">October</h2>

Back to the same beach as March, just up past Portrane. The dunes had shifted, so I camped in a different place.

{{ c.strip(camping.oct, "Photos from October") }}

<h2 id="november">November</h2>

I ran out of time in November, so ended up camping in the garden.

{{ c.strip(camping.nov, "Photos from November") }}

<h2 id="december">December</h2>

I finished off the year by doing a walk along the [Dublin Mountains Way](https://www.dublinmountains.ie/dublin_mountains_way/dublin_mountains_way/). Had some tent raclette.

{{ c.strip(camping.dec, "Photos from December") }}

<h2 id="the-year">The Year</h2>

I'm very happy I chose to do this, and the monthly deadline was great for fitting in small trips around other life things.

I enjoyed exploring the Dublin & Wicklow mountains. It was more of a challenge to find good spots elsewhere.

I love wild camping, and I love seeing other people out doing it. Though I still feel a bit uneasy when I'm pitching up somewhere, but less than I did in January.

<script type="module" src="/js/camping.js"></script>
