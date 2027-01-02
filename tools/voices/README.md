# The recording studio

Every line of the game is recorded here. The result is in `client/voices/`: one folder for each voice, one MP3 file for each phrase, and `index.json` with the length of every clip in seconds.

The voices do not belong to real people. They come from [Kokoro](https://github.com/hexgrad/kokoro), an open speech model (Apache 2.0) that runs on an ordinary computer.

| File | What it does |
| --- | --- |
| `script.js` | Works out who says what, from the lines in `shared/dialogue.js` and `shared/effects.js` |
| `cast.json` | Describes each voice |
| `pronunciation.py` | How words are pronounced: shouting, sounds like "Hmm", Indian names, and the accent |
| `names.json` | Names the characters can say, with their Hindi spelling |
| `record.py` | Records what is missing |

## Use your own voice

1. Find the clip, for example `client/voices/boss/is-the-report-done.mp3`.
2. Record the same words, and save them as MP3 under the same name.
3. Done. `record.py` never touches a clip that is already there.

## Change or add lines

Edit `shared/dialogue.js`, then run the recorder. It records new phrases and removes those nobody says any more. `npm test` tells you when something is missing.

```bash
pip install kokoro-onnx misaki num2words spacy regex lameenc
python -m spacy download en_core_web_sm
mkdir -p tools/voices/models
cd tools/voices/models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
cd ../../..

python tools/voices/record.py             # what is missing
python tools/voices/record.py boss hr     # only these two
python tools/voices/record.py boss --again   # all of his lines once more, after changing cast.json
```

## Describe a voice

```json
"rosy": { "timbre": { "af_bella": 6, "hf_alpha": 4 }, "rhythm": { "af_bella": 5, "hf_alpha": 5 }, "pace": 1.08, "size": 0.95 }
```

- `timbre` mixes voices of the model into a new one. The names are in the [list of Kokoro's voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md); `h…` are the Indian ones.
- `rhythm` does the same for melody and pauses.
- `pace` is how fast somebody speaks.
- `size` is the size of the body: more than 1 sounds deeper, less than 1 higher.

A mood such as `angry` can have settings of its own, see `boss`.

## Add a name

Write it into `names.json` with its Hindi spelling. `familiar` names are known by everybody, `staffList` only by the boss. Then run the recorder.
