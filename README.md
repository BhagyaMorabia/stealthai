# StealthAI

Windows Electron overlay for meetings: live transcription (Groq Whisper), screen context, and quick AI answers. The window uses native `WDA_EXCLUDEFROMCAPTURE` so it stays off typical screen captures.

## Requirements

- Windows 10/11 (build **19041+**)
- Node.js 18+
- [Groq API key](https://console.groq.com/) (free tier)

## Setup

```bash
npm install
npm run rebuild-native   # build native/overlay.node (Visual Studio Build Tools required)
npm run dev
```

## Build / package

```bash
npm run build
npm run make
```

Do **not** commit a real `.env` or API key; configure the key in the in-app Settings / setup wizard.
