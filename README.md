# Brown Box

**A late-90s farm guidance display, brought back to life with a Raspberry Pi.**

The Brown Box software turns an old in-cab guidance display into a handheld: a 1-bit LCD look, the original keypad, twenty-eight farm-themed arcade games, a set of farm tools, a live market and weather dashboard, a 1996-style web browser, Wi-Fi, Bluetooth and USB GPS. It runs on a Raspberry Pi 4 or 5 behind a small HDMI screen, and the whole thing is one HTML file you can also double-click on any PC to try.

<p align="center"><img src="docs/brownbox.png" width="300" alt="The Brown Box on its RUN page 3 lightbar screen"> <img src="docs/demo.gif" width="300" alt="Gameplay: Pivot Pinball, Snow Day, Fence Line, Bin Crawler and the Campfire toy"></p>



https://github.com/user-attachments/assets/dc698e20-12d1-448c-8775-848f43c65e8e



![Weevil Wars, FarmDash, the weather radar, Solitaire, Row Racer and the Prairie Navigator web browser](docs/screens.png)

> **Fan project.** Brown Box is a hobby tribute built for an original GreenStar-era "brown box" display. It is not affiliated with, endorsed by or supported by Deere & Company. No Deere software or artwork is included.

## Try it on a PC
Download [`brownbox.html`](brownbox.html) and double-click it. Click the keys or use the keyboard (press **H** for the key map). Wi-Fi, Bluetooth and the web browser show demo screens on a PC, and FarmDash shows saved sample data; everything else works.

## What you need to build one
### Required
| Part | What to get | Notes |
|---|---|---|
| **Raspberry Pi** | **Raspberry Pi 4 Model B** (2 GB or more) or **Raspberry Pi 5** | The Pi 4 is the easiest: it has a headphone jack for sound. A Pi 3 B+ works but games run slower. |
| **Power for the Pi** | Pi 4: the official **5.1 V 3 A USB-C** supply. Pi 5: the official **5 V 5 A (27 W) USB-C** supply | Cheap phone chargers cause the lightning-bolt "undervoltage" warning and random crashes. For a handheld, see [Power](#power). |
| **microSD card** | 16–32 GB, A1 or A2 rated (SanDisk, Samsung) | Plus a computer with an SD card slot (or a USB card reader) to set it up once. |
| **Screen** | One of the screens below | It has to take an HDMI input. |
| **HDMI cable** | **Micro-HDMI to HDMI** cable or adapter | The Pi 4 and 5 have micro-HDMI ports. A short or right-angle one is easier to fit in a case. |
| **Keys** | One of the key options below | |
| **Internet** | Wi-Fi (or a network cable) | Needed for the first setup and for FarmDash, live radar and the web browser. Games and tools work offline. |

**Screens**
- **The exact fit (what the original used):** a **5.6" 640 × 480 TFT panel with an HDMI driver board**, usually sold together as a kit (the panel is often an AT056TN53). Turned on its side it shows the Brown Box at exactly 2× with no blur, and it fits where the original LCD sat. The driver board usually needs its own **12 V** supply. These are TN panels, which look best from one direction, so try it before you mount it and flip it with `ROTATE` if needed.
- **The easy way:** any small HDMI screen, **4.3" to 7"**. A 5" 800 × 480 HDMI display is cheap and common. The picture scales to fit; set `RESOLUTION` in the setup script to the screen's own resolution.
- **Just trying it out:** any HDMI monitor or TV works. Set `ROTATE=0` in the setup script to keep the picture upright on a normal monitor.

**Keys** (pick one)
- **The original keypad**, wired straight to the Pi with about 13 **female jumper wires** (see [Keypad](#keypad-the-original-buttons)).
- **Your own buttons**, any 24 push buttons wired as a grid (see [Keypad](#keypad-the-original-buttons)).
- **A USB keyboard** (or a small wireless one): A–G are the softkeys, 0–9 and `.` the keypad, Backspace is CLR, P / S / I / R are PAGE, SETUP, INFO and RUN, L is the ◐ key. No wiring at all.

**A case.** An original display shell, a 3D-printed case, or any project box. Leave room for air: a Pi 4 in a closed box needs at least **stick-on heatsinks**, and a Pi 5 should have the **official Active Cooler**.

### Optional
| Part | What it adds | What to get |
|---|---|---|
| **Sound** | Beeps, music and game sounds | See [Sound](#sound): plug-in speaker, Bluetooth speaker, or a speaker built into the case |
| **Battery** | Makes it a handheld | A **USB power bank** with two outputs (simplest), or a **Waveshare UPS Module 3S** for an on-screen battery gauge. See [Power](#power). |
| **USB GPS** | Real speed, acres and a working lightbar | A **u-blox 7 USB GPS stick** (often listed as VK-172 or UBX-7020) or a **GlobalSat BU-353S4**. See [GPS lightbar](#gps-lightbar-run-page-3). |
| **Bluetooth controller** | Play the games with a gamepad | Any Bluetooth gamepad; pair it in SETUP → More → Bluetooth |
| **Mounting supplies** | A tidy, safe build | M2.5 standoffs for the Pi, Kapton tape, heat-shrink, a small inline fuse for battery leads |

## Install
1. **Make the SD card** with [Raspberry Pi Imager](https://www.raspberrypi.com/software/): pick your Pi, **Raspberry Pi OS (64-bit)** (the desktop one), then in its settings set a username and password, your Wi-Fi, your time zone, and turn on SSH.
2. **Get this repository onto the Pi.** Either click **Code → Download ZIP** on GitHub and copy the folder over on a USB stick, or on the Pi run:
   ```
   git clone https://github.com/traviss22/brown-box.git
   ```
3. **Run the setup script** (needs internet the first time), then reboot:
   ```
   sudo bash brown-box/pi/setup-brownbox.sh
   sudo reboot
   ```
The Pi now starts straight into the Brown Box. To update later: `cd brown-box && git pull`, run the setup script again, and reboot.

**Set your home:** SETUP → C (Receiver) → F (Home Location). Type your town or ZIP code, pick it from the list, and press 5. The weather radar, FarmDash's weather and rivers, and the pretend tractor on the RUN pages all move there. Until you set it, the box lives in Ames, Iowa.

### What the setup script does
- installs Chromium and the keypad libraries, and copies everything to `~/brownbox`
- starts the helper as a service (it serves the page and runs Wi-Fi, Bluetooth, GPS, FarmDash and the web browser's fetching)
- turns on desktop auto-login, SSH and I2C (for the battery gauge), and turns off screen blanking
- sets the screen to 640 × 480 and turns the picture to portrait
- swaps the Pi's rainbow square and boot text for a Brown Box boot screen, then goes straight to the Brown Box with no desktop
- sets up the battery gauge, safe shutdown and USB GPS

It's safe to run again any time. Settings at the top of `pi/setup-brownbox.sh`:

| Setting | What it does |
|---|---|
| `ROTATE=90` | Turns the picture to portrait. Use `270` if it's upside down, `0` for no turn. |
| `RESOLUTION="640x480@60"` | The screen's resolution. |
| `HDMI_PORT=0` | Which micro-HDMI port the screen is on: `1` next to the USB-C plug, `2` the other one, `0` either. With 1 or 2 the other port is switched off. |
| `SPLASH_TURN=0` | `180` if the boot screen comes out upside down. |
| `SPEAKER=jack` | Where sound goes: `jack` (Pi 4 headphone jack), `usb` (USB sound adapter, picked automatically on a Pi 5), `gpio` (amp on GPIO 18) or `hdmi`. See [Sound](#sound). |
| `HIDE_CURSOR=1` | Hides the mouse pointer. `sudo brownbox-cursor show` brings it back (after a reboot). |

Handy commands on the Pi:
- `brownbox-kiosk off` and reboot: back to the normal Pi desktop. `brownbox-kiosk on` brings the Brown Box back.
- `brownbox-protect on` and reboot: makes the SD card read-only so pulling the plug can't hurt it. Anything changed while it's on (settings, high scores, Wi-Fi joined) is forgotten at the next boot; `brownbox-protect off` before changing things.

## Using it
- **Menus** work like the original. **RUN** takes you home to RUN page 1 from every menu, except inside the games and tools, where RUN is a button for that game or tool. **SETUP** and **INFO** jump to those screens, **PAGE** flips pages, the **A–G** softkeys pick the row beside them, and **CLR** goes back.
- **Directions:** the keypad is laid out like a phone (1 2 3 on top), so **2 is up, 8 is down, 4 left, 6 right**, and 1 3 7 9 are the diagonals.
- **More... page (SETUP → G):** A Arcade, B Tools, C Wi-Fi, D Bluetooth, E Screen Test, F Button Test, G About.
- **Backlight and volume (the ◐ key):** tap it to step the backlight. Hold it and press **2** for louder or **8** for quieter, from anywhere, games included. On a keyboard: hold L and use the up/down arrows.
- **Settings:** SETUP → System Settings: backlight, LCD ghosting, LCD color (STN Green, Paper White, Amber, Blue Negative), key beep, volume and clock.
- **Sim speed:** the pretend tractor on the RUN pages drives 4 mph; change it under SETUP → Perf Monitor → Target Speed.
- **Button Test** (SETUP → More → F) lights up every key as it's pressed, for checking your keypad wiring. Hold CLR for 2 seconds to leave. **Screen Test** (SETUP → More → E) shows patterns for checking a panel.
- **Straight into a game or tool:** open the page with `?app=` plus one of `weevil`, `racer`, `duster`, `hwy61`, `stacker`, `wagon`, `digsafe`, `online`, `hail`, `solitaire`, `pipe`, `boll`, `drone`, `binyard`, `bincrawl`, `back40`, `sellsig`, `pull`, `sweeper`, `coyote`, `checkers`, `snowday`, `trail`, `rattrap`, `binbomb`, `stand`, `pinball`, `fence`, `calc`, `radar`, `farmdash`, `web`, `flags`, `eightball`, `lava`, `fish`, `sketch`, `cat`, `globe`, `organ`, `sounds`, `life`, `fire`, `dice`, `radio`, `almanac`. Add `?kiosk` for the screen only.

## The games (SETUP → More → Arcade)
| Game | What it is | Keys |
|---|---|---|
| Weevil Wars | Galaga-style; the tractor vs. boll weevils, with tractor-beam capture and the dual tractor | 4/6 move, RUN (or 5, 2) fire |
| Row Racer | Rad Racer-style on the RUN page 3 screen; race the tractor down the county road, dodging traffic and road signs, beating the clock to each checkpoint. Lightbar = tach | 4/6 steer, **RUN** (or 2 or A) gas, **INFO** (or 8 or B) brake, C turbo (3 per stage), F horn |
| Delta Duster | Crop-duster side-scroller; fly low to cover fields, refuel on the strip, avoid wires and drift | 2 or INFO climb, 8 dive, RUN or 5 spray, 4/6 throttle |
| Hwy 61 | Frogger-style; cross the highway and the bayou into five field gates | 2 8 4 6 hop (2 is up) |
| Bale Stacker | Tetris-style with square bales | 4/6 move, RUN (or 5, A) turn, 8 faster, INFO (or 2, C) drop, 0 or D hold |
| Wagon Train | Snake; bales hitch wagons, unload at the barn (bigger loads pay much more) | 2 8 4 6, or A/B to steer left/right |
| Dig Safe | Minesweeper; probe for buried gas, power, fiber and water lines before digging | 2 8 4 6 (and 1 3 7 9) move, RUN or 5 dig, INFO, A or 0 flag, B clear around a number |

**Arcade page 2** (press PAGE on the Arcade menu):

| Game | What it is | Keys |
|---|---|---|
| On The Line | Keep the tractor on the guidance line around rocks; turn at the end rows | 4/6 steer, 1 2 3 shift track, 7/9 turn, C auto steer |
| Hail Cannon | Missile Command; shoot the hail down before it flattens the barns and bins | 2 8 4 6 aim, RUN or 5 fire, A/B/C pick a cannon |
| Solitaire | Klondike ("Module Solitaire"); red suits hollow, black suits solid; draw 1 or draw 3; bouncing cards when you win | 4 6 pile, 2 8 card, RUN or 5 pick up / put down, INFO send home, 0 deal, A undo, D twice new deal |
| Pipe Panic | Pipe Mania with polypipe; lay pipe from the well before it kicks on, fill enough to water the field | 2 8 4 6 move, RUN lay pipe, INFO start the well now / pump hard (double points) |
| Boll Patrol | Pac-Man in a cotton field; weevils chase you, spray jugs and your spray rig turn the tables | 2 8 4 6 drive, RUN spray rig (1 a level) |
| Drone Drop | Lunar Lander with a spray drone; land on the tender trailer in a crosswind before the battery dies; trees and a power line later on | RUN, 2 or INFO lift, 4/6 drift |
| Bin Yard | Sokoban; push the grain carts into the shed bays, 10 yards (every one checked solvable) | 2 8 4 6 drive, RUN or 0 undo, INFO twice restart, 4/6 on the title pick a yard |

**Arcade page 3:**

| Game | What it is | Keys |
|---|---|---|
| Bin Crawler | Doom-style first-person shooter in 1-bit 3D; clear rats, coons and a big hog out of the shop, the grain elevator and the gin; keys, locked doors, a shotgun, an automap | 2/8 walk, 4/6 turn, 1/3 sidestep, RUN fire, 5 open doors, 0 swap guns, INFO map |
| Back Forty | A small farm sim; 20 years to grow 320 acres: buy ground, drill wells, plant cotton, rice, soybeans or corn, ride out drought, hail and bugs, keep the bank happy. Score is net worth | 2 4 6 8 move, 5 work a field, A next season, B markets, C bank, D bigger planter / plant like last year, E drill a well |
| Sell Signal | Market a 1,000-acre soybean crop week by week, April to the next May: cash and forward sales, HTAs, basis contracts, put options, storage and crop insurance. Graded against the season-average bid | RUN next week (hold to fast-forward), A cash, B HTA, C basis, D put, E set basis / price futures, G your contracts |
| Tractor Pull | Pull the sled 300 feet as the weight box slides forward; work the throttle and gears, don't spin the tires or blow the motor. Win a class to move up | hold RUN (or 2) throttle, 6/4 shift up/down |
| Stump Sweeper | Minesweeper on new ground, with stumps under the grass; three sizes | 2 4 6 8 move, 5 clear (on a number: clear around it), 0 or RUN flag |
| Coyote Watch | Night-scope shooting gallery; only eyeshine shows in the dark, the scope lights up what's under it. Save the hens, spare the deer and Blue the dog | 2 4 6 8 swing the scope, RUN or 5 fire, 0 reload |
| Checkers | Against the box (easy, normal, hard) or two players passing the box; forced jumps, multi-jumps, kings | 2 4 6 8 move, 5 pick up / set down, CLR put it back |

**Arcade page 4:**

| Game | What it is | Keys |
|---|---|---|
| Snow Day | SkiFree on a feed sack down the back pasture: cedars, fence posts, bales, cows and drifts to jump. Go too far and the Fouke Monster comes out of the woods | 4/6 steer, 2 dig in (slow), 8 straight down, RUN jump (again in the air for a trick) |
| Delta Trail | Oregon Trail, fall of 1890: haul ten bales by mule wagon 160 miles to the River Landing. Buy supplies, ford or float the creeks, hunt, and keep the family fed and well | RUN travel a day, A pace, B rations, C rest, D hunt (2 4 6 8 aim, RUN shoot), E supplies and party |
| Rat Trap | Rodent's Revenge in the barn: you're the cat, push whole rows of hay bales to box the rats in until they turn to corn | 2 4 6 8 move and push, 1 3 7 9 diagonals |
| Bin Bombers | Gorillas on the grain bins: two farmers lob feed sacks, set the angle and power and mind the wind. Against the box or two players taking turns; first to 3 | 2/8 angle, 4/6 power (1/3 by 5), RUN throw, A on the title picks players |
| Produce Stand | Lemonade Stand with tomatoes and watermelons: two weeks of summer, read the forecast, pick how much, set prices, buy road signs | 2/8 pick a line, 4/6 more or less, RUN open the stand |
| Pivot Pinball | A farm pinball table: a spinning center-pivot arm, pop bumpers, slingshots, the sprayer-boom drop targets (5,000) and the L-E-G rollovers for a multiplier. Three balls | 4 left flipper, 6 right flipper (1/7 and 3/9 too), hold RUN and let go to launch |
| Fence Line | Light cycles with two tractors stringing wire; hit any fence and you lose the round. Against the box or two players; first to 3 | 2 4 6 8 steer player 1, A/B turn player 2 left/right, A on the title picks players |

Rock Picker is retired from the menu but still opens with `?app=rocks`.

In every game: **PAGE** pauses, **CLR** twice quits, **◐** changes the backlight, **◐ + 2 / 8** changes the volume.

Comfortable two-hand play: left thumb on the 2 4 6 8 arrows, right thumb on **RUN** (main action) and **INFO** right above it (second action). Weevil Wars: RUN fires. Row Racer: RUN gas, INFO brake. Delta Duster: RUN sprays, INFO climbs. Bale Stacker: RUN turns, INFO drops. Dig Safe: RUN digs, INFO flags. The old keys still work too.

## Tools (SETUP → More → Tools)
Tools has four pages (PAGE flips between them).
- **Page 1:** FarmDash, Calculator, Weather Radar, Tank Mix, Web Browser, Toys (8-Ball, Lava Lamp, Fish Tank, Sketch Box, Barn Cat, and a second page: Snow Globe, Keypad Organ, Barnyard Sounds, Crop Circles, Campfire, Dice & Coin).
- **Page 2:** Acre Meter, Timers, Field Notes, Bin Calc, Sprayer Check, Unit Convert.
- **Page 3:** Seed Rate, Yield Check, Shrink & Drying, Delta T, Heat Units, Flag It, Service Due.
- **Page 4:** Cab Radio, Almanac, Screensaver.

What RUN does inside each tool: Calculator =, Web Browser follow the link, FarmDash next page, Radar play/pause the loop, 8-Ball shake, Lava Lamp heat, Fish Tank feed, Sketch Box pen up/down, Acre Meter start/stop tracing, Timers stopwatch go/stop. In the Tools, CLR or SETUP goes back to the menu.

- **FarmDash:** a farm dashboard drawn like a 1985 DTN terminal, for your Home Location. Five pages, which turn on their own every 20 seconds (touch any key and it holds for a minute):
  - **MKT** futures with a 30-day chart and grain prices the old way (444'4 = 444 and 4/8 cents): corn, soybeans, wheat, meal, oil, rice, cotton, cattle, hogs, crude, diesel, natural gas, the dollar, the S&P and gold.
  - **WX** current conditions, the 7-day forecast, 7-day rain, soil temperature, and a 36-hour spray window (good, windy, calm or rain, hour by hour). National Weather Service warnings flash ALERT and lead the page.
  - **RIVR** the river gauges nearest home: stage, where the forecast says it's headed, and how close it is to flood stage.
  - **DATE** USDA report days with countdowns: WASDE, Prospective Plantings, Acreage, Grain Stocks, weekly Export Sales and Crop Progress, plus any dates of your own.
  - **NEWS** ag headlines. A ticker crawls along the bottom of every page.

  Keys: A–E jump to a page, PAGE or 4/6 flip pages, 2/8 pick a market or scroll, 5 updates now, 0 turns automatic page turning on or off. It needs Wi-Fi and refreshes every minute. To change the markets, news searches or rivers, or add your own dates, copy `pi/farmdash.example.json` to `pi/farmdash.json` and edit it.
- **Weather Radar:** a late-90s monochrome radar around your Home Location, centered on home or the nearest NEXRAD site, with range rings, dithered rain, an 8-frame loop, a sweep, storm-track arrows and an ETA plus warning banner for storms headed your way. Softkeys: RNG range (50/100/200 mi), LP loop, CTR center, SRC simulated or live, SWP sweep, TRK tracks; 4/6 step frames. SIM always works; LIVE pulls real radar when the box has Wi-Fi.
- **Web Browser ("Prairie Navigator"):** surf the real Web like it's 1996: text, underlined links, simple search boxes and dithered black-and-white pictures, with a turning windmill while pages load and a modem speed you can pick (14.4k, 28.8k, 56k or T1). A Open, B Back, C Forward, D Home, E Bookmarks, F Reload / Stop, G Exit; 2/8 scroll, 4/6 pick a link, 5 follow it. Searches go through FrogFind, a search engine made for old computers. No JavaScript runs, so app-style sites come up mostly empty; text news sites, Wikipedia and the weather service work well. It needs Wi-Fi and the Pi.

**Tools page 3**
- **Seed Rate:** population and row spacing to seeds per foot, inches apart, the 1/1000-acre row length, and pounds or bags for the field. Soybeans, corn, cotton, hybrid rice.
- **Yield Check:** the standard in-field estimates. Corn from ears, kernel rows and kernels; soybeans from plants, pods and seed size; cotton from bolls per foot; rice from panicles and grains.
- **Shrink & Drying:** wet bushels and moisture to water shrink, handling shrink, dry bushels and the drying bill (corn, soybeans, rice, wheat, sorghum).
- **Delta T:** a live spray check for home: temperature, humidity, wind, Delta T, and a real inversion test (the forecast's 80-metre temperature against ground level). Gives GO, CAUTION or NO, plus the next 12 hours.
- **Heat Units:** cotton DD60s, corn GDDs or rice DD50s since your planting date (type 415 for April 15), with the last 7 days, next 7 days, and rough crop stages.
- **Flag It:** drop a GPS pin on a rock, washout, weed patch or tile hole, then get an arrow and distance back to it. No GPS? Practice by walking with the keypad.
- **Service Due:** hours or miles for each machine (tractor, combine, picker, sprayer, skid steer, semi, pickup) and when the oil, filters and grease are due. Press a service line when it's done.

**Toys page 2** (Toys, then PAGE)
- **Barn Cat** (on Toys page 1): a cat that lives in the box. A feed, B or RUN pet, C laser dot (2 4 6 8 move it), D lights, E name. It gets hungry over real time and now and then walks across the RUN pages.
- **Snow Globe:** RUN or 5 shakes it, 2 4 6 8 shakes it that way, B day or night.
- **Keypad Organ:** the number keys play a scale. A voice, B octave, C record, D play back, E pick a song, RUN play it (Old MacDonald, Turkey in the Straw, Oh! Susanna, Home on the Range, Amazing Grace).
- **Barnyard Sounds:** 1 rooster, 2 cow, 3 pig, 4 sheep, 5 horse, 6 dog, 7 hen, 8 tractor, 9 air horn, 0 train, `.` auctioneer, RUN dinner bell.
- **Crop Circles:** Conway's Game of Life. RUN go/stop, 0 one step, 5 flip a cell, A seed, B clear, C stamp a pattern, D next pattern, E speed.
- **Campfire:** A or RUN adds a log, B pokes it, C roasts a marshmallow (don't let it catch).
- **Dice & Coin:** A dice (2/8 how many), B coin, C spinner (2/8 how many people); RUN or 5 rolls.

**Tools page 4**
- **Cab Radio:** internet radio drawn like a dash radio. Bands (A/B): LOCAL stations near your Home Location, classic country, new country, bluegrass, news. 4/6 tune, RUN play/stop. Needs Wi-Fi.
- **Almanac:** today's sunrise, sunset and day length, the moon phase, average first and last frost for home (from ten years of weather history, fetched once a year), and a saying for the day.
- **Screensaver:** after so many idle minutes (Start After), the screen runs Flying Tractors, Pipes, Starfield or a Bouncing Clock (or mixes them up). Any key wakes it.
- **Calculator:** 7-segment readout and an adding-machine paper tape. Keypad types numbers. Softkeys A–F are + − × ÷ = ±; PAGE (or G) switches them to % √ ± M+ MR MC. RUN is =. CLR erases a digit; CLR twice is all clear. SETUP goes back to Tools.
- **Tank Mix:** tank size, spray rate (GPA), product rate and unit, field acres -> acres per tank, product per tank, and loads for the field. Values are remembered.
- **Magic 8-Ball:** think of a question and press 5 (or A). It shakes, then the answer floats up through the dark liquid. Farm answers mixed in with the classics. B turns it back to the 8.
- **Lava Lamp:** dithered wax blobs warm up, rise, cool and sink. A heat (1–3), B how much wax, C look (Glow, Solid, Outline, Night), D or PAGE hides the labels for a desk-lamp screen.
- **Fish Tank:** bass, bluegill, catfish and minnows, swaying plants, a bubbler and a sunken pickup. 5 or A feeds them, B lights, C adds a fish, D bubbler, E (or 2) makes a bass jump. They jump on their own now and then too.
- **Sketch Box:** the two-knob drawing toy. 4/6 turn the left knob, 2/8 the right one, and 1/3/7/9 go diagonal. A shakes it to erase (shake more for a clean screen), B speed, C lifts the pen. Your drawing is kept when you leave.

- **Web Browser ("Prairie Navigator"):** surf the real Web like it's 1996: text, underlined links, simple search boxes and dithered black-and-white pictures, with a Location box, a windmill that turns while pages load, and a status bar that counts the kilobytes coming in. The right-hand toolbar lines up with the softkeys: A Open (type an address, or words to search), B Back, C Forward, D Home, E Bookmarks, F Reload / Stop, G Exit. On the page: 2/8 scroll (hold to keep going), PAGE and `.` page down and up, 0 back to the top, 4/6 pick a link, 5 follow it (or type in a search box), CLR goes back. The home page has the bookmarks, a search box (FrogFind, a search engine made for old computers) and options: modem speed (14.4k, 28.8k, 56k or T1: the slow ones let the page trickle in) and pictures on/off. Bookmarks: open a page, press E, pick "+ Add". It needs Wi-Fi and the Pi helper (it does the fetching), so on a PC only the built-in pages work. No JavaScript ever runs, so app-style sites come up mostly empty; text news sites, Wikipedia and the weather service work well.

In the Tools, CLR or SETUP goes back to the menu, and RUN goes to RUN page 1.
- **Acre Meter:** drive or walk the edge of a field with the USB GPS. RUN traces as you go (a point every 3 m), INFO drops a single corner (drive to each corner of a square field and press INFO), 0 takes the last point back. Shows acres, hectares and feet around, with the outline drawn as you go. E saves it, C lists saved fields (D twice deletes one), F twice starts over. With no GPS it drives a practice 20-acre field so you can see how it works.
- **Timers:** a big clock, a stopwatch (RUN go/stop, INFO lap, or reset when stopped) and three countdown timers (15, 30 and 120 minutes to start). 2/8 pick a timer and type minutes, A B C start or pause timers 1 to 3, D resets the picked one. They keep running and ring wherever you are in the Brown Box, even in a game; any key hushes the alarm.
- **Field Notes:** short notes typed on the on-screen keyboard (or a USB keyboard), stamped with the date and the GPS spot when there's a fix. A new, 5 read, E edit, D twice delete.
- **Bin Calc:** bushels in a round bin from diameter, grain depth at the wall and the top (level, peaked or coned), plus dry bushels after shrink to the crop's dry moisture and wet tons. Corn, soybeans, rice or wheat.
- **Sprayer Check:** from nozzle spacing, speed and GPA: GPM per nozzle, catch test (ounces a minute per nozzle), total boom GPM, and the 110-degree tip that fits best and the pressure it needs.
- **Unit Convert:** acres/hectares, gallons/liters, pounds/kilograms, miles, feet, inches, F/C, mph, psi/bar, fluid ounces, pints/ac and gal/ac to L/ha, lb/ac to kg/ha, bushels of corn, beans, rice and wheat to pounds, bu/ac corn to t/ha, cwt, cotton bales, tons and cubic yards. Flip Direction converts the other way.

## Wi-Fi and Bluetooth (SETUP → More → C / D)
- **Wi-Fi:** turn the radio on or off, Join a Network (scan, pick one, type the password), Disconnect, and Saved Networks (forget one). The page shows the network, signal and address.
- **Joining a new network:** SETUP → More (G) → Wi-Fi (C) → Join a Network. Pick it with 2/8 and press 5, type the password, press A. It's saved, so the box rejoins on its own next time.
- **Typing passwords:** an on-screen keyboard. 2 8 4 6 move, 5 types the letter, B switches abc / ABC / symbols, C space, D shows or hides the password, CLR erases, A is done, G cancels. A USB keyboard plugged into the Pi types straight in.
- **Bluetooth:** turn it on or off, Pair New Device (scans for 10 seconds; put the controller or speaker in pairing mode first), Paired Devices. In the list, 5 or A connects (it pairs first if needed), B disconnects, C forgets, D looks again.
- **On a PC** these screens run on made-up demo networks and devices and say DEMO, because only the Pi has the helper that does the real work.
- **Limits:** keyboards that make you type a pairing code, and Wi-Fi with a username and password (WPA Enterprise), still need the Pi desktop once.
- **Helper safety:** it listens only on the Pi itself, and only the page it serves can change settings (anything else gets turned away).

## GPS lightbar (RUN page 3)
Plug a USB GPS into the Pi, such as a UBX-7020 / BU-353S4-style stick. No driver is needed; Linux already supports them. Once the GPS has a fix, the RUN pages use it instead of the built-in simulation:
- **RUN page 1:** real speed, and a guidance line that follows you. Recording counts real acres.
- **RUN page 3:** a working lightbar. Drive to the start of a pass and press **A (Set A)**. Drive straight at least 100 feet, ideally a few hundred, and press **B (Set B)**. The lightbar shows how far you are off that line, one light per foot (changeable). **Track No.** counts passes left (l) and right (r) at the Track Spacing set in SETUP. Shift Track (1 2 3) nudges the line. **D (Clear)** removes it.
- **SETUP → Receiver** is the GPS menu:
  - **A GPS:** USB or Simulator. USB uses the stick whenever it's plugged in and falls back to the simulator when it isn't; Simulator ignores the stick (handy for showing it off indoors).
  - **B Status:** "None plugged in", "Searching, 4 sats", or the fix type and satellites. Press B for the full live readout (same as INFO → Receiver).
  - **C A-B Line:** Set A, Set B and Clear (same as the RUN page 3 buttons), plus Swath width, Lightbar feet per light (0.5, 1, 2 or 3), and Terrain Comp.
  - **F Home Location:** your town (see above).
  - Sim Signal and Height are for the simulator and the look of the original.
- **First fix:** the first time a new stick is used it can take 1 to 5 minutes outdoors with a clear sky to find satellites; after that it's under a minute. It won't get a fix indoors.
- The setup script already prepared everything: the stick always shows up as `/dev/gps0`, the phone-modem service is told to leave it alone, and the helper reads it directly. Nothing to install when it arrives.

A cheap stick is good to about 3–6 feet, enough for a demo but not real guidance. A u-blox F9P with RTK corrections would make the same screens accurate to about an inch.

## Power
- **On a desk:** the official Pi power supply, plus whatever the screen came with.
- **Handheld, simplest:** a **USB power bank with two outputs**, one for the Pi and one for the screen (if the screen runs on 5 V USB). Use a bank that can give **3 A** on the Pi's port (a Pi 5 wants 5 A for full USB power; it runs on 3 A with a warning). Power banks that switch off when the load is light can cut out; a bank with an "always on" or "low current" mode avoids that.
- **Handheld with a battery gauge:** the **Waveshare UPS Module 3S** (three 18650 cells, charged with its own **12.6 V 2 A** charger). It gives 5 V for the Pi and reports the charge to the Brown Box, below.
- **Screens that need 12 V** (most 5.6" driver boards): a small **5 V to 12 V step-up (boost) converter** lets them run from the same 5 V battery, or use a 12 V battery and a 12 V to 5 V buck converter for the Pi.
- **Turning it off:** pick Shut Down from the Pi desktop (or `sudo poweroff` over SSH) and wait for the green light to stop flashing before cutting power. Pulling the plug while it's running can corrupt the SD card; `brownbox-protect on` guards against that.

## Battery gauge
With a Waveshare UPS Module 3S connected (5V, GND, SCL, SDA to Pi pins 2, 6, 5, 3), a battery icon shows at the top of the screen. It fills to show the charge, ripples while charging, and blinks when low. INFO → Display shows the percentage and pack voltage. When the pack goes flat and isn't charging, the screen counts down 30 seconds and the Pi shuts itself down cleanly.

## Hardware notes
### Keypad (the original buttons)
The Brown Box's keys are a plain switch matrix: each key joins two wires (traces) on the keypad's ribbon tail. The Pi scans it directly, with no extra chips, resistors or diodes. You don't need to know which trace is which: wire them to the Pi in **any order** and learn mode works out the rest.

**What you need:** female jumper wires (or a ribbon connector, below), and a soldering iron if you're cutting connectors off an old board.

**1. Connect to the ribbon.** The best connector is the one the ribbon plugged into on the old board: desolder it, or cut that piece of board off, and solder a wire to each of its pins. Otherwise count the traces, measure the spacing (most likely 2.54 mm / 0.1"), and buy a matching connector.

**2. Wire each trace to one of these Pi header pins, in any order.** Pin 1 is the corner pin nearest the SD card end; odd pins are the row toward the middle of the board, even pins the row along the edge.

| Wire | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Header pin** | 7 | 11 | 13 | 15 | 16 | 18 | 22 | 29 | 31 | 32 | 33 | 36 | 37 |
| GPIO number | 4 | 17 | 27 | 22 | 23 | 24 | 25 | 5 | 6 | 12 | 13 | 16 | 26 |

That's 13 wires, enough for the original keypad. If your ribbon has more traces, use header pins 35, 38 and 40 (GPIO 19, 20, 21) and add those GPIO numbers to the `PINS` line at the top of `pi/keypad.py`. Stay off pins 3 and 5 (the battery gauge) and pin 12 (sound, if you use `SPEAKER=gpio`). No ground or power wire goes to the keypad.

**3. Teach it your keys.** With the setup script already run, open a terminal (or SSH in) and:
```
sudo systemctl stop brownbox-keypad
sudo python3 ~/brownbox/pi/keypad.py learn
```
It asks for each key in turn ("Press A ...", "Press 1 ..."). Press and let go of each one. A wire pair that shows up already connected with nothing pressed is reported as a short and skipped. When it's done it saves `keymap.json`.

**4. Check it, then switch it on:**
```
sudo python3 ~/brownbox/pi/keypad.py test     # every key prints its name; Ctrl+C to stop
sudo bash brown-box/pi/setup-brownbox.sh      # sees keymap.json and turns the keypad on
sudo reboot
```
After that the keypad works from power-on. Button Test (SETUP → More → F) lights up each key on screen as you press it.

**If a key is wrong or dead:** run step 3 again; it starts fresh. A key that never registers usually means a trace isn't connected, so check that wire. Rerunning the setup script later (after an update) keeps your `keymap.json`.

**No original keypad? Make your own.** Any buttons work if you wire them as a grid: pick some wires to be rows and some to be columns, and put each button between one row wire and one column wire. A 5 × 5 grid (10 wires) gives 25 spots, enough for all 24 keys. Wire the 10 to the pins above and run learn mode the same way. Or skip wiring entirely and use a USB keyboard (see [What you need](#what-you-need-to-build-one)).

**Good to know**
- Two keys at once (steer + gas) works. Three keys at the corners of a rectangle in the grid can show a phantom fourth; that's normal for a keypad with no diodes.
- The keypad acts as a keyboard that sends codes a real keyboard never uses (F13–F24 and the number pad), so a USB keyboard plugged in for typing a Wi-Fi password doesn't get mixed up with it. If PAGE, SETUP, INFO or RUN ever do nothing, something else on the Pi has claimed F20–F23; you can pick other codes in the `KEYS` table at the top of `pi/keypad.py`.

### Sound
Every game, tool and menu makes sound: key clicks, engines, shots, crashes, tunes, the web browser's dial-up. The Pi can't drive a bare speaker on its own, so pick one of these ways to hear it. All the sound is mono, so it doesn't matter which side (left or right) you use.

**A. Plug-in speaker (easiest, Pi 4).** Any powered speaker with a 3.5 mm aux input (computer speakers, a small rechargeable speaker) into the Pi's **headphone jack**, the round jack next to the HDMI ports. Nothing to change in setup.

**B. Bluetooth speaker.** SETUP → More → D (Bluetooth) → Pair New Device. Put the speaker in pairing mode first, then pick it from the list and press 5. Sound moves to the speaker once it connects; if it doesn't, reboot with the speaker on. There's a small delay over Bluetooth, which you'll notice in the fast games.

**C. A speaker built into the case (the real handheld way).** A small amp board drives the speaker. No soldering if you buy the right board.

| Part | What to get |
|---|---|
| Amp board | **PAM8403 mini amp board with a 3.5 mm input jack, USB power and screw terminals** (2 × 3 W, a few dollars; some have a volume knob, which is handy) |
| Speaker | **4 to 8 ohm, 2 to 3 W**, 28 to 50 mm across. The speaker already in an old display shell can be reused; a high-impedance one (16–32 ohm) works but is quieter. |
| Audio cable | Short **3.5 mm male-to-male** cable (6 in / 15 cm, right-angle ends fit best) |
| Power cable | **USB-A to micro-USB or USB-C**, whichever your amp board takes |
| Pi 5 only | A **USB sound adapter** ("USB to 3.5 mm audio adapter"), because the Pi 5 has no headphone jack |

Wiring:
1. **Audio:** the 3.5 mm cable from the Pi's headphone jack (on a Pi 5: from the USB sound adapter, plugged into any USB port) to the amp's input jack.
2. **Power:** the USB cable from one of the Pi's USB ports (or a spare power-bank port) to the amp's power input. Its light comes on.
3. **Speaker:** the speaker's two wires into the amp's **L+ and L−** screw terminals. Strip about 1/4 in (6 mm), twist, and tighten. Polarity doesn't matter for a single speaker. Use **L or R, not both**, and never connect either speaker wire to ground.
4. **Setup:** leave `SPEAKER=jack` on a Pi 4. On a Pi 5 the setup script switches to `SPEAKER=usb` by itself. Run the setup script and reboot.

Mounting: face the speaker toward holes or a grille in the case, and hold it with hot glue or double-sided foam tape around its rim (not on the cone). A closed space behind it sounds fuller. Keep the audio cable away from the screen's driver board to avoid buzz.

**D. Soldered amp on the GPIO pins (Pi 4 only, no jack needed).** Use a mono amp like the **Adafruit PAM8302**. Set `SPEAKER=gpio`, run setup, and wire:

| Amp pin | Pi header pin |
|---|---|
| VIN | pin 4 (5 V) |
| GND | pin 6 (ground) |
| A+ (audio in) | pin 12 (GPIO 18) |
| A− | pin 14 (ground) |

The speaker goes on the amp's two output terminals. GPIO 18 isn't used by the keypad.

**E. Through the screen.** If your screen's driver board has a speaker or headphone output, set `SPEAKER=hdmi`.

**Setting it up and testing**

| `SPEAKER=` in `pi/setup-brownbox.sh` | Use it for |
|---|---|
| `jack` (the default) | Pi 4 headphone jack: plug-in speaker or amp board |
| `usb` | USB sound adapter (automatic on a Pi 5) |
| `gpio` | Amp wired to GPIO 18 (Pi 4 only) |
| `hdmi` | Sound through the screen |

After changing it, run the setup script again and reboot.

- **Test:** SETUP → System Settings → Speaker Volume. Each press plays a beep at the new level.
- **Volume from anywhere:** hold the ◐ key and press 2 (louder) or 8 (quieter); a volume bar pops up. The amp's knob, if it has one, sets the top end; leave it about three-quarters up.
- **Key beeps:** SETUP → System Settings → Key Beep turns the button clicks on or off.

**If there's no sound**
- Is the amp's light on? If not, it isn't getting power.
- Is the cable in the right jack? On a Pi 4 it's the round one next to the HDMI ports, not a USB port.
- Is the volume up? Hold ◐ and press 2 a few times.
- Does `SPEAKER` match how it's hooked up? Change it, run setup again, reboot.
- In a terminal, `wpctl status` lists the sound outputs the Pi sees; the one marked `*` is in use.

**If it hums, buzzes or sounds rough**
- **Hum or whine:** power the amp from the Pi's own USB port or the same power bank as the Pi, not a separate charger. If it still hums, a **3.5 mm ground loop isolator** (a couple of dollars) between the Pi and the amp fixes it.
- **Buzz that changes with the picture:** move the audio cable and amp away from the screen's driver board.
- **Distorted or crackly:** turn the amp's knob down, or use a bigger speaker. A tiny speaker driven hard rattles.

### Safety
- If you're rebuilding an original display, discharge and remove the old CCFL backlight inverter (the "HIGH VOLTAGE" board) before working inside the case.
- Insulate the screen's driver board from the case (standoffs, Kapton tape) and fuse the battery lead. Small LCD driver boards don't forgive a short.

## Changing the software
- The source is in `src/`, one file per game or tool. `brownbox.html` is built from it:
  ```
  cd src
  python3 build.py
  ```
- The Pi side is in `pi/`: `brownbox-net.py` (the helper: serves the page, Wi-Fi, Bluetooth, and the pieces below), `brownbox_farmdash.py` (FarmDash), `brownbox_web.py` (the web browser's page fetcher), `brownbox_live.py` (GPS and battery), `keypad.py` (the keypad scanner) and `setup-brownbox.sh`.
- The helper listens only on the Pi itself, and only the page it serves can change settings.

## Where the live data comes from
Everything is free and public. There are no accounts, keys or passwords anywhere in the box.
- Weather and the town lookup: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Warnings: [National Weather Service](https://www.weather.gov/) (api.weather.gov)
- Rivers: [NOAA National Water Prediction Service](https://water.noaa.gov/)
- Radar: [RainViewer](https://www.rainviewer.com/)
- Futures: Yahoo Finance chart data (delayed, unofficial; for fun, not for trading)
- News: Google News RSS searches
- USDA report dates: [usda.gov/wasde](https://www.usda.gov/oce/commodity/wasde) and the NASS calendar (the dates list in `pi/brownbox_farmdash.py` runs through 2027)
- Cab Radio stations: [Radio Browser](https://www.radio-browser.info/) (a free, community-run station directory)
- Almanac frost dates and Heat Units history: the [Open-Meteo](https://open-meteo.com/) historical weather API
- Web search: [FrogFind](http://frogfind.com/)

## Credits and license
Designed by Travis Senter, written with Claude. MIT license (see [LICENSE](LICENSE)). The screen fonts are drawn from DejaVu Sans ([license](src/FONTS-LICENSE.txt)).
