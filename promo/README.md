# Trailer

`conceptarium-trailer.mp4` (1080p, ~57 s, ~11 MB, with narration) is a screen recording of the real site with captions, for
LinkedIn / Instagram / WhatsApp. It is not committed (see `.gitignore`); remake it after UI changes:

```
python serve.py 5175                                    # in one terminal
node promo/record-trailer.mjs http://localhost:5175/ promo/frames
pip install imageio-ffmpeg                               # once: provides ffmpeg
python promo/make-trailer.py promo/frames promo/trailer-silent.mp4
python promo/add-voice.py promo/frames promo/trailer-silent.mp4 promo/conceptarium-trailer.mp4
```

`record-trailer.mjs` drives headless Chrome (DevTools screencast) through the scenes; `make-trailer.py` turns the
frames into a 30 fps H.264 MP4 and notes where each scene starts; `add-voice.py` speaks the narration
(Windows' built-in Microsoft Zira voice, offline; pass another installed voice name as a 4th argument) and syncs each
line to its scene. The script's lines are at the top of `add-voice.py`.

# Feature demo

`conceptarium-demo.mp4` (1080p, ~76 s, ~6 MB, narrated, not committed) shows what changed after student testing: typing
several values at once, seeing any step again (clickable step list, Back / Next), Undo, and Back / Next / Replay on
other models. Remake it with:

```
python serve.py 5175                                                          # in one terminal
python promo/demo-voice.py speak promo/demo-frames                            # narration first: it sets scene lengths
node promo/record-demo.mjs http://localhost:5175/ promo/demo-frames
python promo/make-trailer.py promo/demo-frames promo/demo-silent.mp4
python promo/demo-voice.py mix promo/demo-frames promo/demo-silent.mp4 promo/conceptarium-demo.mp4
```

The narration lines are at the top of `demo-voice.py`; each scene in `record-demo.mjs` is held until its line ends.
The recorder keeps a browser profile in `%TEMP%\conceptarium-demo-profile` so Three.js stays cached between runs
(the CDN is sometimes slow enough to make a fresh first load fail).

# Whole-project demo

`conceptarium-project-demo.mp4` (1080p, ~87 s, narrated with Microsoft's neural voice `en-US-AndrewNeural`, not
committed) tours the whole site: home, the concept models across subjects, data structures, Predict-then-check,
practice, quiz, Ask and search. The voice comes from `edge-tts` (`pip install --user edge-tts`), which sends only the
narration text to Microsoft's speech service. Remake it with:

```
python serve.py 5175                                                                     # in one terminal
python promo/project-voice.py speak promo/project-frames                                 # narration first
node promo/record-project.mjs http://localhost:5175/ promo/project-frames
python promo/make-trailer.py promo/project-frames promo/project-silent.mp4 --keep-fades
python promo/project-voice.py mix promo/project-frames promo/project-silent.mp4 promo/conceptarium-project-demo.mp4
```

`--keep-fades` keeps real-time pacing so the montage cuts stay on the spoken words (and the dark Ctrl K backdrop is
not mistaken for a fade).
