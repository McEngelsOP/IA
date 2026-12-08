"""Flujo de escritorio en Chromium con IPC simulado, sin hardware ni credenciales reales."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import shutil

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.support.ui import WebDriverWait

from adaptive_browser import make_options
from e2e_browser import QuietHandler

ROOT = Path(__file__).resolve().parents[1]
MOCK = """
window.lyraNativeHost = true;
window.desktopRequests = [];
window.emitDesktop = data => listener({data});
let listener;
let volume = 42;
let playing = false;
let connected = false;
window.chrome.webview = {
  addEventListener: (_, fn) => { listener = fn; },
  postMessage: ({id, command, args}) => {
    desktopRequests.push({command, args: command === 'account-login' ? {} : args});
    let result = null;
    if (command === 'monitors') result = [{id: 'monitor-x', label:'Control de prueba'}];
    if (command === 'hotkey') result = true;
    if (command === 'volume') {
      if (args.level !== undefined) volume = args.level;
      result = {level: volume, muted: false};
    }
    if (command === 'brightness') result = {level: args.level ?? 57, display:'Pantalla de prueba'};
    if (command === 'media-action') playing = args.action === 'play';
    if (command === 'media' || command === 'media-action') result = {
      available: true, title:'Mi canción', artist:'Artista',
      canPlay: !playing, canPause: playing, canNext: true, canPrevious: true
    };
    if (command === 'stats') result = {
      cpu: 3.1, ownCpu: .2, workingSetMb: 96, privateMb: 70,
      ramUsedMb: 2300, ramTotalMb: 8000, battery: 80
    };
    if (command === 'account-login') connected = true;
    if (command === 'account-logout') connected = false;
    if (command === 'account-info' || command === 'account-login')
      result = {configured: true, email: connected ? 'alumno@example.test' : null};
    if (command === 'account-curriculum') result = {status: 'ready', name:'Ingeniería en IA',
      courses: [{code:'001', name:'Curso de prueba', credits:4, cycle:1, requirements:'', approved:true}]};
    setTimeout(() => listener({data:{id, result}}), 0);
  }
};
"""


def run():
    with TemporaryDirectory() as temp:
        directory = Path(temp)
        shutil.copy(ROOT / 'lyra_campus_windows_11_v3.html', directory / 'index.html')
        shutil.copy(ROOT / 'windows' / 'desktop.css', directory)
        handler = partial(QuietHandler, directory=directory)
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with webdriver.Chrome(options=make_options()) as driver:
                driver.set_window_size(1280, 840)
                script = (ROOT / 'web' / 'assistant.js').read_text() + '\n' + (ROOT / 'windows' / 'desktop.js').read_text()
                driver.execute_cdp_cmd('Page.addScriptToEvaluateOnNewDocument', {'source': MOCK + script})
                driver.get(f'http://127.0.0.1:{server.server_address[1]}/index.html')
                wait = WebDriverWait(driver, 5)
                element = lambda css: driver.find_element(By.CSS_SELECTOR, css)
                js = driver.execute_script

                assert not element('.win11-taskbar').is_displayed()
                assert not element('#viewLevel2').is_displayed()
                element('.desktop-pill').click()
                wait.until(lambda d: element('#viewLevel2').is_displayed())
                assert element('#viewLevel2').rect['y'] - element('.desktop-pill').rect['height'] >= 6
                assert element('[aria-label="Salir de Lyra"]').is_displayed()

                js("switchTab('ajustes');")
                js("""const field = document.querySelector('[data-desktop-option="shape"]');
                      field.value = 'strip'; field.dispatchEvent(new Event('change')); setNotchLevel(0);""")
                ActionChains(driver).move_by_offset(140, 190).perform()
                wait.until(lambda d: element('.desktop-pill').size['height'] == 8)
                ActionChains(driver).move_to_element(element('.desktop-pill')).perform()
                wait.until(lambda d: element('.desktop-pill').size['height'] == 30)
                assert not element('#viewLevel2').is_displayed()

                js("""
                  appState.focusPhaseTotalSeconds = 120;
                  appState.focusPhaseRemainingSeconds = 90;
                  updateFocusBorderProgress();
                """)
                assert js("return document.querySelector('.desktop-pill').style.getPropertyValue('--desktop-focus-progress')") == '25%'
                js("""
                  appState.focusBreakEnabled = true;
                  appState.focusPhase = 'study_part1';
                  advanceFocusPhaseOrComplete();
                """)
                assert element('#viewLevel2').is_displayed()
                assert element('#desktopFocusPhase').text == 'Hora de descansar'
                js("advanceFocusPhaseOrComplete();")
                assert element('#desktopFocusPhase').text == 'Hora de continuar'

                js("switchTab('controles');")
                wait.until(lambda d: 'Mi canción' in element('#tab-controles').text)
                js("""Array.from(document.querySelectorAll('#tab-controles button'))
                      .find(button => button.textContent === 'Reproducir').click();""")
                wait.until(lambda d: js("return desktopRequests.some(r => r.command === 'media-action' && r.args.action === 'play')"))
                wait.until(lambda d: '96 MB' in element('#tab-controles').text)
                js("emitDesktop({evt:'voice-command',value:'Lyra, sube el volumen'});")
                wait.until(lambda d: js("return desktopRequests.some(r => r.command === 'volume' && r.args.level === 52)"))

                js("switchTab('ajustes');")
                email = element('input[autocomplete="username"]')
                email.send_keys('alumno@example.test')
                element('input[autocomplete="current-password"]').send_keys('mock-password')
                js("document.querySelector('.desktop-signin').requestSubmit();")
                wait.until(lambda d: 'Ingeniería en IA' in element('#tab-malla').text)
                assert '1 aprobados' in element('#tab-malla').text
                assert 'mock-password' not in js('return JSON.stringify(localStorage)')
                assert 'mock-password' not in js('return JSON.stringify(desktopRequests)')

                js("""switchTab('ajustes');
                    const field = document.querySelector('[data-desktop-option="media"]');
                    field.checked = false; field.dispatchEvent(new Event('change'));""")
                js("switchTab('controles');")
                assert 'Mi canción' not in element('#tab-controles').text
                js("emitDesktop({evt:'hotkey',value:''});")
                wait.until(lambda d: not element('#viewLevel2').is_displayed())
                js("emitDesktop({evt:'hotkey',value:''});")
                wait.until(lambda d: element('#viewLevel2').is_displayed())
                element('[aria-label="Salir de Lyra"]').click()
                assert js("return desktopRequests.some(r => r.command === 'close')")
                failures = [log for log in driver.get_log('browser') if log['level'] == 'SEVERE']
                assert not failures, failures
        finally:
            server.shutdown()
    print('Escritorio simulado: geometría, cierre, Focus, controles, voz y cuenta aprobados.')


if __name__ == '__main__':
    run()
