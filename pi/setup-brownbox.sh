#!/bin/bash
# Brown Box one-shot setup for a Raspberry Pi 4 or 5 (Raspberry Pi OS with desktop, Bookworm or newer).
#
#   1. Copy the whole brown-box folder onto the Pi (USB stick, network, or git clone).
#   2. Run:   sudo bash brown-box/pi/setup-brownbox.sh
#   3. Reboot. The Pi starts straight into the Brown Box screen.
#
# Safe to run again any time (after copying new files over, for example).
# Settings you might change are right below.

ROTATE=90          # turn the 640x480 panel to portrait: 90 or 270 (try the other if it's upside down), 0 = no turn
RESOLUTION="640x480@60"
HDMI_PORT=0        # which micro-HDMI the screen is on: 2 = the one farther from USB-C (HDMI1), 1 = next to USB-C (HDMI0), 0 = either; the other port is switched off
SPLASH_TURN=0      # set to 180 if the boot screen comes out upside down
SPEAKER=jack       # jack (Pi 4 headphone jack), usb (USB sound adapter; use this on a Pi 5), gpio (amp on GPIO 18, Pi 4), or hdmi
HIDE_CURSOR=1      # 1 = no mouse pointer on the screen (sudo brownbox-cursor show brings it back)

set -e
export DEBIAN_FRONTEND=noninteractive
APT_OPTS='-o Dpkg::Options::=--force-confold -o Dpkg::Options::=--force-confdef'
say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m    %s\033[0m\n' "$*"; }
# one raspi-config setting, with a time limit so it can never hang the setup
rc() { local what="$1"; shift; echo "    $what"; timeout 120 raspi-config nonint "$@" </dev/null >/dev/null 2>&1 || warn "($what: skipped)"; }

if [ "$(id -u)" -ne 0 ]; then echo "Run it with sudo:  sudo bash $0"; exit 1; fi
U="${SUDO_USER:-pi}"
if [ "$U" = "root" ]; then echo "Run it as your normal user with sudo, not as root."; exit 1; fi
H="$(getent passwd "$U" | cut -d: -f6)"
DEST="$H/brownbox"
SRC="$(cd "$(dirname "$0")/.." && pwd)"     # the folder holding brownbox.html and pi/

[ -f "$SRC/brownbox.html" ] || { echo "Can't find brownbox.html next to the pi folder ($SRC)."; exit 1; }

# ---------------------------------------------------------------- packages
say "Installing packages (needs internet the first time)"
apt-get update -q || warn "Couldn't update the package list. Carrying on with what's installed."
PKGS="python3-lgpio python3-evdev python3-smbus python3-pil overlayroot wlr-randr curl plymouth"
if ! command -v chromium >/dev/null && ! command -v chromium-browser >/dev/null; then
  if apt-cache show chromium >/dev/null 2>&1; then PKGS="$PKGS chromium"; else PKGS="$PKGS chromium-browser"; fi
fi
apt-get install -y -q $APT_OPTS $PKGS || warn "Some packages didn't install. Check the messages above."
BROWSER="$(command -v chromium || command -v chromium-browser || true)"
[ -n "$BROWSER" ] || { echo "Chromium isn't installed, so the screen can't start. Connect to the internet and run this again."; exit 1; }

# ---------------------------------------------------------------- files
say "Copying the Brown Box software to $DEST"
if [ "$SRC" != "$DEST" ]; then
  mkdir -p "$DEST/pi"
  cp -f "$SRC/brownbox.html" "$DEST/"
  [ -f "$SRC/README-Pi.md" ] && cp -f "$SRC/README-Pi.md" "$DEST/"
  # keep a keymap.json already learned on this Pi
  for f in "$SRC"/pi/*; do
    [ -f "$f" ] || continue
    [ "$(basename "$f")" = "keymap.json" ] && [ -f "$DEST/pi/keymap.json" ] && continue
    cp -f "$f" "$DEST/pi/"
  done
fi
chown -R "$U:$U" "$DEST"

# ---------------------------------------------------------------- services
say "Setting up the helper (serves the screen, runs Wi-Fi and Bluetooth)"
sed "s#/home/pi/brownbox#$DEST#g" "$DEST/pi/brownbox-net.service" > /etc/systemd/system/brownbox-net.service
sed "s#/home/pi/brownbox#$DEST#g" "$DEST/pi/brownbox-keypad.service" > /etc/systemd/system/brownbox-keypad.service
systemctl daemon-reload
systemctl enable --now brownbox-net
if [ -f "$DEST/pi/keymap.json" ]; then
  systemctl enable --now brownbox-keypad
  echo "    Keypad: on"
else
  systemctl disable brownbox-keypad >/dev/null 2>&1 || true
  warn "Keypad: not set up yet. Once it's wired, run:  sudo python3 $DEST/pi/keypad.py learn"
  warn "then run this setup again and it switches the keypad on."
fi

# ---------------------------------------------------------------- boot settings
say "Boot settings: desktop auto-login, no screen blanking, SSH and I2C on"
if command -v raspi-config >/dev/null; then
  rc "Auto-login to the desktop" do_boot_behaviour B4
  rc "Desktop type" do_wayland W3
  rc "Screen blanking off" do_blanking 1
  rc "SSH on" do_ssh 0
  rc "I2C on (battery gauge)" do_i2c 0
fi

CMDLINE=/boot/firmware/cmdline.txt; [ -f "$CMDLINE" ] || CMDLINE=/boot/cmdline.txt
if [ -f "$CMDLINE" ]; then
  sed -i -E 's# ?video=HDMI-A-[12]:[^ ]*##g' "$CMDLINE"                 # drop old settings
  # 640x480 on the screen's micro-HDMI port; the other port is switched off ("d") so nothing ever opens there
  case "$HDMI_PORT" in
    1) V="video=HDMI-A-1:${RESOLUTION} video=HDMI-A-2:d" ;;
    2) V="video=HDMI-A-1:d video=HDMI-A-2:${RESOLUTION}" ;;
    *) V="video=HDMI-A-1:${RESOLUTION} video=HDMI-A-2:${RESOLUTION}" ;;
  esac
  sed -i -E "1 s#\$# $V#" "$CMDLINE"
  echo "    Screen: $RESOLUTION on $([ "$HDMI_PORT" = 0 ] && echo 'either HDMI port' || echo "HDMI port $HDMI_PORT (the other port off)")"
fi

SPLASH="$DEST/pi/splash.png"
# ---------------------------------------------------------------- battery gauge + USB GPS
say "Battery gauge and GPS"
# u-blox (UBX-7020 / BU-353S4 style) and Prolific GPS sticks: give them a fixed name, and keep
# ModemManager from poking at them (it can grab a new serial device for a few seconds).
cat > /etc/udev/rules.d/99-brownbox-gps.rules <<'RULES'
SUBSYSTEM=="tty", ATTRS{idVendor}=="1546", ENV{ID_MM_DEVICE_IGNORE}="1", SYMLINK+="gps0"
SUBSYSTEM=="tty", ATTRS{idVendor}=="067b", ATTRS{idProduct}=="2303", ENV{ID_MM_DEVICE_IGNORE}="1", SYMLINK+="gps0"
RULES
udevadm control --reload-rules 2>/dev/null || true
udevadm trigger --subsystem-match=tty 2>/dev/null || true
# gpsd would hold the receiver open; the helper reads it directly
for s in gpsd.socket gpsd; do systemctl disable --now "$s" >/dev/null 2>&1 || true; done
echo "    GPS: plug in any USB NMEA receiver; no driver needed. Battery: read from the UPS board over I2C."

# ---------------------------------------------------------------- hide the mouse pointer
# With no mouse plugged in, the desktop still draws its arrow in the middle of the screen and the
# page can't hide it. A see-through pointer theme fixes that. Turn it back on: sudo brownbox-cursor show
say "Mouse pointer: $([ "$HIDE_CURSOR" = 1 ] && echo hidden || echo shown)"
python3 - "$H/.local/share/icons/brownbox-blank" <<'PY'
import os, struct, sys
d = sys.argv[1]; os.makedirs(d + "/cursors", exist_ok=True)
open(d + "/index.theme", "w").write("[Icon Theme]\nName=brownbox-blank\nComment=No mouse pointer (Brown Box)\n")
img = struct.pack("<9I", 36, 0xFFFD0002, 24, 1, 1, 1, 0, 0, 0) + struct.pack("<I", 0)   # one clear pixel
cur = struct.pack("<4s3I", b"Xcur", 16, 0x10000, 1) + struct.pack("<3I", 0xFFFD0002, 24, 28) + img
names = ("default left_ptr arrow top_left_arrow pointer hand1 hand2 text xterm wait watch progress left_ptr_watch crosshair "
         "grab grabbing move fleur not-allowed no-drop col-resize row-resize n-resize s-resize e-resize w-resize ne-resize "
         "nw-resize se-resize sw-resize ew-resize ns-resize nesw-resize nwse-resize sb_h_double_arrow sb_v_double_arrow help "
         "question_arrow context-menu cell vertical-text alias copy all-scroll zoom-in zoom-out size_all size_hor size_ver "
         "size_bdiag size_fdiag openhand closedhand pirate X_cursor").split()
for n in names:
    open(d + "/cursors/" + n, "wb").write(cur)
PY
chown -R "$U:$U" "$H/.local"
cat > /usr/local/bin/brownbox-cursor <<CUR
#!/bin/bash
# brownbox-cursor hide | show   (takes effect after a reboot)
ENVF="$H/.config/labwc/environment"
mkdir -p "\$(dirname "\$ENVF")"; touch "\$ENVF"
sed -i '/^XCURSOR_THEME=/d; /^XCURSOR_SIZE=/d' "\$ENVF"
case "\$1" in
  hide) printf 'XCURSOR_THEME=brownbox-blank\nXCURSOR_SIZE=24\n' >> "\$ENVF"; echo "Mouse pointer hidden. Reboot to see it." ;;
  show) echo "Mouse pointer back. Reboot to see it." ;;
  *) echo "Use: sudo brownbox-cursor hide   or   sudo brownbox-cursor show"; exit 1 ;;
esac
chown "$U:$U" "\$ENVF"
CUR
chmod +x /usr/local/bin/brownbox-cursor
if [ "$HIDE_CURSOR" = 1 ]; then brownbox-cursor hide >/dev/null; else brownbox-cursor show >/dev/null; fi

# ---------------------------------------------------------------- speaker
if grep -qa "Raspberry Pi 5" /proc/device-tree/model 2>/dev/null && [ "$SPEAKER" = "jack" -o "$SPEAKER" = "gpio" ]; then
  warn "A Pi 5 has no headphone jack or GPIO sound: using a USB sound adapter instead (SPEAKER=usb)."
  SPEAKER=usb
fi
say "Sound: $SPEAKER"
CONFIG=/boot/firmware/config.txt; [ -f "$CONFIG" ] || CONFIG=/boot/config.txt
# gpio = the Brown Box speaker through a small amp on GPIO 18 (pin 12); jack = the Pi's headphone jack; usb = a USB sound adapter; hdmi = through the screen
sed -i '/^# brownbox-audio start$/,/^# brownbox-audio end$/d' "$CONFIG"
if [ "$SPEAKER" = "hdmi" ]; then
  sed -i -E 's/^(dtoverlay=vc4-kms-v3d.*),noaudio/\1/' "$CONFIG"
else
  # no HDMI sound device, so the analog output is the only one and every beep goes there
  sed -i -E '/^dtoverlay=vc4-kms-v3d/{/noaudio/!s/^(dtoverlay=vc4-kms-v3d[^[:space:]]*)/\1,noaudio/}' "$CONFIG"
  {
    # usb: the Pi's own analog output is switched off too, so the USB sound adapter is the only speaker
    echo '# brownbox-audio start'; echo '[all]'; [ "$SPEAKER" = "usb" ] && echo 'dtparam=audio=off' || echo 'dtparam=audio=on'
    [ "$SPEAKER" = "gpio" ] && echo 'dtoverlay=audremap,pins_18_19'
    echo '# brownbox-audio end'
  } >> "$CONFIG"
fi

# ---------------------------------------------------------------- boot screen
say "Boot screen: Brown Box splash, no rainbow, no scrolling text"
CONFIG=/boot/firmware/config.txt; [ -f "$CONFIG" ] || CONFIG=/boot/config.txt
if [ -f "$CONFIG" ] && ! grep -q '^disable_splash=1' "$CONFIG"; then printf '\n[all]\ndisable_splash=1\n' >> "$CONFIG"; fi
if [ -f "$CMDLINE" ]; then
  sed -i -E 's#console=tty1#console=tty3#' "$CMDLINE"
  for w in quiet splash plymouth.ignore-serial-consoles logo.nologo vt.global_cursor_default=0 loglevel=3; do
    grep -qw -- "$w" "$CMDLINE" || sed -i -E "1 s#\$# $w#" "$CMDLINE"
  done
fi
THEME=/usr/share/plymouth/themes/brownbox
if command -v plymouth-set-default-theme >/dev/null && [ -f "$SPLASH" ]; then
  mkdir -p "$THEME"
  # the panel sits turned on its side, so the picture is turned to match (SPLASH_TURN adds a half turn if it comes out upside down)
  python3 - "$SPLASH" "$THEME/splash.png" "$ROTATE" "$SPLASH_TURN" <<'PY' || cp "$SPLASH" "$THEME/splash.png"
import sys
from PIL import Image
src, dst, rot, extra = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4] or 0)
im = Image.open(src)
turn = {90: 90, 270: -90}.get(rot, 0) + extra
im.rotate(turn, expand=True).save(dst)
PY
  cat > "$THEME/brownbox.plymouth" <<PLY
[Plymouth Theme]
Name=Brown Box
Description=Brown Box boot screen
ModuleName=script

[script]
ImageDir=$THEME
ScriptFile=$THEME/brownbox.script
PLY
  cat > "$THEME/brownbox.script" <<'SCR'
Window.SetBackgroundTopColor(0.80, 0.85, 0.74);
Window.SetBackgroundBottomColor(0.80, 0.85, 0.74);
img = Image("splash.png");
sw = Window.GetWidth(); sh = Window.GetHeight();
s = Math.Min(sw / img.GetWidth(), sh / img.GetHeight());
pic = img.Scale(img.GetWidth() * s, img.GetHeight() * s);
spr = Sprite(pic);
spr.SetX(Window.GetX() + (sw - pic.GetWidth()) / 2);
spr.SetY(Window.GetY() + (sh - pic.GetHeight()) / 2);
SCR
  rc "Boot splash on" do_boot_splash 0
  echo "    Building the boot screen in (takes a minute)..."
  plymouth-set-default-theme brownbox || warn "Couldn't switch the boot screen."
  if command -v update-initramfs >/dev/null; then
    timeout 900 update-initramfs -u >/dev/null 2>&1 || warn "Couldn't rebuild the boot files, so the old boot screen may still show."
  fi
else
  warn "Plymouth isn't installed, so the boot screen stays plain."
fi

# ---------------------------------------------------------------- power-cut protection switch
cat > /usr/local/bin/brownbox-protect <<'PROT'
#!/bin/sh
# brownbox-protect on   -> the SD card goes read-only: pulling the plug can't damage it.
#                          Anything changed while it's on (settings, high scores, Wi-Fi joined) is
#                          forgotten at the next boot.
# brownbox-protect off  -> back to normal, so changes stick. Turn it off before updating or setting up Wi-Fi.
[ "$(id -u)" -eq 0 ] || exec sudo "$0" "$@"
case "$1" in
  on)  raspi-config nonint do_overlayfs 0 && echo "Protection on after a reboot:  sudo reboot" ;;
  off) raspi-config nonint do_overlayfs 1 && echo "Protection off after a reboot:  sudo reboot" ;;
  *)   if grep -q 'overlayroot' /proc/cmdline 2>/dev/null || mount | grep -q ' / type overlay'; then echo "Protection is ON."; else echo "Protection is off."; fi
       echo "Use: brownbox-protect on | off" ;;
esac
PROT
chmod +x /usr/local/bin/brownbox-protect

# ---------------------------------------------------------------- the kiosk screen
say "Making the Brown Box start full screen at login"
CFG="$H/.config/brownbox"; mkdir -p "$CFG"
cat > "$CFG/start.sh" <<EOF
#!/bin/sh
# Starts the Brown Box screen. Called from the desktop's autostart.
# every screen that's plugged in: the panel's own 640x480 (no rescaling ripples) and turned to portrait
PORT=$HDMI_PORT
for OUT in \$(wlr-randr 2>/dev/null | awk '/^[A-Z]/{print \$1}'); do
  # only the screen's own port (HDMI_PORT in the setup script); anything else is switched off
  if [ "\$PORT" != 0 ] && [ "\$OUT" != "HDMI-A-\$PORT" ]; then wlr-randr --output "\$OUT" --off 2>/dev/null; continue; fi
  wlr-randr --output "\$OUT" --mode 640x480 2>/dev/null || wlr-randr --output "\$OUT" --custom-mode 640x480@60Hz 2>/dev/null
  [ "$ROTATE" != "0" ] && wlr-randr --output "\$OUT" --transform $ROTATE
done
# wait for the helper to be up (it serves the page)
i=0; until curl -s -o /dev/null http://127.0.0.1:8765/ || [ \$i -ge 60 ]; do sleep 1; i=\$((i+1)); done
# speaker all the way up and unmuted; SETUP > System > Speaker Volume sets the level
command -v wpctl >/dev/null && { wpctl set-mute @DEFAULT_AUDIO_SINK@ 0; wpctl set-volume @DEFAULT_AUDIO_SINK@ 1.0; } 2>/dev/null
# no "Chromium didn't shut down correctly" bar after a power cut
P="\$HOME/.config/chromium/Default/Preferences"
[ -f "\$P" ] && sed -i 's/"exited_cleanly":false/"exited_cleanly":true/; s/"exit_type":"[^"]*"/"exit_type":"Normal"/' "\$P"
exec $BROWSER --kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble \\
  --no-first-run --password-store=basic --check-for-update-interval=31536000 --disable-component-update \\
  --autoplay-policy=no-user-gesture-required "http://127.0.0.1:8765/?kiosk"
EOF
chmod +x "$CFG/start.sh"

# labwc (current Raspberry Pi OS)
mkdir -p "$H/.config/labwc"
AUTO="$H/.config/labwc/autostart"
[ -f "$AUTO" ] && sed -i '/brownbox\/start.sh/d' "$AUTO"
echo "$CFG/start.sh &" >> "$AUTO"
# older Wayfire images
WF="$H/.config/wayfire.ini"
if [ -f "$WF" ] && ! grep -q 'brownbox/start.sh' "$WF"; then
  grep -q '^\[autostart\]' "$WF" || printf '\n[autostart]\n' >> "$WF"
  sed -i "/^\[autostart\]/a brownbox = $CFG/start.sh" "$WF"
fi
chown -R "$U:$U" "$H/.config"

# ---------------------------------------------------------------- desktop wallpaper
say "Desktop background: the Brown Box screen instead of the mountains"
# The desktop turns with the screen, so the upright (portrait) picture is used as-is.
# Written for every desktop profile and screen name Raspberry Pi OS uses, so whichever one is live picks it up.
for prof in LXDE-pi default; do
  d="$H/.config/pcmanfm/$prof"; mkdir -p "$d"
  for n in 0 HDMI-A-1 HDMI-A-2; do
    cat > "$d/desktop-items-$n.conf" <<WP
[*]
wallpaper_mode=fit
wallpaper_common=1
wallpaper=$DEST/pi/splash.png
desktop_bg=#ccd8bc
desktop_fg=#102218
desktop_shadow=#ccd8bc
show_wm_menu=0
show_documents=0
show_trash=0
show_mounts=0
WP
  done
done
chown -R "$U:$U" "$H/.config/pcmanfm"

# ---------------------------------------------------------------- on/off switch
cat > /usr/local/bin/brownbox-kiosk <<EOF
#!/bin/sh
# brownbox-kiosk off  -> next boot goes to the normal Pi desktop
# brownbox-kiosk on   -> next boot goes straight to the Brown Box screen
A="$AUTO"
case "\$1" in
  off) [ -f "\$A" ] && mv "\$A" "\$A.off"; echo "Kiosk off. Reboot for the normal desktop." ;;
  on)  [ -f "\$A.off" ] && mv "\$A.off" "\$A"; echo "Kiosk on. Reboot for the Brown Box screen." ;;
  *)   [ -f "\$A" ] && echo "Kiosk is on." || echo "Kiosk is off."; echo "Use: brownbox-kiosk on | off" ;;
esac
EOF
chmod +x /usr/local/bin/brownbox-kiosk

say "Done"
echo "    Reboot now:  sudo reboot"
echo "    It starts straight into the Brown Box. If the picture is sideways the wrong way,"
echo "    change ROTATE at the top of this script to 270 and run it again."
echo "    Back to the normal desktop:  brownbox-kiosk off  (then reboot). Over SSH it's the same."
