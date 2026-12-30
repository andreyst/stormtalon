# Prints the loudness of a WAV in 50 ms steps (one character each), to see where its events are.
#   python3 wav-env.py file.wav [...]
import sys, wave, struct, math
for f in sys.argv[1:]:
    w = wave.open(f); n, ch, sr = w.getnframes(), w.getnchannels(), w.getframerate()
    s = struct.unpack('<%dh' % (n * ch), w.readframes(n)); step = sr // 20 * ch
    r = [math.sqrt(sum(x * x for x in s[i:i + step]) / step) / 32768 for i in range(0, len(s), step)]
    bar = ''.join(' .:-=+*#%@'[min(9, int(max(0, 20 * math.log10(v + 1e-6) + 54) / 6))] for v in r)
    print('%-12s %.1f s peak %.2f' % (f.split('/')[-1], n / sr, max(abs(x) for x in s) / 32768))
    for i in range(0, len(bar), 20): print('  %4.1f |%s|' % (i / 20, bar[i:i + 20]))
