# Narration for the whole-project demo (record-project.mjs), spoken by a Microsoft neural voice through edge-tts
# (online: only the narration text below is sent). Two steps:
#   python promo/project-voice.py speak <frames-dir>             speak every line; write durations.json (scene lengths
#                                                               and when each word is spoken, for cuts on a word)
#   python promo/project-voice.py mix <frames-dir> <video> <out>  place each line at its scene and mix it into the MP4
import asyncio, json, subprocess, sys, wave
from pathlib import Path
import edge_tts
import imageio_ffmpeg

VOICE = 'en-US-AndrewNeural'
RATE = '+6%'
LEAD = 0.35  # seconds into a scene before its line starts

LINES = [
    ('hook', 'Engineering students are told to imagine things they have never seen. Bending moments. Electron orbitals. '
             'Recursion. Conceptarium lets you see them, and move them.'),
    ('sky', 'It is a free website with fifty-eight interactive 3D models, across fifteen subjects. '
            'Every star in this sky is a concept you can open.'),
    ('beam', 'Open beams, and drag the load. The shear force and bending moment diagrams redraw as you move it.'),
    ('montage', 'Every subject works the same way. Projectile motion. A four-stroke engine. Eigenvectors. '
                'Atomic orbitals. A living cell. Circuits. And truss bridges.'),
    ('structures', 'Algorithms play out step by step. Type a few keys, and the tree inserts and rebalances them. '
                   'Back, Next and Undo let you replay any moment.'),
    ('predict', 'Before showing the answer, it asks you to predict. Throw at sixty degrees instead of thirty, '
                'and the ball lands at the same distance. Guess first, and it sticks.'),
    ('practice', 'Every concept has exam-style practice, with fresh numbers each time, and step-by-step solutions.'),
    ('quiz', 'And a quick quiz checks what you have learned.'),
    ('ask', 'Stuck? Ask in plain English. The answer comes straight from the lessons.'),
    ('search', 'Press Control K to jump to any topic in seconds.'),
    ('end', 'Conceptarium is free, needs no sign-up, and works offline. '
            'Open it, and start moving the concepts you were told to imagine.'),
]

FF = imageio_ffmpeg.get_ffmpeg_exe()


async def say(text, mp3):
    words = []
    com = edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary')
    with open(mp3, 'wb') as f:
        async for chunk in com.stream():
            if chunk['type'] == 'audio':
                f.write(chunk['data'])
            elif chunk['type'] == 'WordBoundary':
                words.append({'t': round(chunk['offset'] / 1e7, 3), 'w': chunk['text']})  # offset is in 100 ns units
    return words


def speak(frames_dir):
    work = frames_dir / 'voice'
    work.mkdir(parents=True, exist_ok=True)
    info = {'lead': LEAD, 'lines': {}, 'words': {}}
    for i, (scene, text) in enumerate(LINES):
        mp3, wav = work / f'line{i}.mp3', work / f'line{i}.wav'
        info['words'][scene] = asyncio.run(say(text, mp3))
        # 48 kHz mono WAV, with the silence the service adds at the end trimmed off.
        subprocess.run([FF, '-y', '-loglevel', 'error', '-i', str(mp3), '-af',
                        'areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse',
                        '-ar', '48000', '-ac', '1', str(wav)], check=True)
        with wave.open(str(wav)) as w:
            info['lines'][scene] = round(w.getnframes() / w.getframerate(), 2)
    (frames_dir / 'durations.json').write_text(json.dumps(info, indent=1))
    for scene, d in info['lines'].items():
        print(f'{scene:11} {d:5.1f}s')
    print('total speech', round(sum(info['lines'].values()), 1), 's')


def mix(frames_dir, video, out):
    work = frames_dir / 'voice'
    scenes = json.loads((frames_dir / 'scene-times.json').read_text())
    starts, prev_end = [], 0.0
    for i, (scene, text) in enumerate(LINES):
        with wave.open(str(work / f'line{i}.wav')) as w:
            dur = w.getnframes() / w.getframerate()
        start = max(scenes[scene] + LEAD, prev_end + 0.12)  # never overlap the previous line
        starts.append(start)
        prev_end = start + dur
        print(f'{start:6.2f}s  {dur:4.1f}s  {scene:11} {text[:48]}')
    inputs, chains = ['-i', video], []
    for i, start in enumerate(starts):
        inputs += ['-i', str(work / f'line{i}.wav')]
        chains.append(f'[{i + 1}:a]adelay={int(start * 1000)}:all=1[a{i}]')
    mixed = ''.join(f'[a{i}]' for i in range(len(starts)))
    # Neural voices are already clean: just mix, then normalise loudness for phones and social media.
    graph = ';'.join(chains) + f';{mixed}amix=inputs={len(starts)}:normalize=0,loudnorm=I=-16:TP=-1.5,aresample=48000,apad[aout]'
    subprocess.run([FF, '-y', '-loglevel', 'error', *inputs, '-filter_complex', graph, '-map', '0:v', '-map', '[aout]',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], check=True)
    print('written', out, round(Path(out).stat().st_size / 1e6, 1), 'MB')


if __name__ == '__main__':
    mode, frames = sys.argv[1], Path(sys.argv[2])
    speak(frames) if mode == 'speak' else mix(frames, sys.argv[3], sys.argv[4])
