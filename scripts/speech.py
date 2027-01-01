"""One offline, single-utterance Whisper job. No audio or transcript files."""
from pathlib import Path
import json
import os
import sys

os.environ.update(HF_HUB_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1', TRANSFORMERS_OFFLINE='1',
                  TOKENIZERS_PARALLELISM='false', OMP_NUM_THREADS='4', OPENBLAS_NUM_THREADS='1')

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.vad import VadOptions, get_speech_timestamps
from opencc import OpenCC

RATE = 16000
LIMIT = 20 * RATE * 2


def load_model(directory):
    # Missing tokenizers can otherwise trigger the library's online fallback.
    folder = Path(directory).resolve(strict=True)
    for filename in ('model.bin', 'config.json', 'tokenizer.json', 'vocabulary.txt'):
        if not (folder / filename).is_file():
            raise FileNotFoundError(filename)
    return WhisperModel(str(folder), device='cpu', compute_type='int8', cpu_threads=4,
                        num_workers=1, local_files_only=True)


def transcribe(directory, language):
    if language not in ('en', 'zh'):
        raise ValueError('Unsupported language')
    pcm = sys.stdin.buffer.read(LIMIT + 1)
    if len(pcm) > LIMIT or len(pcm) % 2:
        raise ValueError('Invalid PCM16 input')
    if len(pcm) < 3840:
        return ''
    samples = np.frombuffer(pcm, dtype='<i2').astype(np.float32) / 32768.
    samples -= samples.mean()
    peak = float(np.abs(samples).max())
    if peak < .001 or float(samples.std()) < .0004:
        return ''
    if peak < .18:
        samples *= min(8., .25 / peak)
    chunks = get_speech_timestamps(samples, VadOptions(
        threshold=.48, min_speech_duration_ms=160, min_silence_duration_ms=480, speech_pad_ms=240))
    if not chunks:
        return ''
    speech = np.concatenate([samples[c['start']:c['end']] for c in chunks])
    model = load_model(directory)
    segments, _ = model.transcribe(
        speech, language=language, task='transcribe', beam_size=3, best_of=1, temperature=0.,
        condition_on_previous_text=False, max_new_tokens=192, without_timestamps=True,
        no_speech_threshold=.55, log_prob_threshold=-1., compression_ratio_threshold=2.3)
    lines = [s.text for s in segments if s.avg_logprob >= -1.2 and s.no_speech_prob < .75]
    text = ''.join(lines).strip()
    return OpenCC('t2s').convert(text) if language == 'zh' and text else text


if __name__ == '__main__':
    path, option = sys.argv[1:]
    if option == '--verify':
        model = load_model(path)
        assert {'zh', 'en'}.issubset(model.supported_languages)
        assert OpenCC('t2s').convert('線索') == '线索'
        get_speech_timestamps(np.zeros(RATE, dtype=np.float32))
    else:
        print(json.dumps(transcribe(path, option)))
