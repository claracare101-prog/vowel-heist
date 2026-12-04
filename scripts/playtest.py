"""Play Vowel Heist end to end in a headless browser with real input: menu ->
How to Play -> back -> start with Enter -> type every missing vowel with the
keyboard (one deliberate wrong vowel first) -> round results -> Next Round.
Fails on any console error or page error.
"""
from pathlib import Path
import json
import mimetypes
import sys
from urllib.parse import unquote, urlsplit

sys.path.insert(0, '/home/hatch/workspace/browser-test/venv/lib/python3.12/site-packages')
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROMIUM = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
HOST = 'vowelheist.local'


def state(page):
    return page.evaluate("({screen: __vowelHeist.screen, score: __vowelHeist.score, timeLeft: __vowelHeist.timeLeft, streak: __vowelHeist.streak, lockpicks: __vowelHeist.lockpicks, missing: __vowelHeist.missing, vault: __vowelHeist.vault})")


def main():
    errors = []
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(headless=True, executable_path=CHROMIUM,
                args=['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'], timeout=15000)
        except Exception:
            browser = playwright.firefox.launch(headless=True,
                executable_path='/home/hatch/.cache/ms-playwright/firefox-1572/firefox/firefox', timeout=20000)
        page = browser.new_page(viewport={'width': 1280, 'height': 800})

        def serve(route):
            url = urlsplit(route.request.url)
            if url.hostname != HOST:
                raise RuntimeError('Unexpected external request: ' + route.request.url)
            rel = unquote(url.path).lstrip('/') or 'index.html'
            target = (ROOT / 'game' / rel).resolve()
            if not target.is_relative_to(ROOT / 'game') or not target.is_file():
                route.fulfill(status=404, body='Not found')
                return
            mime = 'text/javascript' if target.suffix == '.js' else (mimetypes.guess_type(str(target))[0] or 'application/octet-stream')
            route.fulfill(status=200, body=target.read_bytes(), content_type=mime)

        page.route('**/*', serve)
        page.on('pageerror', lambda e: (errors.append(str(e)), print('PAGE ERROR', e, flush=True)))
        page.on('console', lambda m: (errors.append(m.text), print('CONSOLE ERROR', m.text, flush=True)) if m.type == 'error' else None)

        page.goto(f'http://{HOST}/?seed=939', wait_until='load', timeout=15000)
        # Seed 939 deals VIPER first (missing IE, 2 vowels): the wrong vowel
        # leaves a red slot for the lockpick to rescue without finishing the
        # word, so the lockpick assert below (score unchanged) is exact.
        # An unseeded deal can open with a 1-vowel word, where the lockpick
        # legitimately finishes the word (+100) and the assert would flake.
        page.wait_for_function("document.documentElement.dataset.ready === 'true'", timeout=5000)
        assert state(page)['screen'] == 'menu', state(page)
        print('menu OK', flush=True)

        # How to Play via mouse, then back.
        page.click('[data-action="howto"]')
        page.wait_for_timeout(250)
        assert state(page)['screen'] == 'howto', state(page)
        page.click('[data-action="menu"]')
        page.wait_for_timeout(250)
        assert state(page)['screen'] == 'menu', state(page)
        print('how-to navigation OK', flush=True)

        # Start with Enter, then one deliberate wrong vowel.
        page.keyboard.press('Enter')
        page.wait_for_timeout(150)
        s = state(page)
        assert s['screen'] == 'play', s
        missing = s['missing']
        wrong = next(v for v in 'AEIOU' if v != missing[0])
        before = s['timeLeft']
        page.keyboard.press(wrong)
        page.wait_for_timeout(350)
        s = state(page)
        assert s['streak'] == 0 and s['timeLeft'] < before, s
        print('wrong-vowel penalty OK', s, flush=True)

        # Play the whole round with the keyboard, plus a pause/resume mid-round.
        page.keyboard.press('p')
        page.wait_for_timeout(250)
        assert state(page)['screen'] == 'pause', state(page)
        page.keyboard.press('p')
        page.wait_for_timeout(250)
        assert state(page)['screen'] == 'play', state(page)
        print('pause/resume OK', flush=True)

        # Lockpick with L: rescues the red slot, spends one of two, no points.
        before = state(page)
        assert before['lockpicks'] == 2, before
        page.keyboard.press('l')
        page.wait_for_timeout(350)
        s = state(page)
        assert s['lockpicks'] == 1 and s['score'] == before['score'] and s['streak'] == 0, s
        assert 'picked' in page.evaluate("document.getElementById('tiles').innerHTML"), 'no picked tile'
        print('lockpick key OK', s, flush=True)

        # Vault Word with V: focus toggles, then cracking it pays +300.
        # Seed 939's vault is TELEPHONE (missing EEOE, all vowels stolen).
        assert s['vault']['word'] == 'TELEPHONE' and len(s['vault']['missing']) == 4, s['vault']
        page.keyboard.press('v')
        page.wait_for_timeout(350)
        assert state(page)['vault']['focus'] is True, state(page)
        assert 'focused' in page.evaluate("document.getElementById('vault').className"), 'vault panel not focused'
        page.keyboard.press('v')
        page.wait_for_timeout(350)
        assert state(page)['vault']['focus'] is False, state(page)
        print('vault focus toggle OK', flush=True)
        page.keyboard.press('v')
        page.wait_for_timeout(350)
        before = state(page)
        for vowel in state(page)['vault']['missing'] or []:
            page.keyboard.press(vowel)
            page.wait_for_timeout(180)
        s = state(page)
        assert s['vault']['solved'] is True and s['score'] >= before['score'] + 300, s
        assert 'CRACKED' in page.evaluate("document.getElementById('vault').innerText"), 'vault panel shows no crack'
        print('vault cracked for +300 OK', s, flush=True)

        guard = 0
        while state(page)['screen'] == 'play' and guard < 60:
            for vowel in state(page)['missing'] or []:
                page.keyboard.press(vowel)
                page.wait_for_timeout(180)
            guard += 1
        s = state(page)
        assert s['screen'] == 'results', s
        assert s['score'] > 0, s
        print('full round via keyboard OK', s, flush=True)

        # Results screen lists the solved words; Next Round starts round 2.
        words = page.evaluate("document.getElementById('solved-list').innerText")
        assert '✓' in words and len(words.splitlines()) == 5, words
        print('results word list OK:', words.replace('\n', ' | '), flush=True)
        vault_line = page.evaluate("document.getElementById('results-vault').innerText")
        assert 'VAULT WORD CRACKED' in vault_line and '+300' in vault_line, vault_line
        print('results vault line OK:', vault_line, flush=True)
        page.click('[data-action="next-round"]')
        page.wait_for_timeout(150)
        s = state(page)
        assert s['screen'] == 'play' and s['score'] == 0, s
        print('next round OK', flush=True)

        print('ERRORS', json.dumps(errors), flush=True)
        browser.close()
        if errors:
            raise SystemExit('Browser errors detected')
        print('ALL BROWSER PLAYTEST CHECKS PASSED', flush=True)


if __name__ == '__main__':
    main()
