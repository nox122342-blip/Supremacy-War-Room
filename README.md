# Supremacy War Room

Supremacy War Room is a strategy-sharing and command-planning app for **Supremacy: World War 3**. Players publish game plans, browse the community feed, discuss tactics, message each other, and keep a personal list of high-priority targets.

**[Open the web app](https://nox122342-blip.github.io/Supremacy-War-Room/)** · **[Download for Windows and Android](https://github.com/nox122342-blip/Supremacy-War-Room/releases/latest)**

## Features

- **Strategy feed** – browse community game plans with search and category filters (Economy, Warfare, Diplomacy, Logistics). The feed loads in pages with a "Load more" option.
- **Publish strategies** – share a plan with a title, faction, theatre, category, game phase (Early, Mid, Late), summary, up to 8 steps, and tags.
- **Interactive map** – every strategy is placed on a globe/world map by theatre (North America, South America, Europe, Middle East, Africa, Asia-Pacific, or Global).
- **Strategic map** – open the full operational map from the top navigation (use **War room** to return). Pan and zoom, inspect intel for playable countries, place attack/defend/support/friendly/enemy/HQ markers, plan routes, edit each operation's strategy, troops, and notes, and pick a map colour theme. Publish a map as a strategy or share it privately in a message; recipients can reopen and edit their own copy. The map works offline, and strategies saved offline stay on the device.
  Use **Global Conflict** for the overview, **Intel** for the selected country's example details, and **Orders** to place and edit operations. Country selection outside Orders does not place markers.
  The map is an original planning aid with real-world first-order subdivisions and example intel, not the game's exact province map or live match data. Subdivision data is from [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/), and omits Antarctica, some tiny countries and disputed areas. Use the zoom buttons or mouse wheel and **Fit world** to navigate. Operations are placed on the existing country markers, not individual subdivisions. Country markers now use geographic positions; check manually positioned markers in older plans against the updated map.
  The fallback country map is [World map - low resolution](https://commons.wikimedia.org/wiki/File:World_map_-_low_resolution.svg) by Al MacDonald and Wikimedia contributors, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); it is recolored in the app.
- **Comments** – discuss any strategy with other commanders.
- **Private messages** – send one-to-one messages to other registered users, with unread counts.
- **Alliances** – create or join an alliance (up to 128 members).
- **Manage your content** – delete your own strategies and comments.
- **Automatic updates** – Windows downloads and installs releases automatically, restarting the app; save any unfinished work. Android downloads the signed APK and opens the system installer, which requires your approval and may ask you to allow installs from this app.
- **High-priority targets** – keep up to 10 personal targets per account.
- **Accounts** – register and sign in with a username and password. Passwords are hashed with bcrypt, and sign-in attempts are rate limited.
- **Offline mode** – if the server is unreachable, you can still write private strategy drafts and targets, which are saved on your device.
- **Personalization** – switch between the streamlined Tactical theme and the original Classic theme in Menu → Appearance, and choose an interface accent color. Preferences are saved on this device.
- **Responsive design** – works on phones, tablets, and desktops, with touch-friendly controls and an animated tactical-grid look.

## Get the app

| Platform | How to get it |
| --- | --- |
| Web | Open the [web app](https://nox122342-blip.github.io/Supremacy-War-Room/) in any modern browser. |
| Windows | Download `Supremacy War Room Setup.exe` from the [latest release](https://github.com/nox122342-blip/Supremacy-War-Room/releases/latest) and run it. |
| Android | Download `Supremacy-War-Room-Release.apk` from the [latest release](https://github.com/nox122342-blip/Supremacy-War-Room/releases/latest) and install it. Android may ask you to allow installs from your browser or file manager. |

The apps connect to the public server automatically; no setup or server address is needed. Advanced users can enter a custom server URL from the top-right menu.

Automatic updates require the app to be running and connected to the internet. Existing versions without the updater need one manual upgrade to a version that includes it. Android updates must use the same signing key as the installed app; debug APKs cannot update a production-signed install (or vice versa).

For a self-hosted deployment, apply the Supabase migrations and deploy the updated API before using map attachments in strategies or messages.

## How it works

- **Client:** React, TypeScript, and Vite. It is packaged for Windows with Electron and for Android with Capacitor.
- **API:** a Supabase Edge Function, with an Express server available for local development and self-hosting.
- **Database:** Supabase PostgreSQL with row-level security; only the server can access application tables.
- **Hosting:** GitHub Pages for the web app and GitHub Releases for installers.

## Run locally

Requires Node.js 20.19+ or 22.12+.

1. Copy `.env.example` to `.env` and set `SUPABASE_SERVICE_ROLE_KEY` to your server-only Supabase service-role key. Never commit `.env` or share this key.
2. Run:

```sh
npm install
npm run dev
```

The app opens at `http://localhost:5173` and uses a local API on port `3001`.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the production web client. |
| `npm run lint` | Check the code. |
| `npm run desktop:exe` | Build the Windows installer. |
| `npm run android:apk` | Build an Android APK. |

## Releases

Pushing to `main` redeploys the web app. Pushing a version tag such as `v1.0.9` (matching `package.json`) builds the signed Android APK, Windows installer, package, and update metadata and publishes them together to GitHub Releases. Windows updates use the generated `latest.yml`; Android requires the release APK's GitHub SHA-256 digest and a consistent Android signing key.
