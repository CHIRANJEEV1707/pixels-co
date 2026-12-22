# Pixels&Co

The website for Pixels&Co, which builds custom software, automation and apps for growing businesses, with brand and marketing on top.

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
- `demos/`: a live, clickable demo of each system in the work section (Ledgerline, a finance, billing and inventory system; Keystone, a CRM; Dockyard; and Quillon), with sample data. Each case card opens its demo in a window: the desktop app on larger screens, with a switch to a phone view, and full screen on phones. Every demo also works as a standalone page. `demo.css` and `demo.js` hold what they share.

three.js and Lenis load from jsDelivr through the import map in `index.html`. Without them the intro falls back to a flat 2D wall, and the rest of the site still works without the 3D scenes.

## How the page makes its case

The sections run in the order a buyer decides: the problems they recognise (Today vs. With your own system), what we build, systems we've built, how a project runs, how pricing works, what clients say, answers to common doubts, and finally the brief.

## The brief form

The contact section takes a brief, written or as a voice note (recorded in the browser or uploaded, up to 20 MB). Two settings on `<div class="brief">` in `index.html` connect it: `data-endpoint` and `data-booking`. A "Prefer email?" line beside the form, and the email in the footer, are hidden for now; each sits in an HTML comment where it used to be, ready to restore.

### Where briefs land: a Google Sheet

Each brief becomes a row in a Google Sheet: when it arrived, name, company, email, phone, scale, whether it's written or a voice note, the written brief, a link to the voice note, and a Status column that starts at "New". Voice notes are saved to a "Voice briefs" folder next to the sheet in Google Drive, private to your account. Nothing is emailed, so check the sheet for new briefs.

One-time setup, about 10 minutes:

1. In the Google account that should own the briefs, create a Google Sheet, for example "Pixels&Co briefs".
2. In the sheet, open **Extensions > Apps Script**. Delete the sample code, paste in all of `setup/brief-to-google-sheets.gs`, and save.
3. In the function menu at the top of the editor, choose `setup` and click **Run**. Allow the access Google asks for (your sheets and your Drive). Because the script is yours and not a published app, Google first shows "Google hasn't verified this app": click **Advanced**, then **Go to (your project name)**. This creates the "Briefs" tab and the "Voice briefs" folder.
4. Click **Deploy > New deployment**. Choose the type **Web app**, set **Execute as** to **Me** and **Who has access** to **Anyone**, then click **Deploy** and copy the web app URL (it ends in `/exec`).
5. Paste that URL into `data-endpoint` in `index.html`.
6. Open the URL in a browser: it should say "The Pixels&Co brief inbox is running." Then send a test brief from the site, written and as a voice note, and check both rows.

"Who has access: Anyone" lets anyone send a brief to that URL, which the form needs. It does not let anyone read the sheet or the voice notes. A hidden field catches most spam bots, and their briefs are dropped.

If you change the script later, publish the change with **Deploy > Manage deployments**, then edit the deployment and choose **New version**. The URL stays the same.

### Booking a call

Switched off for now: after a brief is sent, the page says you'll get back to them within one working day.

To turn it on, set `data-booking` to your scheduling link (Cal.com, Calendly and so on). After the brief is sent, a "Choose a time" button then opens it with the name and email filled in. Also remove `hidden` from the brief's steps list (`brief__progress`, "Send your brief" then "Book a call") and reword the paragraph in `brief__done` to invite them to pick a time.

### Before it's connected

Until `data-endpoint` is set, the form sends nothing when opened from disk or localhost: it only shows the flow, and logs the brief to the browser console. On a live site without an endpoint, a written brief opens the visitor's email app instead, and a voice note asks them to email it.

## Placeholders to replace before launch

- The hero line "Trusted by 40+ businesses…".
- The four systems in the work section: clients, results and numbers.
- The testimonial people, videos and quotes, and the client logos.
- Promises to confirm: replies within one working day, a proposal within a week, NDA on request, the support after launch, and the FAQ answers.

## Testimonials

The "In their words" section (`#clients` in `index.html`) is hidden for now. To show it, remove `hidden` from the section and add a "Clients" link back to the footer's Studio list. It has two blocks: video testimonials, then a wall of client logos. Each block works without the other, so you can delete either one. The people, videos and logos in it now are placeholders.

To add a video testimonial, copy one `<figure class="reel-card">` and change its details. The button's data attributes set what plays:

- `data-src="assets/video/name.mp4"`: a video file in the site. Put a poster image next to it for the card, and keep the muted preview `<video>` pointing at the same file. MP4 (H.264) plays everywhere.
- `data-youtube="VIDEO_ID"` or `data-vimeo="VIDEO_ID"`: an embedded video. Remove the preview `<video>` from the card and keep the poster image. Embeds need the site served over http(s), so they will not play from a file opened straight from disk.
- `data-ratio="16/9"`: add this for a landscape video. Without it the player uses 4:5 portrait, or the file's own shape for a video file.

To change the logos, put SVG or PNG files in `assets/img/clients/` and edit the list in `.logos__grid`. Logos show as dark silhouettes and turn to full colour on hover, so any colour logo works.
