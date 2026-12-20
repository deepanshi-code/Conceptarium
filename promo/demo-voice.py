# Narration for the feature demo (record-demo.mjs). Two steps:
#   python promo/demo-voice.py speak <frames-dir>            speak every line (Windows built-in voice, offline) and
#                                                           write durations.json, which the recorder uses to time scenes
#   python promo/demo-voice.py mix <frames-dir> <video> <out> place each line at its scene and mix it into the MP4
import array, json, subprocess, sys, wave
from pathlib import Path
import imageio_ffmpeg

VOICE = 'Microsoft Zira Desktop'
# (scene, line). SSML <break/> gives natural pauses. One line per scene; the recorder holds each scene until its
# line has finished.
LINES = [
    ('intro', 'This is Conceptarium, <break time="80ms"/> a free 3D learning site for engineering students. '
              '<break time="250ms"/> We tested it with students, <break time="100ms"/> and fixed the three things that slowed them down.'),
    ('multi', 'First: <break time="120ms"/> you can now type several values at once. <break time="150ms"/> '
              'Separate them with commas, <break time="80ms"/> press Enter, <break time="150ms"/> and every key goes in, '
              '<break time="80ms"/> with each step of the rebalancing shown.'),
    ('steps', 'Second: <break time="120ms"/> you can see any step again. <break time="150ms"/> Click a line in the step list, '
              '<break time="100ms"/> or use Back and Next to move one step at a time.'),
    ('undo', 'Third: <break time="120ms"/> you can go back. <break time="150ms"/> Undo returns the tree to how it was '
             'before your last change, <break time="80ms"/> up to thirty changes back.'),
    ('hanoi', 'Back, <break time="60ms"/> Next <break time="60ms"/> and Replay now work on every model that plays. '
              '<break time="200ms"/> In the Tower of Hanoi, <break time="80ms"/> Back plays the last move in reverse.'),
    ('mitosis', 'In cell division, <break time="80ms"/> they step through each phase.'),
    ('stress', 'And in the tensile test, <break time="80ms"/> stepping back from the fracture <break time="80ms"/> makes the broken bar whole again.'),
    ('end', 'Conceptarium is free, <break time="100ms"/> needs no sign-up, <break time="100ms"/> and works offline.'),
]
SCENE_LEAD = 0.5  # seconds into a scene before its line starts


def trim_tail(path):
    # The voice engine leaves silence at the end of each clip: trim it, so timing uses the real speech length.
    with wave.open(str(path)) as w:
        params = w.getparams()
        data = array.array('h', w.readframes(w.getnframes()))
    ch = params.nchannels
    end = len(data)
    while end > ch and abs(data[end - ch]) < 300:
        end -= ch
    end = min(len(data), end + int(params.framerate * 0.08) * ch)
    with wave.open(str(path), 'wb') as w:
        w.setparams(params)
        w.writeframes(data[:end].tobytes())


def speak(frames_dir):
    work = frames_dir / 'voice'
    work.mkdir(parents=True, exist_ok=True)
    ps = ['Add-Type -AssemblyName System.Speech', '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer', f"$s.SelectVoice('{VOICE}')"]
    for i, (_, text) in enumerate(LINES):
        ssml = ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'
                f'<prosody rate="-4%" pitch="-3%">{text}</prosody></speak>')
        path = (work / f'line{i}.wav').resolve()
        ps += [f"$s.SetOutputToWaveFile('{path}')", f"$s.SpeakSsml('{ssml.replace(chr(39), chr(39) * 2)}')"]
    ps.append('$s.SetOutputToNull()')
    (work / 'speak.ps1').write_text('\n'.join(ps), encoding='utf-8-sig')
    subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(work / 'speak.ps1')], check=True)
    durations = {}
    for i, (scene, _) in enumerate(LINES):
        trim_tail(work / f'line{i}.wav')
        with wave.open(str(work / f'line{i}.wav')) as w:
            durations[scene] = round(w.getnframes() / w.getframerate(), 2)
    frames_dir.mkdir(parents=True, exist_ok=True)
    (frames_dir / 'durations.json').write_text(json.dumps({'lead': SCENE_LEAD, 'lines': durations}, indent=1))
    print(json.dumps(durations, indent=1), '\ntotal speech', round(sum(durations.values()), 1), 's')


def mix(frames_dir, video, out):
    work = frames_dir / 'voice'
    scenes = json.loads((frames_dir / 'scene-times.json').read_text())
    starts, prev_end = [], 0.0
    for i, (scene, text) in enumerate(LINES):
        with wave.open(str(work / f'line{i}.wav')) as w:
            dur = w.getnframes() / w.getframerate()
        start = max(scenes[scene] + SCENE_LEAD, prev_end + 0.15)  # never overlap the previous line
        starts.append(start)
        prev_end = start + dur
        print(f'{start:6.2f}s  {dur:4.1f}s  {scene:8}  {text[:50]}')
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    inputs, chains = ['-i', video], []
    for i, start in enumerate(starts):
        inputs += ['-i', str(work / f'line{i}.wav')]
        chains.append(f'[{i + 1}:a]aresample=48000,adelay={int(start * 1000)}:all=1[a{i}]')
    mixed = ''.join(f'[a{i}]' for i in range(len(starts)))
    graph = ';'.join(chains) + (f';{mixed}amix=inputs={len(starts)}:normalize=0,highpass=f=80,lowpass=f=9000,'
                                'acompressor=threshold=-18dB:ratio=3,loudnorm=I=-16:TP=-1.5,aresample=48000,apad[aout]')
    subprocess.run([ff, '-y', '-loglevel', 'error', *inputs, '-filter_complex', graph, '-map', '0:v', '-map', '[aout]',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], check=True)
    print('written', out, round(Path(out).stat().st_size / 1e6, 1), 'MB')


if __name__ == '__main__':
    mode, frames = sys.argv[1], Path(sys.argv[2])
    speak(frames) if mode == 'speak' else mix(frames, sys.argv[3], sys.argv[4])
