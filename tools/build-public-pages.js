#!/usr/bin/env node
"use strict";
/* Makes the public information pages of on369.top (About, Features, FAQ, blog...), plus sitemap.xml and llms.txt.

   Run it after you change anything in this file:      node tools/build-public-pages.js

   The app itself (index.html) is not made by this script. These pages are plain HTML files, so search engines read
   them straight away, without running any JavaScript. Every page gets the same header, menu and footer, its own
   title, description, canonical address, social tags and structured data (JSON-LD).

   How to add a page: add an entry to PAGES below, run the script, and the page, the menu, the footer, the sitemap and
   llms.txt are all updated together. Only describe things ON369 really does today; put ideas for the future in the
   "planned" list on the About page, clearly marked as planned.                                                          */

const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");

const SITE = "https://on369.top";
const NAME = "ON369";
const POSITIONING = "ON369 is a personal webtop – a web-based desktop environment that lets you organize, access and manage your favourite websites, web apps, tools and online resources from one customizable workspace.";
const LOGO = "/icons/on369-logo-small.png";      // 142 x 68 source, shown at 71 x 34 in the page header
const SOCIAL_IMAGE = SITE + "/icons/og-image.png";

/* Real screenshots of the ON369 app, saved in /images. Sizes are written in the page so the layout never jumps. */
const IMG = {
  overview: { src: "/images/on369-webtop-overview.webp", w: 1200, h: 750, alt: "ON369 webtop with a clock, a week calendar, a notes widget and a shelf of favourite website icons" },
  themes: { src: "/images/on369-themes.webp", w: 1200, h: 750, alt: "Four ON369 themes, Verdant, Aurora, Sakura and Paper, each with its own icon style" },
  board: { src: "/images/on369-widgets-board.webp", w: 1200, h: 750, alt: "An ON369 Developer webtop with a task list, a scratchpad, a clock, a shelf of coding tools and widgets for GitHub and DEV" },
  discover: { src: "/images/on369-discover-apps.webp", w: 1200, h: 750, alt: "The ON369 Discover Apps window showing web apps suggested by ON369, with search and categories" }
};
const figure = (img, caption, first) => `<figure>
  <img src="${img.src}" width="${img.w}" height="${img.h}" alt="${img.alt}"${first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">
  <figcaption>${caption}</figcaption>
</figure>`;

const PAGES = [
  /* ---------------------------------------------------------------------------------------------- About */
  { path: "/about/", nav: "About", changefreq: "monthly", lastmod: "2026-12-18",
    title: "About ON369 – Your Personal Webtop",
    description: "ON369 is a personal webtop: a free, web-based desktop where you organize your favourite websites, web apps and tools in one customizable workspace.",
    h1: "About ON369: your personal webtop",
    body: () => `
<p class="lead">${POSITIONING}</p>
<p><a class="cta" href="/">Open ON369</a></p>

<h2>The idea behind ON369</h2>
<p>Most of what we do online happens in a handful of websites and web apps. We open them from bookmark lists, browser tabs and half-remembered links, and the more we save, the harder things are to find. A bookmark list is a good archive, but a poor place to <em>work from</em>.</p>
<p>ON369 treats your favourite sites the way a computer treats its apps. Each one becomes an icon on a desktop you arrange yourself. You group icons into folders and shelves, keep different webtops for different parts of your life, and put useful widgets, such as a clock, a calendar or a to-do list, right beside them. It all lives in the browser, so it works on any device you can open on369.top on.</p>

<h2>What is a webtop?</h2>
<p>A webtop is a desktop that lives on the web. Instead of installing software, you open a page and get a familiar space of icons, folders and small tools. ON369 is a <em>personal</em> webtop: you decide what is on it, and what you build stays yours. Read more in <a href="/blog/what-is-a-webtop/">What is a webtop?</a></p>

<h2>Who ON369 is for</h2>
<ul>
  <li>People who use the same websites and web apps every day and want them one click away.</li>
  <li>Students, developers, designers, writers, traders and gamers who want a start page made for what they do (see the <a href="/use-cases/">use cases</a>).</li>
  <li>Anyone who has outgrown a long list of browser bookmarks.</li>
</ul>

<h2>What ON369 does today</h2>
<ul>
  <li>Saves websites and web apps as icons, and organizes them in folders, shelves and tab groups.</li>
  <li>Lets you keep several webtops, start from ready-made layouts, and lock a webtop with a PIN.</li>
  <li>Includes built-in apps and widgets, and widgets for popular web apps.</li>
  <li>Has twelve themes, each in a light and a dark version, plus wallpapers, fonts and scenes.</li>
  <li>Helps you find new web apps with Discover Apps.</li>
  <li>Keeps your data in your browser, with an optional backup file or cloud backup.</li>
</ul>
<p>The <a href="/features/">features page</a> describes each of these in detail.</p>

<h2>Planned, not available yet</h2>
<p>These are ideas we want to work on. They are <strong>not</strong> part of ON369 today:</p>
<ul>
  <li>A browser extension in the Chrome and Edge stores.</li>
  <li>Support tested and confirmed on more browsers, including Safari.</li>
  <li>Widgets you can request for any web app.</li>
  <li>Folders that fill themselves from rules ("smart folders").</li>
</ul>

<h2>About the developer</h2>
<p>ON369 is designed and built by <strong>Kelvin Karei</strong>, a designer and developer. He is interested in how ideas connect, how things work, and how creativity and technology can be used to solve practical problems. ON369 grew out of that interest: a simple, tidy place to keep the parts of the web you use every day.</p>
<p>You can read more about his work on his website, <a href="https://karei.on369.top" rel="noopener">karei.on369.top</a>, or find him on <a href="https://github.com/Kkarei" rel="noopener">GitHub</a> and <a href="https://linkedin.com/in/kelvin-karei" rel="noopener">LinkedIn</a>.</p>

<div class="note"><p><strong>Free to use.</strong> ON369 does not need an account, and it has no advertising. See the <a href="/privacy/">privacy policy</a> for exactly where your data goes.</p></div>
${figure(IMG.overview, "A webtop made from the Start page layout: a clock, a week calendar, a notes widget and a shelf of favourite sites.")}`,
    related: ["/features/", "/how-it-works/", "/faq/"] },

  /* ---------------------------------------------------------------------------------------------- Features */
  { path: "/features/", nav: "Features", changefreq: "monthly", lastmod: "2026-12-13",
    title: "Features – Organize Your Digital Space | ON369",
    description: "Icons, folders, widgets, themes and more: see what you can do with your ON369 webtop, from a one-click start page to ready-made layouts.",
    h1: "ON369 features",
    body: () => `
<p class="lead">Everything below is available in ON369 today. Open the app and try any of it, no account needed.</p>
${figure(IMG.overview, "The ON369 webtop: icons, folders, widgets and a shelf of favourite sites on one page.", true)}

<h2>Websites and web apps as icons</h2>
<p>Add any website or web app as an icon: use the + button, right-click the page, or import the bookmarks file from your browser. Icons show the site's own picture when one can be found, and open the site in a new tab with one click. You can rename them, change their colour, and drag them wherever you like.</p>

<h2>Folders, shelves and tab groups</h2>
<p>Group icons into <strong>folders</strong> (a folder shows how many icons it holds), place them on <strong>shelves</strong> that sit on the page like a drawer, or save a set of pages as a <strong>tab group</strong> that opens together. Everything can be moved by dragging, or selected in bulk.</p>

<h2>Multiple webtops and ready-made layouts</h2>
<p>Create as many webtops as you need, for example one for work and one for study. You can start from a layout made for what you do: <em>Student, Developer, Designer, Work, Writer, Business, Trader, Gaming, Media, Start page, Dashboard, Focus, World clocks, Shelves</em>, or a blank one. Each comes with fitting apps and widgets. A webtop can be locked with a PIN to keep it private on a shared device.</p>

<h2>Built-in apps</h2>
<p>ON369 includes small apps that open in their own windows: a calculator, a to-do list, notes, a clock, a calendar, and a link checker that tests whether your saved links still work.</p>

<h2>Widgets and boards</h2>
<p>Widgets sit on the webtop next to your icons. There are clocks in six styles, calendars, to-do lists, tasks, notes, a weather forecast, countdowns, habit trackers and news headlines. Boards combine several of these on a grid.</p>
<p>There are also widgets for popular web apps, grouped by topic: media players for YouTube and Spotify, Lichess and a daily Chess.com puzzle, Wikipedia, Desmos, GeoGebra and PhET for learning, GitHub and DEV for developers, Figma, Canva and Photopea for design, Google Docs, Calendar and Maps, market data from TradingView, CoinGecko and Binance, and a currency converter. Some widgets use the web app's own official embed, so the app can see that you opened it.</p>
${figure(IMG.board, "A Developer webtop: tasks, a scratchpad, a clock, a shelf of coding tools and widgets for GitHub and DEV.")}

<h2>Themes and personalization</h2>
<p>Choose from twelve themes. Each has a light and a dark look, and a few change the style of the icons too: round frosted glass, solid colour tiles, outlines, ink-stamp, neon glow or emoji. A Dark mode switch sets light, dark or automatic (follow your device). You can also pick a wallpaper, a font, the icon size and text size. <strong>Scenes</strong> save your whole look so you can switch between looks in one tap.</p>
${figure(IMG.themes, "Four of the twelve themes: Verdant, Aurora, Sakura and Paper.")}

<h2>Discover Apps</h2>
<p>Not sure what to add? Discover Apps has two tabs. <strong>System Suggested</strong> lists web apps picked by ON369, with search and categories such as productivity, education, development and finance. <strong>User Suggested</strong> shows apps people have suggested and voted for, most popular first. Right-click one of your own icons and choose Share to Discovery to suggest it. Suggestions are reviewed before they appear.</p>
${figure(IMG.discover, "Discover Apps: web apps suggested by ON369, with search and categories.")}

<h2>Works offline and installs like an app</h2>
<p>ON369 can be installed from your browser's menu so it opens in its own window or from your home screen. The page itself keeps opening without a connection. Widgets that show live data need internet.</p>

<h2>Your data and backups</h2>
<p>Your webtop is stored in your own browser. You can save a backup file at any time, or sign in with Google to keep an automatic cloud backup that you can restore on another device. You can add a passphrase so the cloud copy is encrypted. Read the <a href="/privacy/">privacy policy</a> for the details.</p>

<h2>Keyboard and search</h2>
<p>Press Ctrl+K (or Cmd+K) to open the command palette: search your icons and apps, switch themes, add widgets or jump to a webtop without touching the mouse.</p>

<p><a class="cta" href="/">Try ON369</a></p>`,
    related: ["/how-it-works/", "/use-cases/", "/faq/"] },

  /* ---------------------------------------------------------------------------------------------- How it works */
  { path: "/how-it-works/", nav: "How it works", changefreq: "monthly", lastmod: "2026-12-13",
    title: "How ON369 Works – Create Your Webtop | ON369",
    description: "Open ON369, add your first websites, organize them in folders and make the webtop yours. A step-by-step guide to getting started in a few minutes.",
    h1: "How ON369 works",
    body: () => `
<p class="lead">You can have a working webtop in a couple of minutes. There is nothing to install and no account to create.</p>

<h2>1. Open ON369</h2>
<p>Go to <a href="/">on369.top</a>. You start on a webtop that already holds a few built-in apps (a calculator, a to-do list, notes, a clock and a calendar) and a Getting Started guide you can open at any time.</p>

<h2>2. Add your websites</h2>
<ul>
  <li>Press the <strong>+</strong> button and choose <strong>Add New App</strong>. Type a name and the website's address.</li>
  <li>Or right-click an empty part of the page and choose <strong>Add New App</strong>.</li>
  <li>Or choose <strong>Import bookmarks</strong> and pick the bookmarks file you exported from your browser. Your folders come along.</li>
  <li>Not sure what to add? Choose <strong>Discover Apps</strong> and press Add on any app you like.</li>
</ul>

<h2>3. Organize</h2>
<p>Drag icons where you want them. Right-click the page and choose <strong>New folder</strong> to group icons, or use a shelf for icons you want to see at a glance. Right-click an icon to rename it, move it, change its colour or share it to Discover Apps.</p>

<h2>4. Create more webtops</h2>
<p>Use the + beside the webtop tab at the top to add another webtop. Pick a ready-made layout (Student, Developer, Designer, Work, Writer, Business, Trader, Gaming, Media, Start page, Dashboard, Focus, World clocks or Shelves) or start blank. Set a PIN on a webtop to keep it private.</p>

<h2>5. Add widgets</h2>
<p>Right-click the page and choose <strong>Add widget</strong>. Pick a clock, a calendar, a to-do list or any of the widgets for web apps. Widgets that need a link, such as a Twitch channel or a Figma file, open their settings so you can paste it.</p>

<h2>6. Make it yours</h2>
<p>Open Settings (the gear at the top) to choose a theme, set light or dark mode, pick a wallpaper and font, and resize the icons. Save a <strong>scene</strong> to switch between looks in one tap.</p>
${figure(IMG.themes, "Choose from twelve themes, each with a light and a dark look.")}

<h2>7. Keep it safe</h2>
<p>Your webtop is saved in your browser as you work. To keep a copy, save a backup file from Settings, or sign in with Google to turn on the cloud backup.</p>

<h2>8. Install it</h2>
<p>In Chrome, Edge or a similar browser, open the browser menu and choose Install ON369 (or Add to Home Screen on a phone). It then opens like an app.</p>

<p><a class="cta" href="/">Start your webtop</a></p>`,
    related: ["/features/", "/faq/", "/use-cases/"] },

  /* ---------------------------------------------------------------------------------------------- Use cases */
  { path: "/use-cases/", nav: "Use cases", changefreq: "monthly", lastmod: "2026-12-13",
    title: "Use Cases – Study, Work, Research and Play | ON369",
    description: "See how people can use an ON369 webtop for studying, work, research, gaming, trading and everyday browsing, with ready-made layouts for each.",
    h1: "What you can use ON369 for",
    body: () => `
<p class="lead">A webtop is useful anywhere you open the same websites again and again. Here are some ways to use ON369, each with a ready-made layout you can start from.</p>

<h2>Personal digital organization</h2>
<p>Keep your everyday sites (email, banking, shopping, streaming) in folders on one page instead of in a long bookmark list. The <strong>Start page</strong> layout gives you the week ahead, a note and a shelf for the sites you open daily. The <strong>Dashboard</strong> layout adds a clock, calendar, forecast and a few widgets for everything at a glance.</p>

<h2>Work and professional tools</h2>
<p>The <strong>Work</strong> and <strong>Business</strong> layouts bring together tasks, a calendar, two clocks for different time zones and your office apps. Add Google Docs, Sheets, Slides and Drive widgets, or a currency converter. Use separate webtops for separate projects and lock the private ones with a PIN.</p>

<h2>Studying and learning</h2>
<p>The <strong>Student</strong> layout has an assignments list, a calendar, study notes and a shelf of learning sites, with Desmos, PhET simulations and Wikipedia widgets. The shelf starts with sites such as Khan Academy, Quizlet, GeoGebra and NotebookLM.</p>

<h2>Research</h2>
<p>Create a webtop for each research topic and fill it with the sources, papers and tools you keep returning to. Keep your notes in the same place with a note widget, and use the link checker app to find saved links that no longer work.</p>

<h2>Software development</h2>
<p>The <strong>Developer</strong> layout combines tasks, a scratchpad and a shelf of coding sites with GitHub and DEV widgets, so you can see activity and articles without leaving your start page.</p>

<h2>Design and creative work</h2>
<p>The <strong>Designer</strong> layout keeps design tools such as Figma, Canva and Photopea within reach, with ideas and project lists beside them.</p>

<h2>Writing</h2>
<p>The <strong>Writer</strong> layout has a draft area, writing goals and your writing tools, with a Wikipedia widget for a daily spark of curiosity.</p>

<h2>Gaming and entertainment</h2>
<p>The <strong>Gaming</strong> and <strong>Media</strong> layouts hold your backlog, watchlist, listen-later list and players. Add widgets for Lichess, the Chess.com daily puzzle, YouTube, Spotify or Twitch.</p>

<h2>Markets and trading</h2>
<p>The <strong>Trader</strong> layout shows live prices, charts, an economic calendar, heatmaps, market news and session clocks, with finance sites on a shelf. Market information is for general interest and is not financial advice.</p>
${figure(IMG.board, "A Developer webtop: tasks, a scratchpad, a clock, a shelf of coding tools and widgets for GitHub and DEV.")}

<h2>Focus</h2>
<p>The <strong>Focus</strong> layout is a big clock, a few tasks and a note, with a calm playlist or video to work to.</p>

<p><a class="cta" href="/">Build your webtop</a></p>`,
    related: ["/features/", "/how-it-works/", "/blog/what-is-a-webtop/"] },

  /* ---------------------------------------------------------------------------------------------- FAQ */
  { path: "/faq/", nav: "FAQ", changefreq: "monthly", lastmod: "2026-12-13",
    title: "Frequently Asked Questions | ON369",
    description: "Answers about ON369: what a webtop is, whether it is free, where your data is stored, which devices it works on, and how to back up or import bookmarks.",
    h1: "Frequently asked questions",
    faq: [
      ["What is ON369?", "ON369 is a personal webtop, a web-based desktop environment that lets you organize, access and manage your favourite websites, web apps, tools and online resources from one customizable workspace. You open it in your browser at on369.top."],
      ["What is a webtop?", "A webtop is a desktop that runs on the web. Instead of installing software, you open a page and get icons, folders and small tools, much like a computer desktop or a phone home screen."],
      ["Is ON369 free?", "Yes. ON369 is free to use and has no advertising."],
      ["Do I need an account?", "No. You can use ON369 without signing up. Signing in with Google is only needed for the optional cloud backup and for voting or suggesting apps in Discover Apps."],
      ["Where is my data stored?", "Your icons, folders, notes and settings are stored in your own browser, on your own device. They are not uploaded unless you turn on the optional cloud backup. You can also save a backup file at any time."],
      ["Is my data private?", "Your webtop is not sent to ON369 unless you turn on the cloud backup, which you can encrypt with a passphrase. Some features contact other services as you use them, for example website icons, fonts and widgets. The privacy policy lists them all."],
      ["Which devices and browsers does it work on?", "ON369 is built for modern desktop and mobile browsers and is tested most on Chromium-based browsers such as Chrome and Edge. It may work in others, but we have not yet confirmed support for Firefox or Safari, or on every phone."],
      ["Can I use ON369 on my phone or tablet?", "Yes, in a modern mobile browser. You can install it to your home screen so it opens like an app. There is no separate app in an app store."],
      ["Does ON369 work offline?", "The page itself keeps opening without a connection once you have visited it. Widgets that read live data, such as news, markets or Wikipedia, need internet."],
      ["How do I bring in my browser bookmarks?", "Export your bookmarks from your browser as an HTML file, then choose Import bookmarks in the ON369 menu and pick that file. Your folders are kept."],
      ["How do I move my webtop to another device?", "Save a backup file on one device and restore it on the other, or sign in with Google on both to use the cloud backup. This is backup and restore, not instant two-way syncing."],
      ["How is ON369 different from a bookmark manager?", "A bookmark manager is built to store and search a large archive of links. ON369 is built to work from: your most-used sites are icons on a page, grouped the way you like, with widgets beside them. You can use both, and ON369 can import your existing bookmarks."],
      ["Can I make a webtop private?", "You can set a PIN on a webtop so it asks for the PIN before it opens. This keeps casual visitors out on a shared device. It is not a replacement for locking your computer."],
      ["How do I delete my cloud backup?", "Open Settings, then Cloud backup, and choose Delete my cloud data. This permanently removes the copy stored with your account."],
      ["How do I add a website to Discover Apps?", "Sign in with Google, right-click one of your icons and choose Share to Discovery. Suggestions are reviewed before they appear for everyone."]
    ],
    body: (page) => `
<p class="lead">Short answers to common questions. Can't find yours? Read <a href="/how-it-works/">how ON369 works</a> or the <a href="/privacy/">privacy policy</a>.</p>
${page.faq.map(([q, a]) => `<h2>${q}</h2>\n<p>${a}</p>`).join("\n")}`,
    related: ["/how-it-works/", "/features/", "/privacy/"] },

  /* ---------------------------------------------------------------------------------------------- Privacy */
  { path: "/privacy/", nav: "Privacy", footerOnly: true, changefreq: "yearly", lastmod: "2026-12-13",
    title: "Privacy Policy | ON369",
    description: "How ON369 handles your data: stored in your browser by default, an optional cloud backup, and the third-party services some features contact.",
    h1: "Privacy policy",
    body: () => `
<p class="meta">Last updated: 13 December 2026</p>
<p class="lead">ON369 is designed so that your webtop stays on your device. This page explains what is stored, where, and which other services are involved when you use certain features.</p>

<h2>What stays in your browser</h2>
<p>Your icons, folders, widgets, notes, to-do items, themes and other settings are saved in your own browser (in its local storage and IndexedDB database) on your own device. ON369 does not receive this data. Clearing your browser's site data for on369.top removes it, so save a backup first if you want to keep it.</p>

<h2>What ON369 does not do</h2>
<ul>
  <li>No advertising and no advertising trackers.</li>
  <li>No analytics scripts on the site.</li>
  <li>No cookies set by ON369 itself.</li>
  <li>No sale of personal data.</li>
</ul>

<h2>Optional cloud backup</h2>
<p>If you sign in with Google and turn on the cloud backup, a copy of your webtop is stored with your account in a database provided by Supabase. We store your account identifier and the email address from your Google account, and the backup itself. You can encrypt the backup with a passphrase that only you know. The passphrase is kept in your browser's memory and is never stored or sent, so a lost passphrase cannot be recovered. You can delete the cloud copy at any time from Settings, then Cloud backup, then Delete my cloud data.</p>

<h2>Discover Apps</h2>
<p>You can browse Discover Apps without signing in. If you sign in to vote or suggest an app, your account identifier is stored with your votes and suggestions. When a suggestion is approved, its name, website address, category and short description become visible to everyone, and its vote count is public. Votes are not shown with your name.</p>

<h2>Services your browser contacts while you use ON369</h2>
<p>Some features load content from other services. Those services receive your browser's usual request details (such as your IP address) and are governed by their own privacy policies.</p>
<table>
  <thead><tr><th>Feature</th><th>Service contacted</th><th>What it can see</th></tr></thead>
  <tbody>
    <tr><td>Website icons</td><td>DuckDuckGo and Google icon services</td><td>The address of each site you save, when its icon is looked up</td></tr>
    <tr><td>Fonts</td><td>Google Fonts and Fontshare</td><td>That you chose a font or a theme that uses it</td></tr>
    <tr><td>Widgets for web apps (YouTube, Spotify, Google, Figma and others)</td><td>That web app's own embed</td><td>That you opened the widget, and anything you do inside it</td></tr>
    <tr><td>Market, news, weather and data widgets</td><td>Providers such as TradingView, CoinGecko, Frankfurter, Binance, Wikipedia, GitHub and DEV, and the news sources you choose</td><td>That you use the widget</td></tr>
    <tr><td>Cloud backup and Discover Apps</td><td>Supabase and Google (for sign-in)</td><td>The data described above</td></tr>
  </tbody>
</table>

<h2>Your choices</h2>
<ul>
  <li>Use ON369 without signing in, and nothing leaves your device apart from the requests in the table above.</li>
  <li>Remove widgets and themes you do not want to contact those services.</li>
  <li>Save and delete backups whenever you like.</li>
  <li>Set a PIN on a webtop to keep it private on a shared device.</li>
</ul>

<h2>Changes</h2>
<p>If this policy changes, the date at the top will change with it.</p>
<p class="note">This page is a plain-language description of how ON369 works. It is not legal advice.</p>`,
    related: ["/terms/", "/faq/"] },

  /* ---------------------------------------------------------------------------------------------- Terms */
  { path: "/terms/", nav: "Terms", footerOnly: true, changefreq: "yearly", lastmod: "2026-12-13",
    title: "Terms of Service | ON369",
    description: "The terms for using ON369: free use as is, your responsibility for your content and links, and how Discover Apps suggestions are handled.",
    h1: "Terms of service",
    body: () => `
<p class="meta">Last updated: 13 December 2026</p>
<p class="lead">By using ON369 at on369.top you agree to these terms. They are short on purpose.</p>

<h2>Using ON369</h2>
<p>ON369 is a free tool for organizing your own websites, web apps and online resources. You may use it for any lawful purpose. Please do not try to break, overload or gain unauthorized access to the service, or to other people's data.</p>

<h2>Your content</h2>
<p>The icons, links, notes and settings you create are yours, and you are responsible for them. Because your webtop is stored in your own browser, you are also responsible for keeping backups. Clearing your browser data, or losing a device, can remove your webtop.</p>

<h2>Discover Apps and suggestions</h2>
<p>If you suggest a website, you confirm that it is a real, lawful site that you think others would find useful. Suggestions are reviewed before they appear, and may be declined, edited or removed at any time, for example if they are spam, misleading, harmful or already listed. Do not submit the same site repeatedly or use more than one account to influence votes.</p>

<h2>Other websites and services</h2>
<p>ON369 links to, embeds and displays content from websites and services we do not own, such as the web apps in your webtop and the providers of widgets. They have their own terms and privacy policies, and we are not responsible for their content or availability. Market information shown in widgets is for general interest only and is not financial advice.</p>

<h2>No warranty</h2>
<p>ON369 is provided "as is" and "as available", without promises that it will always be available, error-free or suitable for a particular purpose. To the extent the law allows, ON369 is not liable for losses that result from using it, including lost data.</p>

<h2>Trademarks</h2>
<p>Names and logos of other products shown in ON369 belong to their owners and are used only to identify those products.</p>

<h2>Changes</h2>
<p>We may update these terms. The date at the top shows when they last changed, and continued use means you accept the current version. See also the <a href="/privacy/">privacy policy</a>.</p>
<p class="note">This page is a plain-language set of terms and is not legal advice.</p>`,
    related: ["/privacy/", "/faq/"] },

  /* ---------------------------------------------------------------------------------------------- Blog index */
  { path: "/blog/", nav: "Blog", changefreq: "monthly", lastmod: "2026-12-13", blogIndex: true,
    title: "Blog – Webtops and Digital Organization | ON369",
    description: "Articles about webtops, organizing your online tools and getting more from your browser, from the team behind ON369.",
    h1: "ON369 blog",
    body: (page, all) => `
<p class="lead">Guides and ideas about webtops, bookmarks and keeping your online tools in order.</p>
<ul class="post-list">
${all.filter((p) => p.article).map((p) => `  <li>
    <h2><a href="${p.path}">${p.h1}</a></h2>
    <p class="meta">Published ${p.article.published}</p>
    <p>${p.description}</p>
  </li>`).join("\n")}
</ul>`,
    related: ["/features/", "/about/"] },

  /* ---------------------------------------------------------------------------------------------- Article 1 */
  { path: "/blog/what-is-a-webtop/", nav: "What is a webtop?", hidden: true, changefreq: "monthly", lastmod: "2026-12-13",
    article: { published: "2026-12-13", modified: "2026-12-13" },
    title: "What Is a Webtop? A Personal Online Desktop Explained | ON369",
    description: "A webtop is a desktop that runs in your browser. Learn what a personal webtop is, what it can hold and how it differs from bookmarks and start pages.",
    h1: "What is a webtop? A personal online desktop explained",
    body: () => `
<p class="lead">A webtop is a desktop that lives on the web. You open it in a browser, and it gives you the things you expect from a desktop: icons, folders, small apps and a place to arrange them your way.</p>

<h2>Where the word comes from</h2>
<p>The word joins <em>web</em> and <em>desktop</em>. Early webtops tried to put a whole operating system in a browser tab. Today, most of what people do on a computer already happens in websites and web apps, so a modern webtop does not need to replace your operating system. It only needs to be the place you start from.</p>

<h2>What a personal webtop holds</h2>
<ul>
  <li><strong>Icons for your websites and web apps</strong>, so a site you use daily is one click away.</li>
  <li><strong>Folders and shelves</strong> to group related sites, the way you would on a computer.</li>
  <li><strong>Small apps and widgets</strong>, such as a clock, a calendar, a to-do list or live information.</li>
  <li><strong>More than one desktop</strong>, so work, study and play can each have their own space.</li>
</ul>
<p>It is <em>personal</em> because you decide what goes on it. ${POSITIONING.replace("ON369 is a personal webtop – ", "ON369 is such a tool: ")}</p>

<h2>How a webtop differs from other starting points</h2>
<h3>Browser bookmarks</h3>
<p>Bookmarks are a list. They are good for storing many links, and weaker at showing the few you use all the time. A webtop turns the important ones into a visual page. Read <a href="/blog/webtop-vs-bookmark-manager/">webtop or bookmark manager?</a> for a closer comparison.</p>
<h3>The browser's new-tab page</h3>
<p>A new-tab page usually shows a few recent or most-visited sites that the browser chooses. A webtop shows what <em>you</em> choose, in the order and groups you choose.</p>
<h3>Start-page websites</h3>
<p>Many start pages give you a fixed layout of links and news. A webtop is closer to a desktop: free placement, folders, several workspaces and widgets you can move around.</p>

<h2>Who benefits</h2>
<p>People who open the same handful of sites every day, people who juggle several roles (work, study, a side project), and anyone who has stopped trusting a long bookmark list. Students, developers, designers, writers and traders each get a head start from ready-made layouts. See the <a href="/use-cases/">use cases</a>.</p>

<h2>Things to keep in mind</h2>
<ul>
  <li>A webtop is only as useful as what you put on it. Start with the ten sites you open most.</li>
  <li>Because the webtop lives in your browser, keep a backup. ON369 can save a backup file or an optional cloud backup.</li>
  <li>A webtop does not replace a password manager or an archive of everything you may ever want to read.</li>
</ul>

<p><a class="cta" href="/">Try a personal webtop</a> &nbsp; or see <a href="/features/">what ON369 can do</a>.</p>`,
    related: ["/blog/webtop-vs-bookmark-manager/", "/features/", "/how-it-works/"] },

  /* ---------------------------------------------------------------------------------------------- Article 2 */
  { path: "/blog/webtop-vs-bookmark-manager/", nav: "Webtop or bookmark manager?", hidden: true, changefreq: "monthly", lastmod: "2026-12-13",
    article: { published: "2026-12-13", modified: "2026-12-13" },
    title: "Webtop or Bookmark Manager? How to Choose | ON369",
    description: "Not sure whether you need a bookmark manager or a webtop? Compare how each one works, where each is strongest and how to use both together.",
    h1: "Webtop or bookmark manager? How to choose",
    body: () => `
<p class="lead">Both help you get back to websites you care about. They are built for different jobs, and you do not have to pick only one.</p>

<h2>A bookmark manager is an archive</h2>
<p>A bookmark manager stores links. Its strengths are volume and retrieval: hundreds or thousands of saved pages, folders, tags and search. It is the right tool when you want to <em>keep</em> something to find later, such as an article, a recipe or a reference.</p>

<h2>A webtop is a place to work from</h2>
<p>A webtop shows your most-used sites as icons on a page you arrange yourself. Its strengths are speed and layout: the sites you use every day are visible at a glance, grouped the way you think about them, with tools such as a clock, a calendar or a to-do list beside them. It is the right tool when you want to <em>start</em> from something, every day.</p>

<h2>Side by side</h2>
<table>
  <thead><tr><th>Question</th><th>Bookmark manager</th><th>Webtop</th></tr></thead>
  <tbody>
    <tr><td>Best for</td><td>Saving many links to find later</td><td>Reaching a few important sites fast</td></tr>
    <tr><td>How you find things</td><td>Search, tags and folders</td><td>Icons you can see and arrange</td></tr>
    <tr><td>Handles thousands of links</td><td>Usually yes</td><td>Not its purpose</td></tr>
    <tr><td>Extras beside the links</td><td>Rarely</td><td>Widgets, apps, several workspaces</td></tr>
    <tr><td>Daily use</td><td>Open it when you need to look something up</td><td>Open it as your starting page</td></tr>
  </tbody>
</table>

<h2>How to decide</h2>
<ul>
  <li>Do you open the same ten to fifty sites most days? A webtop will save you clicks.</li>
  <li>Do you save lots of pages to read or reference later? Keep a bookmark manager for that.</li>
  <li>Do you switch between roles, like work and study? Separate webtops keep them apart.</li>
  <li>Do you want live information near your links, such as time, tasks or market data? That is what widgets are for.</li>
</ul>

<h2>Using both</h2>
<p>Many people keep a bookmark archive and a webtop. Put the sites you use daily on the webtop, and leave the long tail of saved pages in your bookmarks. ON369 can import your browser's bookmarks file, so you can bring across a folder at a time and promote the favourites.</p>

<h2>What ON369 does not do</h2>
<p>ON369 is not a read-it-later service or a full-text archive of pages, and it does not sync your browser's own bookmarks automatically. It does let you save a backup file, or sign in with Google for an optional cloud backup.</p>

<p><a class="cta" href="/">Try ON369</a> &nbsp; or read <a href="/blog/what-is-a-webtop/">what a webtop is</a>.</p>`,
    related: ["/blog/what-is-a-webtop/", "/how-it-works/", "/faq/"] }
];

/* ------------------------------------------------------------------------------------------------ rendering */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (p) => SITE + p;
const byPath = Object.fromEntries(PAGES.map((p) => [p.path, p]));
const NAV = [["/features/", "Features"], ["/how-it-works/", "How it works"], ["/use-cases/", "Use cases"], ["/faq/", "FAQ"], ["/blog/", "Blog"], ["/about/", "About"]];
const FOOTER = [["/", "Open ON369"], ...NAV, ["/privacy/", "Privacy"], ["/terms/", "Terms"]];

function crumbsOf(page){
  const list = [["Home", "/"]];
  if(page.path.startsWith("/blog/") && page.path !== "/blog/") list.push(["Blog", "/blog/"]);
  list.push([page.nav === "What is a webtop?" || page.hidden ? page.h1 : page.nav, page.path]);
  return list;
}

function jsonld(page){
  const org = { "@type": "Organization", "@id": SITE + "/#org", name: NAME, url: SITE + "/", logo: { "@type": "ImageObject", url: SITE + "/icons/on369-512.png", width: 512, height: 512 } };
  const graph = [
    { "@type": "WebSite", "@id": SITE + "/#website", url: SITE + "/", name: NAME, inLanguage: "en", publisher: { "@id": SITE + "/#org" } },
    org,
    { "@type": "WebPage", "@id": abs(page.path) + "#webpage", url: abs(page.path), name: page.title, description: page.description, inLanguage: "en", isPartOf: { "@id": SITE + "/#website" }, breadcrumb: { "@id": abs(page.path) + "#breadcrumb" } },
    { "@type": "BreadcrumbList", "@id": abs(page.path) + "#breadcrumb", itemListElement: crumbsOf(page).map(([n, p], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: abs(p) })) }
  ];
  if(page.faq) graph.push({ "@type": "FAQPage", "@id": abs(page.path) + "#faq", mainEntity: page.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  if(page.article) graph.push({ "@type": "BlogPosting", "@id": abs(page.path) + "#article", headline: page.h1, description: page.description, inLanguage: "en", url: abs(page.path), mainEntityOfPage: { "@id": abs(page.path) + "#webpage" },
    datePublished: page.article.published, dateModified: page.article.modified, image: SOCIAL_IMAGE, author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" } });
  return { "@context": "https://schema.org", "@graph": graph };
}

function render(page){
  const url = abs(page.path), isArticle = !!page.article;
  const nav = NAV.map(([p, n]) => `<li><a href="${p}"${(page.path === p || (p === "/blog/" && page.path.startsWith("/blog/"))) ? ' aria-current="page"' : ""}>${n}</a></li>`).join("");
  const foot = FOOTER.map(([p, n]) => `<li><a href="${p}">${n}</a></li>`).join("");
  const crumbs = crumbsOf(page).map(([n, p], i, a) => `<li>${i < a.length - 1 ? `<a href="${p}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}</li>`).join("");
  const related = (page.related || []).map((p) => `<li><a href="${p}">${esc(byPath[p].h1)}</a></li>`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" sizes="16x16" href="/icons/icon-16.png">
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/on369-192.png">
<link rel="apple-touch-icon" href="/icons/on369-192.png">
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#0f1a14">
<meta property="og:type" content="${isArticle ? "article" : "website"}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="${SOCIAL_IMAGE}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="ON369: your personal webtop, with websites and web apps as icons and folders">${isArticle ? `
<meta property="article:published_time" content="${page.article.published}">
<meta property="article:modified_time" content="${page.article.modified}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:url" content="${url}">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.description)}">
<meta name="twitter:image" content="${SOCIAL_IMAGE}">
<meta name="twitter:image:alt" content="ON369: your personal webtop, with websites and web apps as icons and folders">
<link rel="stylesheet" href="/css/public.css">
<script type="application/ld+json">
${JSON.stringify(jsonld(page), null, 2)}
</script>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/" aria-label="ON369 home"><img src="${LOGO}" width="72" height="34" alt="ON369"></a>
    <nav class="site-nav" aria-label="Main"><ul>${nav}</ul></nav>
    <a class="cta" href="/">Open ON369</a>
  </div>
</header>
<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs}</ol></nav>
  <main id="main">
    <article>
      <h1>${esc(page.h1)}</h1>
${page.body(page, PAGES)}
${related ? `      <aside class="related" aria-labelledby="rel"><h2 id="rel" style="margin-top:0">Keep reading</h2><ul>${related}</ul></aside>` : ""}
    </article>
  </main>
</div>
<footer class="site-footer">
  <div class="wrap">
    <nav aria-label="Footer"><ul>${foot}</ul></nav>
    <p>ON369 – your personal webtop. <a href="/">on369.top</a></p>
  </div>
</footer>
</body>
</html>
`;
}

for(const page of PAGES){
  const file = path.join(ROOT, page.path.replace(/^\//, ""), "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, render(page));
}

// The old address of the About page (about.html) keeps working for anyone who has it, without being listed in search results.
fs.writeFileSync(path.join(ROOT, "about.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="0; url=/about/">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${SITE}/about/">
<title>About ON369 – Your Personal Webtop</title>
</head>
<body><p>This page has moved to <a href="/about/">${SITE}/about/</a>.</p></body>
</html>
`);

// sitemap.xml: every public page that should be found. Dates are the pages' own "lastmod" values above, changed by hand.
const urls = [{ loc: SITE + "/", lastmod: "2026-12-13", changefreq: "weekly", priority: "1.0" }].concat(PAGES.map((p) => ({ loc: abs(p.path), lastmod: p.lastmod, changefreq: p.changefreq, priority: p.path === "/features/" || p.path === "/about/" || p.path === "/how-it-works/" ? "0.8" : "0.6" })));
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}
</urlset>
`);

// llms.txt: a short, plain description for AI assistants (an optional, emerging convention).
const link = (p) => `- [${p.h1}](${abs(p.path)}): ${p.description}`;
fs.writeFileSync(path.join(ROOT, "llms.txt"), `# ON369

> ${POSITIONING}

ON369 is free to use and needs no account. Your webtop is stored in your own browser, with an optional backup file or cloud backup. It is built for modern desktop and mobile browsers and can be installed from the browser menu.

## Learn about ON369
${PAGES.filter((p) => !p.article && !p.blogIndex && !p.footerOnly).map(link).join("\n")}

## Articles
${PAGES.filter((p) => p.article).map(link).join("\n")}

## Policies
${PAGES.filter((p) => p.footerOnly).map(link).join("\n")}

## Use it
- [Open ON369](${SITE}/): the app itself. It needs JavaScript.

## Limits
- Not a read-it-later service or a full archive of web pages.
- Browser support is most tested on Chromium-based browsers; Firefox and Safari are not yet confirmed.
- The browser extension, smart folders and requests for custom widgets are planned, not available.
`);

console.log(`Made ${PAGES.length} pages, sitemap.xml and llms.txt.`);
