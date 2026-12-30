# PropNexa Homepage Showcase Videos

Place real MP4 property showcase video files in this folder (for example: `villa-tour.mp4`, `apartment-walkthrough.mp4`).

Then register each video in `Frontend/src/data/showcaseVideos.js`:

```js
export const SHOWCASE_VIDEOS = [
  {
    id: "villa-tour",
    title: "Modern Villa Walkthrough",
    description: "Explore architectural highlights and outdoor living spaces.",
    src: "/videos/villa-tour.mp4",
    poster: "", // Optional poster image URL/path
  },
];
```

- Supported format: **MP4** (`.mp4`)
- No fake URLs or dummy videos are included by default.
- Videos never autoplay on page load or when switching slides.
