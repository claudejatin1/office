"""
Records every line of the game.

    python3 tools/voices/record.py            records what is missing
    python3 tools/voices/record.py boss hr    only these voices
    python3 tools/voices/record.py --again    everything from the start

Kokoro, an open speech model (Apache 2.0), speaks the lines. cast.json describes the voices,
script.js knows who says what. Clips that exist are left alone, so your own recordings stay.
See README.md for the setup.
"""
import argparse
import functools
import json
import os
import subprocess
from pathlib import Path

import lameenc
import numpy as np
import onnxruntime
from kokoro_onnx import Kokoro

from pronunciation import phonemes

HERE = Path(__file__).parent
VOICES = HERE.parent.parent / 'client' / 'voices'
MODELS = Path(os.environ.get('KOKORO_FOLDER', HERE / 'models'))
CAST = json.loads((HERE / 'cast.json').read_text())

SAMPLE_RATE = 24000
# The model describes time in steps of this many samples.
SAMPLES_PER_STEP = 600
KILOBITS = 32
LOUDNESS = 0.115
# The first half of a style is the sound of a voice, the second half its melody and rhythm.
TIMBRE, RHYTHM = slice(0, 128), slice(128, 256)

# A very short phrase sounds flat on its own, so "Come here." is said after it and cut off again.
SHORT = 34
AFTER_SHORT = ' kˈəm hˈɪə.'

# How a mood changes a voice: faster, smaller (higher), and with more force.
MOODS = {
    'talk':       {'pace': 1.00, 'size': 1.000, 'force': 0.0},
    'sleepy':     {'pace': 0.82, 'size': 1.030, 'force': 0.0},
    'happy':      {'pace': 1.03, 'size': 0.980, 'force': 0.0},
    'suspicious': {'pace': 0.92, 'size': 1.015, 'force': 0.0},
    'surprised':  {'pace': 1.03, 'size': 0.975, 'force': 0.3},
    'scared':     {'pace': 1.10, 'size': 0.950, 'force': 0.5},
    'shout':      {'pace': 1.03, 'size': 0.960, 'force': 0.7},
    'angry':      {'pace': 1.04, 'size': 0.960, 'force': 1.0},
}


@functools.cache
def model():
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = os.cpu_count()
    session = onnxruntime.InferenceSession(MODELS / 'kokoro-v1.0.onnx', options, providers=['CPUExecutionProvider'])
    return Kokoro.from_session(session, str(MODELS / 'voices-v1.0.bin'))


@functools.cache
def _style(mix):
    """Several voices mixed into a new one. There is one style for every length of text."""
    total = sum(share for _, share in mix)
    return sum(model().get_voice_style(name) * (share / total) for name, share in mix)[:, 0, :].astype(np.float32)


def style(mix):
    return _style(tuple(mix.items()))


# ---------------------------------------------------------------------------
# Shaping the sound
# ---------------------------------------------------------------------------

def resized(audio, size):
    """The same words from a bigger or smaller body: deeper and slower, or higher and faster."""
    padded = np.concatenate([np.zeros(600), audio, np.zeros(600)])
    length = int(round(len(padded) * size))
    spectrum = np.fft.rfft(padded)
    wanted = np.zeros(length // 2 + 1, dtype=complex)
    shared = min(len(wanted), len(spectrum))
    wanted[:shared] = spectrum[:shared]
    return np.fft.irfft(wanted, length) * size


def with_force(audio, force):
    """People who shout have a brighter, rougher voice."""
    if force == 0:
        return audio
    spectrum = np.fft.rfft(audio)
    pitch = np.fft.rfftfreq(len(audio), 1 / SAMPLE_RATE)
    brighter = 1 + force * 0.9 / (1 + np.exp(-(pitch - 1700) / 350))
    bright = np.fft.irfft(spectrum * brighter, len(audio))
    drive = 1 + force * 1.2
    return np.tanh(bright / np.abs(bright).max() * drive) / np.tanh(drive)


def without_silence(audio, before=0.02, after=0.06):
    loud = np.flatnonzero(np.abs(audio) > np.abs(audio).max() * 0.012)
    start = max(0, loud[0] - int(before * SAMPLE_RATE))
    end = min(len(audio), loud[-1] + int(after * SAMPLE_RATE))
    audio = audio[start:end].copy()
    fade = np.linspace(0, 1, 240)
    audio[:240] *= fade
    audio[-240:] *= fade[::-1]
    return audio


def levelled(audio):
    """Everybody is equally loud, and nothing is clipped."""
    frames = audio[:len(audio) // 480 * 480].reshape(-1, 480)
    levels = np.sqrt((frames ** 2).mean(axis=1))
    speaking = levels[levels > levels.max() * 0.15]
    audio = audio * (LOUDNESS / np.sqrt((speaking ** 2).mean()))
    return np.where(np.abs(audio) > 0.6, np.sign(audio) * (0.6 + 0.35 * np.tanh((np.abs(audio) - 0.6) / 0.35)), audio)


# ---------------------------------------------------------------------------
# Recording
# ---------------------------------------------------------------------------

def speak(text, voice, mood='talk'):
    """One phrase as samples between -1 and 1."""
    recipe = {**CAST[voice], **CAST[voice].get(mood, {})}
    change = MOODS[mood]
    size = recipe['size'] * change['size']

    sounds = phonemes(text)
    wanted = model()._tokenize(sounds)
    is_short = len(sounds) < SHORT
    tokens = wanted + model()._tokenize(AFTER_SHORT) if is_short else wanted
    chosen = np.concatenate([style(recipe['timbre'])[len(tokens), TIMBRE], style(recipe['rhythm'])[len(tokens), RHYTHM]])
    audio, steps = model()._infer(tokens, chosen[None], recipe['pace'] * change['pace'] * size)
    if is_short:
        # The first step is the silence before the first sound.
        audio = audio[:int(steps[:len(wanted) + 1].sum()) * SAMPLES_PER_STEP]
    return levelled(without_silence(with_force(resized(audio, size), change['force'])))


def save(audio, file):
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(KILOBITS)
    encoder.set_in_sample_rate(SAMPLE_RATE)
    encoder.set_channels(1)
    encoder.set_quality(2)
    encoder.silence()
    data = encoder.encode((audio * 32767).astype(np.int16).tobytes()) + encoder.flush()
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description='Records the lines of the game.')
    parser.add_argument('voices', nargs='*', help='only these voices')
    parser.add_argument('--again', action='store_true', help='record existing clips again')
    options = parser.parse_args()

    script = json.loads(subprocess.run(['node', HERE / 'script.js'], capture_output=True, check=True, text=True).stdout)
    index_file = VOICES / 'index.json'
    index = json.loads(index_file.read_text()) if index_file.exists() else {}
    for voice in options.voices or script:
        clips = index.setdefault(voice, {})
        for clip, (text, mood) in script[voice].items():
            file = VOICES / voice / f'{clip}.mp3'
            if clip in clips and file.exists() and not options.again:
                continue
            audio = speak(text, voice, mood)
            save(audio, file)
            clips[clip] = round(len(audio) / SAMPLE_RATE, 2)
            if len(clips) % 20 == 0:
                index_file.write_text(json.dumps(index, indent=0, sort_keys=True))
        for clip in set(clips) - set(script[voice]):
            del clips[clip]
            (VOICES / voice / f'{clip}.mp3').unlink(missing_ok=True)
        index_file.write_text(json.dumps(index, indent=0, sort_keys=True))
        print(f'{voice}: {len(clips)} clips, {sum(clips.values()) / 60:.1f} minutes', flush=True)


if __name__ == '__main__':
    main()
