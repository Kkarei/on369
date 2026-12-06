# Isolated TradingView host (optional, recommended)

on369's TradingView tiles run TradingView's script. By default that script runs inside on369's own page, so it has the
same access as on369's code. This folder lets you run it on a **separate website address** instead, so it can never touch
on369's data. The widgets look and work the same.

1. Make a new, empty GitHub repository (for example `on369-widgets`). Copy `tv-frame.html` and `tv-frame.js` into it.
2. In that repository: Settings > Pages > deploy from the main branch.
3. Give it its own address, for example `widgets.on369.top`: add a `CNAME` file containing that name, and a DNS
   `CNAME` record for `widgets` pointing to `<your-github-name>.github.io`. Turn on "Enforce HTTPS".
4. In on369's `js/webtop/market-tiles.js` set
   `const TV_FRAME_URL = "https://widgets.on369.top/tv-frame.html";`
   (if you chose another address, also change it in the `frame-src` part of the Content-Security-Policy in `index.html`).
5. Open a TradingView tile. If the tiles are blank, set `TV_FRAME_URL` back to `""` and tell me.

The address must be a different origin from on369's own, or on369 ignores it (that would give no protection).
