"""기도 알림 종소리(assets/prayer_chime.ogg)를 합성한다.  사용: python3 tools/build_chime.py
녹음이나 외부 음원을 쓰지 않고 사인파로 만든다: 오르간 화음(F add9) 위에 종 두 번. 필요: numpy, scipy, ffmpeg(libvorbis)"""
import subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfiltfilt
OUT = Path(__file__).resolve().parent.parent / "assets/prayer_chime.ogg"
SR, DUR = 44100, 2.9
t, rng = np.arange(int(SR * DUR)) / SR, np.random.default_rng(20270102)


def tone(f, mults, amps, at=0.0):
    return sum(a * np.sin(2 * np.pi * f * m * (t - at)) for m, a in zip(mults, amps))


def pad():
    env = np.minimum(t / .35, 1) * np.where(t < 1.4, 1, .5 + .5 * np.cos(np.pi * np.clip((t - 1.4) / (DUR - 1.4), 0, 1)))
    return env * sum(tone(f * d, (1, 2, 3, 4, 6), (1, .42, .16, .08, .03)) for f in (174.61, 261.63, 349.23, 440, 523.25, 783.99) for d in (.9988, 1.0012))


def chime(notes, at, decays, gain):
    on = np.clip((t - at) / .006, 0, 1)  # 6ms에 걸쳐 울리기 시작한다
    return gain * sum(on * np.exp(-d * np.clip(t - at, 0, None)) * tone(f, (1, 2, 3, 4.2, 5.6), (1, .38, .18, .08, .04), at) for f, d in zip(notes, decays))


def main():
    dry = .055 * pad() + chime((698.46, 880, 1046.5), .04, (1.9, 2.3, 2.7), .3) + chime((523.25, 698.46, 880), .56, (1.5, 1.7, 1.9), .15)
    n = np.arange(int(SR * 1.3)) / SR
    ir = sosfiltfilt(butter(2, 3200, "low", fs=SR, output="sos"), rng.standard_normal(n.size)) * np.exp(-4.2 * n)
    wet = fftconvolve(dry, ir)[:t.size]
    x = .84 * dry / np.abs(dry).max() + .16 * wet / np.abs(wet).max()
    x = sosfiltfilt(butter(2, (70, 9000), "band", fs=SR, output="sos"), x)
    x *= np.minimum(t / .02, 1) * np.minimum((DUR - t) / .7, 1)
    x *= .89 / np.abs(x).max()
    OUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wavfile.write(f"{d}/c.wav", SR, (x * 32767).astype(np.int16))
        # bitexact: 다시 만들어도 같은 파일이 나오게
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/c.wav", "-ac", "1", "-c:a", "libvorbis", "-q:a", "4", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(OUT)], check=True)
    print(OUT.name, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
