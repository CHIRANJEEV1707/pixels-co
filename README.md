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
- `assets/js/site.js`: smooth scrolling, the marquee, the case study cards, the process steps, the cursor and the nav.
- `assets/img/`: the logo and wordmark.

three.js and Lenis load from jsDelivr through the import map in `index.html`. Without them the intro falls back to a flat 2D wall, and the rest of the site still works without the 3D scenes.
