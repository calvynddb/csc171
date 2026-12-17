# Requirements

## Play

Use a desktop browser with Canvas 2D, Web Audio, HTML audio, Web Workers and gzip DecompressionStream support. The game was checked in Microsoft Edge on Windows with a keyboard and mouse. Enable browser storage to retain preferences and progress. Serve the site over HTTP.

The optional Windows player build uses Windows 10 or 11 and a modern browser. Extract the ZIP and run `Below the Bell.exe`. Keep the launcher open while playing. Its local server uses 127.0.0.1 on port 5188. The player build contains its assets and needs no Node.js installation.

## Develop and test

* Node.js 24 (tested with 24.16.0), npm and Git on PATH. The TypeScript tests run directly in Node.
* Internet access for the first `npm ci`, including the pixelfx GitHub dependency. The lockfile pins JavaScript packages.
* PowerShell and the .NET Framework C# compiler on Windows only if building the optional launcher.

## Regenerate the soundtrack

The WAVs are included. Only composers rebuilding them need Python 3 and NumPy. From the project root run

```sh
python -m pip install -r requirements.txt
python scripts/score.py
```

This overwrites `public/audio/landing.wav`, `public/audio/descent.wav` and `public/audio/combat.wav`. The script uses seeded synthesis, layered percussion, resonant partials and stereo positioning. No external sound library or audio service is needed.
