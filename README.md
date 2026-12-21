# Giggle

A dating app for Android, iOS and web built with Expo SDK 58. The default demo works offline. The optional Node API connects real accounts using Supabase Auth, Postgres and private AWS S3 media.

See [backend setup and API reference](server/README.md) to test multiple accounts locally or configure cloud services.

## Connected development

This workspace is linked to Giggle in the Melodex Supabase organization (Mumbai). The ignored local environment files select the live project. Run `npm --prefix server start` and `npx expo start --web --port 8081` in separate terminals. The Node API listens on the development machine at 127.0.0.1:4001. The in-memory sandbox uses a different port. For Expo Go on trusted Wi-Fi, set HOST=0.0.0.0 in server/.env and restart the API. Native development builds replace the loopback API hostname with Metro’s private IPv4 address. Use a reachable HTTPS API URL on other networks and in production. A fresh clone without environment files uses the offline demo.

## Run locally

Use Node 24 LTS or newer and npm.

```sh
npm install
npx expo start
```

Press **i** for an iOS simulator or **a** for an Android emulator with the corresponding development tools installed. On a phone, use an Expo client compatible with SDK 58.

For web, run `npx expo start --web`. The desktop navigation moves to the top and Chats opens a split inbox.

## Try the offline demo flows

- Drag a card past 23% of its width or use the cross and heart. The middle button undoes the most recent reaction. Open the sliders to filter by category.
- Every second like can trigger a match while candidates remain. The app ranks eligible profiles by tag overlap. Undo keeps matches with existing conversations.
- Tap a match’s name or portrait in Chats to open their profile. Scroll for three photos, two prompts and a synthetic voice intro. Reply to a photo or prompt to share it with your message. Tap the message preview to open a conversation directly.
- Open Chats to search by name, send a message or share a liked meme. Replies are scripted with a short delay.
- Start a blind date, send an icebreaker and request a reveal. The second person's consent is simulated. Continuing after reveal adds the conversation to Chats. Ending a date removes that date and its thread.
- In Profile → Edit profile, choose up to eight photos, set the cover, and add education, work and up to three prompts. Record a voice intro of up to 30 seconds with microphone permission. Browser recording requires HTTPS or localhost. Save changes to keep edits on this device.
- Use the conversation starters button in a named chat to quote a profile answer and add your own reply before sending.
- Profile includes a liked gallery and a breakdown of the two tags per liked meme. Settings controls age, distance, discovery, online indicators and in-app alerts. Blocks hide conversations. Reports stay on the device.

Zustand persists state under `giggle-v1` using AsyncStorage. Clear site or app data to reset the demo. In-flight timers and temporary UI panels reset on reload.

## Project map

- `app/` contains Expo Router screens and layouts.
- `components/` contains shared styling, controls, cards, conversations and forms.
- `data/` contains 20 captioned memes, 12 profiles including the viewer, and five initial conversations.
- `store/` contains reaction history, matching, chat simulation and persistence.
- `assets/` contains local photos. See [photo sources](assets/SOURCES.md). The people pictured are models for fictional profiles and have no implied connection to the app.

## Validate

```sh
npm run typecheck
npx expo install --check
npx expo export --platform web
```

Serve the exported `dist/` folder with a single-page fallback to `index.html` for direct routes. Use `npx expo export --platform all` to check native JavaScript bundles too.

## Meme studio

Run `npm --prefix admin ci` once, then `npm run admin` from the root and open http://127.0.0.1:4173 on this computer. Run `npm run backend` and Expo separately. The admin server reads the same ignored server/.env as the API. It is intended for one trusted local operator. Anyone with local access can publish. Never expose or proxy the admin port to the internet.

Choose one or more static PNG, JPEG or WebP files, set a description and two categories for each, and publish. Images are auto-oriented and fitted onto white 1080 × 1350 WebP cards without cropping. The authenticated feed checks for updates on its next foreground sync. Only uploaded cards enter the deck. The admin panel shows the latest 12. Run `node --test admin/upload.test.js` to test publishing through matching without touching live data.
