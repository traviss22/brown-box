# Rebuilds brownbox.html (one self-contained page) from the files in this folder.
#   python3 build.py
# Then copy brownbox.html to the Pi (or rerun pi/setup-brownbox.sh, which copies it for you).
import os
# strip indentation and whole-line // comments to keep the file small
slim = lambda t: '\n'.join(l.strip() for l in t.split('\n') if l.strip() and not l.strip().startswith('//'))
here = os.path.dirname(os.path.abspath(__file__))
r = lambda f: open(os.path.join(here, f), encoding='utf-8').read()
FILES = ['engine.js', 'sprites.js', 'shell.js', 'gamekit.js', 'weevil.js', 'duster.js', 'hwy61.js', 'wagon.js', 'stacker.js', 'online.js', 'rocks.js',
         'digsafe.js', 'hail.js', 'racer.js', 'pipe.js', 'boll.js', 'drone.js', 'binyard.js', 'solitaire.js', 'bincrawl.js', 'back40.js', 'sellsig.js', 'pull.js', 'sweeper.js', 'coyote.js', 'checkers.js', 'snowday.js', 'trail.js', 'rattrap.js', 'binbomb.js', 'stand.js', 'pinball.js', 'fence.js', 'calc.js', 'radar.js', 'toys.js', 'toys2.js', 'net.js',
         'home.js', 'web.js', 'tools2.js', 'tools3.js', 'tools4.js', 'fdash_demo.js', 'fdash.js', 'live.js', 'main.js']

page = r('page.html').replace('/*__FONTS__*/', 'const FONTS = ' + r('fonts.json') + ';')
page = page.replace('/*__JS__*/', '\n'.join(slim(r(f)) for f in FILES))
i = page.index('<div id="stage">')
full = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n'
        + page[:i] + '</head>\n<body>\n' + page[i:] + '</body>\n</html>\n')
out = os.path.join(here, '..', 'brownbox.html')
open(out, 'w', encoding='utf-8').write(full)
print('built brownbox.html', len(full), 'bytes')
