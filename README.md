# TXST Degree Audit Plus

Chrome extension for Texas State University degree audit pages. It improves course information dialogs by adding quick HB2504 links, meeting date ranges, and building/room locations for each available section.

![Improvements](store-assets/txst-degree-audit-plus-screenshot-1280x800.png)

## Features

- Adds an HB2504 course link beneath the course dialog heading.
- Adds a `Location` column to section tables when building and room data is available.
- Adds a `Dates` column with meeting date ranges.
- Shows `TBA` when location or date information is not available.

## How it works

The extension runs on TXST degree audit worksheet pages and watches the course-link API response used by the page:

```text
https://dw-prod.ec.txstate.edu/responsiveDashboard/api/course-link
```

It matches returned course sections to the section table in the course dialog, then inserts the extra columns without changing the original page data.

## Install locally

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. Open a TXST degree audit worksheet and click a course.

The course information dialog should show an HB2504 link plus `Location` and `Dates` columns when that information is available.

## Project files

- `manifest.json` configures the Chrome extension.
- `pageHook.js` listens for course-link API responses from the page.
- `content.js` adds the HB2504 link and extra section table columns.
- `styles.css` styles the added link and table cells.
- `icons/` contains extension icons.
- `store-assets/` contains Chrome Web Store screenshot assets.

## Packaging

To create a release package, zip the extension source files and assets, excluding generated archives and local development metadata.
