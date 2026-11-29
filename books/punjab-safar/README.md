# London ton Punjab — Kirat da pehla safar

Personal beginner reader (~5,000 words), romanized Punjabi only. Source: [`story.md`](story.md).

## Build EPUB (Mac)

**Option A — pandoc (recommended)**

```bash
cd "/Users/sachinchopra/Projects/Quizlet App/books/punjab-safar"
pandoc story.md -o punjab-safar.epub --metadata-file=metadata.yaml
```

If `pandoc` is not installed:

```bash
brew install pandoc
```

**Option B — Calibre (no terminal)**

1. Install [Calibre](https://calibre-ebook.com/).
2. Add `story.md` to the library.
3. Convert → output format **EPUB** → OK.
4. Use the generated `.epub` file below.

## Put it on your Kindle

1. **Send to Kindle (easiest)**  
   Open [Send to Kindle](https://www.amazon.com/sendtokindle) in a browser (or the Send to Kindle app). Upload `punjab-safar.epub`. On the Kindle, connect to Wi‑Fi and sync; the book appears under **Library**.

2. **Email**  
   In Amazon → **Account** → **Content & Devices** → **Preferences** → **Personal Document Settings**, note your `@kindle.com` address and add your sending email to the approved list. Email `punjab-safar.epub` as an attachment to that address.

3. **USB**  
   Plug in the Kindle, open its `documents` folder, and copy the EPUB there (works on some devices; Send to Kindle is more reliable on newer Kindles).

## Plain text fallback

You can email a `.txt` version to your Kindle address, but chapters and line breaks are worse than EPUB. Prefer EPUB.

## Word count

```bash
wc -w story.md
```

(Includes the outline block at the top; the story body is the bulk of the count.)

## Later: in-app use

This folder is standalone. To add levels to Simple Punjabi, split chapters into CSV story levels under `vocab/` separately.
