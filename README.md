# Worldtone

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25373468.svg)](https://doi.org/10.5281/zenodo.25373468) Software archive (v1.1.0). Companion paper: [10.5281/zenodo.25373097](https://doi.org/10.5281/zenodo.25373097).

Hear any sound as it would be heard on another world. Pick a sound (your own voice, a file, a built-in sample or a space recording) and a world
(Earth, Mars, Titan, Venus, Jupiter, the invented Sarin and Vọng, or a planet you design) and the audio gets that
world's pitch shift, muffling and echo. 3D chrome planet, runs in the browser, no account, recordings never leave your device.

Built with Claude (Anthropic) by Tajin Sarin, Tempus Innovation Corp.

## The physics (a simplified model)
The speed of sound is c = sqrt(gamma R T / M). Pitch shift in semitones = 12 log2(c / 340), with 340 m/s as Earth.
Muffling and echo come from the atmosphere's density and absorption. This is a teaching model to hear the idea,
not a research simulator. A played back recording does not truly change pitch in another gas.

| World | Speed of sound (m/s) |
| --- | --- |
| Earth | 340 |
| Mars | 240 |
| Titan | 195 |
| Venus | 410 |
| Jupiter | 900 |
| Sarin (invented, heavy gas) | 130 |
| Vọng (invented, helium like) | 590 |

Real work on this topic: Leighton and Petculescu on music and voices on Venus, Mars and Titan, and Maurice et al.
(2022), Nature 605, "In situ recording of Mars soundscape".

## Run it
    npm install
    npm run dev
    npm run build      # dist/index.html, one self contained file

## Free songs (Jamendo)
The hosted app no longer shows a Songs tab: it needs a Jamendo client id that visitors would have to supply. The code is still
in `src/catalog.js` and `src/main.js` (add the Songs buttons back in `index.html` and set `VITE_JAMENDO_ID` to use it).
Every Jamendo track keeps its own Creative Commons licence; keep the artist and licence credit.

## Space recordings
The hosted app loads them from https://github.com/AstroTaj91/worldtone-audio. See `src/audio/README.md` to use your own clips.

## Deploy on Vercel
Import the repo, framework Vite, output `dist`. `api/relay.js` is an optional serverless proxy used only when a browser
blocks a direct Jamendo request. It should be locked down before heavy public use.

## Cite
See `CITATION.cff`, or use the Zenodo DOI badge above once released.

## Licence
MIT, see `LICENSE`. Dependencies: three.js (MIT), Tone.js (MIT).

## Nearby worlds

Ten real planets around the closest stars (data: NASA Exoplanet Archive, 2026-12-18), each shown with its host star and distance. None has a measured atmosphere yet, so each gets an assumed one by size (rocky: nitrogen air, mini-Neptune: hydrogen-rich, gas giant: solar hydrogen and helium) at its equilibrium temperature. Sound speed is c = sqrt(gamma R T / M). These are modelled scenarios, not measurements. See `src/nearby.js`.

## Known exoplanets
The "Known exoplanets" button lists 5,878 confirmed planets with a known size and temperature (NASA Exoplanet Archive, pscomppars, 18 Dec 2026), sortable by newest discovery or distance and filterable by type. None has a measured atmosphere here: each gets the same assumed, labelled atmosphere as the nearby worlds. Modelled, not measured. Not affiliated with or endorsed by NASA.

## Measured worlds
The "Measured" tab lists 23 planets whose gas mix has been measured high in their atmospheres with JWST or 8-metre telescopes, taken from the Library of Exoplanet Atmospheric Composition Measurements in ExoComp (Lothringer, Lowson and Fu 2025, doi:10.5281/zenodo.17460496; MIT licence, Copyright (c) 2025 Joshua Lothringer; github.com/jlothringer/exocomp, commit 5bd267c). Only published or in-press transit and eclipse results are used; several measurements of one planet are combined as an error-weighted average. Metallicity and C/O are turned into a mean molecular weight with a simple chemistry model (Asplund et al. 2009 solar abundances; carbon in CO, leftover oxygen in water, nitrogen in N2, hydrogen in H2), and sound speed uses the archive equilibrium temperature. Directly imaged planets are left out for now because the library lists no atmosphere temperature for them. Sounds faster than 1,360 m/s play capped at two octaves up; the true speed is shown.

## Privacy
Worldtone uses Vercel Web Analytics to count page views, countries and devices. It sets no cookies and collects no personal data. Audio you record, upload or play stays on your device; nothing is sent to a server.
