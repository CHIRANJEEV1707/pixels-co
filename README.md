# Pixels&Co

The website for Pixels&Co, a product and creative marketing studio for SaaS.

It is a static site with no build step. Open `index.html` in a browser, or serve the folder with any static server:

```sh
npx serve .
```

## What's in it

- `index.html`: the page, including the intro's markup.
- `assets/css/styles.css`: all styles. The intro's rules sit in their own block.
- `assets/js/intro.js`: the click-to-start intro. The logo assembles like a sliding-tile puzzle, with sound, then lands in the nav.
- `assets/js/gl.js`: the three.js scenes. These are the hero logo, the services glass wall, the logo that builds in the process section, and the footer wordmark.
- `assets/js/site.js`: smooth scrolling, the marquee, the case study cards and their demos, the process steps, the video testimonials, the cursor and the nav.
- `assets/img/`: the logo and wordmark. Client logos are in `assets/img/clients/`.
- `assets/video/`: the testimonial videos and their poster images.
- `demos/`: a live, clickable demo of each case study (Ledgerline, Quillon, Dockyard, Orra), with sample data. Each case card opens its demo in a window: the desktop app on larger screens, with a switch to a phone view, and full screen on phones. Every demo also works as a standalone page. `demo.css` and `demo.js` hold what they share.

three.js and Lenis load from jsDelivr through the import map in `index.html`. Without them the intro falls back to a flat 2D wall, and the rest of the site still works without the 3D scenes.

## Testimonials

The "In their words" section (`#clients` in `index.html`) has two blocks: video testimonials, then a wall of client logos. Each block works without the other, so you can delete either one. The people, videos and logos in it now are placeholders.

To add a video testimonial, copy one `<figure class="reel-card">` and change its details. The button's data attributes set what plays:

- `data-src="assets/video/name.mp4"`: a video file in the site. Put a poster image next to it for the card, and keep the muted preview `<video>` pointing at the same file. MP4 (H.264) plays everywhere.
- `data-youtube="VIDEO_ID"` or `data-vimeo="VIDEO_ID"`: an embedded video. Remove the preview `<video>` from the card and keep the poster image. Embeds need the site served over http(s), so they will not play from a file opened straight from disk.
- `data-ratio="16/9"`: add this for a landscape video. Without it the player uses 4:5 portrait, or the file's own shape for a video file.

To change the logos, put SVG or PNG files in `assets/img/clients/` and edit the list in `.logos__grid`. Logos show as dark silhouettes and turn to full colour on hover, so any colour logo works.
