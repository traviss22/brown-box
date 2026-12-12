#!/usr/bin/env python3
"""
Brown Box keypad driver for Raspberry Pi (Pi 4 / Pi 5, Raspberry Pi OS Bookworm).

The factory membrane keypad is a plain switch matrix: each key joins two
ribbon traces. Wire every ribbon trace to a GPIO pin (any order), then:

  sudo python3 keypad.py learn   # press each key when asked -> writes keymap.json
  sudo python3 keypad.py test    # prints keys as you press them
  sudo python3 keypad.py run     # turns presses into keyboard keys for the Brown Box software

Needs:  sudo apt install python3-lgpio python3-evdev
"""
import json, os, sys, time

# GPIO (BCM) pins wired to the ribbon traces. 13 listed; add 18-21 if your ribbon has more traces.
PINS = [4, 5, 6, 12, 13, 16, 17, 22, 23, 24, 25, 26, 27]
MAP_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "keymap.json")
SCAN_HZ = 200          # full matrix scans per second
DEBOUNCE = 3           # scans a key must be stable before it counts

# Brown Box key -> Linux key name (matches the keyboard map in brownbox.html).
# These are codes an ordinary keyboard never sends (F13-F24 and the number pad), so the software
# can tell the box's own keys from a USB keyboard plugged in for typing a Wi-Fi password.
KEYS = [
    ("BRT", "KEY_F24", "the backlight key (half circle)"),
    ("A", "KEY_F13", "A"), ("B", "KEY_F14", "B"), ("C", "KEY_F15", "C"), ("D", "KEY_F16", "D"),
    ("E", "KEY_F17", "E"), ("F", "KEY_F18", "F"), ("G", "KEY_F19", "G"),
    ("1", "KEY_KP1", "1"), ("2", "KEY_KP2", "2"), ("3", "KEY_KP3", "3"),
    ("4", "KEY_KP4", "4"), ("5", "KEY_KP5", "5"), ("6", "KEY_KP6", "6"),
    ("7", "KEY_KP7", "7"), ("8", "KEY_KP8", "8"), ("9", "KEY_KP9", "9"),
    ("DOT", "KEY_KPDOT", ". (decimal)"), ("0", "KEY_KP0", "0"), ("CLR", "KEY_BACKSPACE", "CLR"),
    ("PAGE", "KEY_F20", "PAGE"), ("SETUP", "KEY_F21", "SETUP"), ("INFO", "KEY_F22", "INFO"), ("RUN", "KEY_F23", "RUN"),
]


class Matrix:
    """Scans every pair of pins: drive one low, read the rest with pull-ups."""

    def __init__(self, pins):
        import lgpio
        self.lg = lgpio
        self.pins = pins
        self.h = None
        for chip in (0, 4):  # Pi 5 on older kernels exposes the header GPIOs on gpiochip4
            try:
                h = lgpio.gpiochip_open(chip)
                lgpio.gpio_claim_input(h, pins[0], lgpio.SET_PULL_UP)
                self.h = h
                break
            except Exception:
                continue
        if self.h is None:
            sys.exit("Could not open the GPIO chip. Run with sudo, and check python3-lgpio is installed.")
        for p in pins:
            self._input(p)

    def _input(self, p):
        try:
            self.lg.gpio_free(self.h, p)
        except Exception:
            pass
        self.lg.gpio_claim_input(self.h, p, self.lg.SET_PULL_UP)

    def scan(self):
        """Return the set of connected pin pairs, each as a sorted tuple."""
        found = set()
        for d in self.pins:
            self.lg.gpio_free(self.h, d)
            self.lg.gpio_claim_output(self.h, d, 0)
            time.sleep(0.00005)  # let the line settle (carbon contacts are a few hundred ohms)
            for r in self.pins:
                if r != d and self.lg.gpio_read(self.h, r) == 0:
                    found.add(tuple(sorted((d, r))))
            self._input(d)
        return found

    def close(self):
        for p in self.pins:
            try:
                self.lg.gpio_free(self.h, p)
            except Exception:
                pass
        self.lg.gpiochip_close(self.h)


def stable_pairs(m, frames=DEBOUNCE):
    """Scan until the same result repeats `frames` times."""
    last, count = None, 0
    while True:
        cur = frozenset(m.scan())
        count = count + 1 if cur == last else 1
        last = cur
        if count >= frames:
            return set(cur)
        time.sleep(1 / SCAN_HZ)


def learn():
    m = Matrix(PINS)
    keymap = {}
    print("Keypad learn mode. Press and release each key when asked (Ctrl+C to stop).\n")
    try:
        idle = stable_pairs(m, 10)
        if idle:
            print("Warning: these pin pairs read as connected with nothing pressed:", sorted(idle))
            print("(a shorted trace or a pin wired to ground). They will be ignored.\n")
        for name, _, label in KEYS:
            print(f"  Press {label} ... ", end="", flush=True)
            while True:
                pairs = stable_pairs(m) - idle
                if len(pairs) == 1:
                    pair = next(iter(pairs))
                    if pair in keymap.values():
                        other = [k for k, v in keymap.items() if v == pair][0]
                        print(f"\n    That pair {pair} is already {other}. Try again: ", end="", flush=True)
                    else:
                        keymap[name] = pair
                        print(f"GPIO {pair[0]} + GPIO {pair[1]}")
                        break
                elif len(pairs) > 1:
                    print(f"\n    Saw several pairs {sorted(pairs)} (two keys down?). Try again: ", end="", flush=True)
                time.sleep(0.01)
            while stable_pairs(m) - idle:  # wait for release
                time.sleep(0.01)
    except KeyboardInterrupt:
        print("\nStopped early.")
    finally:
        m.close()
    with open(MAP_FILE, "w") as f:
        json.dump({"pins": PINS, "keys": {k: list(v) for k, v in keymap.items()}}, f, indent=2)
    print(f"\nSaved {len(keymap)} keys to {MAP_FILE}")


def load_map():
    if not os.path.exists(MAP_FILE):
        sys.exit("No keymap.json yet. Run: sudo python3 keypad.py learn")
    with open(MAP_FILE) as f:
        data = json.load(f)
    return data["pins"], {tuple(sorted(v)): k for k, v in data["keys"].items()}


def run(test=False):
    pins, by_pair = load_map()
    linux = {name: code for name, code, _ in KEYS}
    ui = None
    if not test:
        from evdev import UInput, ecodes
        ui = UInput({ecodes.EV_KEY: [getattr(ecodes, c) for c in linux.values()]}, name="brownbox-keypad")
        time.sleep(0.5)  # give the desktop a moment to pick up the new keyboard
    m = Matrix(pins)
    held, seen = set(), {}
    print("Keypad running. Ctrl+C to stop." if not test else "Test mode: press keys (Ctrl+C to stop).")
    try:
        while True:
            now = {by_pair[p] for p in m.scan() if p in by_pair}
            for k in set(seen) | now:  # debounce each key on its own
                seen[k] = seen.get(k, 0) + (1 if k in now else -1)
                seen[k] = max(-DEBOUNCE, min(DEBOUNCE, seen[k]))
                if seen[k] >= DEBOUNCE and k not in held:
                    held.add(k)
                    if test:
                        print("down", k)
                    else:
                        ui.write(ecodes.EV_KEY, getattr(ecodes, linux[k]), 1); ui.syn()
                elif seen[k] <= -DEBOUNCE and k in held:
                    held.discard(k)
                    if test:
                        print("  up", k)
                    else:
                        ui.write(ecodes.EV_KEY, getattr(ecodes, linux[k]), 0); ui.syn()
            time.sleep(1 / SCAN_HZ)
    except KeyboardInterrupt:
        pass
    finally:
        m.close()
        if ui:
            ui.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "run"
    if mode == "learn":
        learn()
    elif mode == "test":
        run(test=True)
    elif mode == "run":
        from evdev import ecodes  # noqa: F401  (fail early if python3-evdev is missing)
        run()
    else:
        sys.exit(__doc__)
