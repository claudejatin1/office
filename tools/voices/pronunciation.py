"""
How a line of the script is pronounced.

misaki, the tool the speech model was trained with, turns English text into phonemes. Around it:
  - words in CAPITALS are spoken like normal words, with more stress
  - sounds such as "Hmm" or "Brrr" have phonemes of their own
  - Indian names and words are pronounced the Indian way, from their Hindi spelling
  - the accent moves from London to Delhi
"""
import functools
import json
import re
from pathlib import Path

import espeakng_loader
from misaki import en, espeak
from phonemizer.backend.espeak.wrapper import EspeakWrapper

EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())

ABBREVIATIONS = {'HR', 'AC', 'PDF', 'ID', 'TV', 'DJ', 'PC'}

# Written one way, spoken another.
SPOKEN_AS = [
    (r'\bCtrl\b', 'Control'),
    (r'\+', ' '),
    (r'\b324\b', 'three twenty four'),
    (r'\bfinal_final_7\b', 'final, final, seven'),
    (r'\b2\.0\b', 'two point oh'),
    (r'\bWi-Fi\b', 'why fie'),
    (r'\bHUH\b', 'Huh'),
]

# Sounds that are not words, and letters that are spelled.
SOUNDS = [
    (r'\b[Zz]z+\b\.*', ''),
    (r'\bH[Mm]+\b', 'hˈəmːː'),
    (r'\bMmm+\b', 'ˈəmːː'),
    (r'\bP[Ff]{2,}T?t?\b', 'pˈəfːː'),
    (r'\bPsst\b', 'pˈɪsːːt'),
    (r'\bShh+\b', 'ʃˈəːʃːː'),
    (r'\bE{2,}K\b', 'ˈiːːk'),
    (r'\bA{2,}H\b', 'ˈɑːːːː'),
    (r'\bAa+h\b', 'ˈɑːː'),
    (r'\bHA(HA)+\b', 'hˈa hˈa hˈa hˈa'),
    (r'\bOuch\b', 'ˈWʧʃ'), (r'\bouch\b', 'ˈWʧʃ'),      # a short "ch" at the end gets lost
    (r'\bhaircut\b', 'hˈɛːɹkˌʌt'),                     # without its r it sounds like "heck it"
    (r'\bWoohoo\b', 'wˌuːhˈuːː'),
    (r'\bCEOs\b', 'sˌiːˌiːˈoːz'),
    (r'(?<=Control )S\b', 'ˈɛs'),
    (r'\bMY E\b', 'mˈI ˈiː'),
    (r'\bletter E\b', 'lˈɛʈə ˈiː'),
]

# Indian words with their Hindi spelling. Names come from names.py.
HINDI_WORDS = {
    'Shankar': 'शंकर', 'bhai': 'भाई', 'Khurana': 'खुराना', 'samosa': 'समोसा', 'chutney': 'चटनी', 'chai': 'चाय',
    'tandoor': 'तंदूर', 'mummy': 'मम्मी', 'Pakoda': 'पकोड़ा', 'Tiffin': 'टिफ़िन', 'yoga': 'योगा', 'pyjama': 'पजामा',
}

HINDI_NAMES = {name: spelling for names in json.loads(Path(__file__).with_name('names.json').read_text('utf-8')).values() for name, spelling in names.items()}

# British phonemes → how they are said in most Indian cities.
INDIAN_ACCENT = [
    ('t', 'ʈ'), ('d', 'ɖ'),                     # t and d further back
    ('θ', 'tʰ'),                                # "think" with the tongue on the teeth
    ('w', 'ʋ'), ('v', 'ʋ'), ('ɹ', 'ɾ'),
    ('Q', 'oː'), ('A', 'eː'),                   # "no" and "day" without a glide
    ('ɒ', 'ɔ'), ('ʌ', 'ə'), ('ɜː', 'əɾ'), ('ᵊ', 'ə'), ('ᵻ', 'ɪ'),
]


@functools.cache
def _english():
    return en.G2P(trf=False, british=True, fallback=espeak.EspeakFallback(british=True))


@functools.cache
def _hindi():
    return espeak.EspeakG2P(language='hi')


@functools.cache
def _hindi_phonemes(spelling):
    result = _hindi()(spelling)
    sounds = result if isinstance(result, str) else result[0]
    return sounds.strip().replace('ɟ', 'ʤ').replace('c', 'ʧ')


def _calm_down(text):
    """Shouted words are written in capitals, but the model would spell those."""
    def calm(word, stress):
        return word if word in ABBREVIATIONS else f'[{word.lower()}](+2)' if stress else word.lower()
    # In a sentence that is shouted from start to end, no single word needs more stress.
    is_all_shouted = not re.search(r'[a-z]{2}', text)
    return re.sub(r"\b[A-Z][A-Z']+\b", lambda match: calm(match.group(0), not is_all_shouted), text)


def _accent(phonemes):
    for british, local in INDIAN_ACCENT:
        phonemes = phonemes.replace(british, local)
    return phonemes


def phonemes(text, indian=True):
    """The phonemes of a line, ready for the speech model."""
    ready = []

    def keep(sounds):
        ready.append(sounds)
        return f'\x00{len(ready) - 1}\x00'

    for pattern, spoken in SPOKEN_AS:
        text = re.sub(pattern, spoken, text)
    text = text.replace('"', '').replace('_', ' ')
    for pattern, sounds in SOUNDS:
        text = re.sub(pattern, lambda _: keep(sounds), text)
    for word, spelling in {**HINDI_WORDS, **HINDI_NAMES}.items():
        # The s of a plural stays English.
        text = re.sub(rf'\b{re.escape(word)}(s?)\b', lambda match: keep(_hindi_phonemes(spelling) + ('z' if match.group(1) else '')), text, flags=re.IGNORECASE)

    spoken = []
    for index, part in enumerate(re.split('\x00(\\d+)\x00', _calm_down(text))):
        if index % 2:
            spoken.append(ready[int(part)])
        elif re.search(r'\w', part):
            english = _english()(part)[0]
            space = (' ' if part[0].isspace() else '', ' ' if part[-1].isspace() else '')
            spoken.append(space[0] + (_accent(english) if indian else english).strip() + space[1])
        else:
            spoken.append(part)
    return re.sub(r'\s+', ' ', ''.join(spoken)).strip()
