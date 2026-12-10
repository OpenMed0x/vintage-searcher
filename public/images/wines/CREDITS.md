# Image credits

Every photograph in this directory is used under the [Unsplash
License](https://unsplash.com/license): free to use, including commercially, with
no permission needed. The files are committed here so the site never hotlinks a
third-party CDN at first paint.

| File | Original |
| --- | --- |
| `bordeaux.jpg` | https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb |
| `burgundy.jpg` | https://images.unsplash.com/photo-1473973266408-ed4e27abdd47 |
| `champagne.jpg` | https://images.unsplash.com/photo-1566633806327-68e152aaf26d |
| `italy.jpg` | https://images.unsplash.com/photo-1510812431401-41d2bd2722f3 |
| `rhone.jpg` | https://images.unsplash.com/photo-1516594915697-87eb3b1c14ea |
| `glass.jpg` | https://images.unsplash.com/photo-1568213816046-0ee1c42bd559 |
| `cellar.jpg` | https://images.unsplash.com/photo-1504279577054-acfeccf8fc52 |
| `vineyard.jpg` | https://images.unsplash.com/photo-1504279577054-acfeccf8fc52 |

Each file was downloaded at `w=1600&q=72` and is roughly 150–300 KB. If you swap
in your own photography, replace the file and update `IMG` in
`lib/local-data.js` — no other code needs to change.

The previous `glass.jpg` pointed at `photo-1455885666463-3e1d1c7b0f4a`, which
now answers 404, so the wine-card fallback was broken; the replacement above is
a tasting flight on a barrel.
