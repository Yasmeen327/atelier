# Mon Petit Atelier

A phone web app to read your own French book a few minutes a day: listen, read aloud, check your words.
The book is never part of these files. You load your own PDF once and the text stays on your phone.

## Publish it free on GitHub Pages

The microphone only works on an https address, which GitHub Pages gives you.

1. On github.com, create a new **public** repository, for example `atelier`. Leave it empty.
2. Open it, choose **Add file > Upload files**, and select **all the files in this folder** (there are no subfolders). Commit.
3. Go to **Settings > Pages**. Under "Build and deployment", set Source to **Deploy from a branch**, Branch **main**, folder **/ (root)**. Save.
4. Wait a minute or two. The Pages screen shows your address: `https://YOUR-NAME.github.io/atelier/`.

## Add it to your home screen

- **Android (Chrome):** open the address, tap the ⋮ menu, then **Add to Home screen** or **Install app**.
- **iPhone (Safari):** open the address in Safari, tap **Share**, then **Add to Home Screen**.

Then open the app, tap **Choose my PDF**, and allow the microphone the first time you tap the mic.

## What needs internet

- Checking your words (speech recognition). In Chrome the audio is sent to Google for this.
- Voices marked "needs internet" in the voice list.

Everything else works offline: the app, your saved text, listening with an offline French voice,
recording yourself, your words and your progress.

## If something looks wrong

- **No French voice:** install one in your phone settings (Android: Text-to-speech output;
  iPhone: Accessibility > Spoken Content > Voices > French).
- **A paragraph is cut in the wrong place:** in the reader, tap ⋯ to edit, split, merge or delete it.
- **"No text found in this PDF":** the PDF is a scan (pictures of pages). Use an edition with real text.
- **Updating the app:** upload the new files over the old ones. Your text and progress are kept.

Built with PDF.js (Apache 2.0), Lora and Nunito fonts (SIL Open Font License).
