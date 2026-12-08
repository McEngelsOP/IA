"""Regresiones de tamaño, accesibilidad y datos locales en Chromium."""
from pathlib import Path
from tempfile import TemporaryDirectory

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

from e2e_browser import start_server


MATRIX = """
const report = [];
const view = document.querySelector('#viewLevel2');
const notch = document.querySelector('#lyraNotch');
const nav = document.querySelector('#sidebarNav');
const strip = document.querySelector('#compactTabStrip');
const main = document.querySelector('.notch-main');
const sizes = Object.keys(SIZE_PRESETS);
const modes = ['auto', 'full', 'rail', 'cat'];
const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'ajustes'];
const desktopWidth = window.innerWidth;
const desktopHeight = window.innerHeight;
let count = 0;

appState.isPinned = true;
document.body.classList.add('reduced-motion');
setNotchLevel(2);

for (const size of sizes) {
  appState.notchSize = size;
  for (const mode of modes) {
    appState.sidebarMode = mode;
    for (const dynamic of [false, true]) {
      appState.dynamicSize = dynamic;
      for (const tab of tabs) {
        appState.optionsBarExpanded = true;
        appState.scheduleView = 'day';
        switchTab(tab);
        const bounds = view.getBoundingClientRect();
        const preset = SIZE_PRESETS[size];
        const label = [size, mode, dynamic ? 'dinámico' : 'fijo', tab].join('/');
        const expectedWidth = Math.min(preset.w, Math.floor(desktopWidth * .96));
        const expectedHeight = Math.min(preset.h, Math.floor(desktopHeight * .88));
        if (!(bounds.width > 0 && bounds.width <= expectedWidth && bounds.height > 0 && bounds.height <= expectedHeight)) {
          report.push([label, 'límites', bounds.width, bounds.height, expectedWidth, expectedHeight]);
        }
        if ((!dynamic || ['tareas', 'horario', 'asistente'].includes(tab)) && bounds.height !== expectedHeight) {
          report.push([label, 'alto del preset', bounds.height, expectedHeight]);
        }
        if (main.scrollWidth - main.clientWidth > 2) {
          report.push([label, 'scroll horizontal del panel', main.scrollWidth, main.clientWidth]);
        }
        const navigation = view.dataset.sidebarMode === 'cat' ? strip : nav;
        const selected = navigation.querySelector('[aria-current="page"]');
        if (selected?.dataset.tab !== tab) report.push([label, 'selección accesible']);
        const box = navigation.getBoundingClientRect();
        const active = selected?.getBoundingClientRect();
        if (active && navigation.clientHeight > 0) {
          const horizontal = navigation === strip;
          const clipped = horizontal ? active.left < box.left - 1 || active.right > box.right + 1 :
            active.top < box.top - 1 || active.bottom > box.bottom + 1;
          if (clipped) report.push([label, 'pestaña activa recortada']);
        }
        if (view.dataset.sidebarMode === 'cat') {
          const controls = document.querySelector('.level2-top-controls').getBoundingClientRect();
          if (box.right > controls.left + 1 || controls.right > bounds.right + 1) {
            report.push([label, 'barra superior solapada']);
          }
        }

        if (dynamic && view.dataset.sidebarMode !== 'cat' && ['hoy', 'focus', 'malla'].includes(tab)) {
          const originalHeight = bounds.height;
          const originalWindow = parseFloat(nav.style.maxHeight);
          appState.optionsBarExpanded = false;
          applyL2Dims(true);
          if (!(parseFloat(nav.style.maxHeight) < originalWindow) || view.offsetHeight > originalHeight) {
            report.push([label, 'ventana de tres a dos']);
          }
        }
        count++;
      }
    }
  }
}

return { count, report };
"""


def make_options():
    options = Options()
    options.add_argument('--headless=new')
    options.add_argument('--no-sandbox')
    options.add_argument('--disable-gpu')
    options.set_capability('goog:loggingPrefs', {'browser': 'ALL'})
    return options


def upload_curriculum(driver):
    wait = WebDriverWait(driver, 4)
    driver.set_window_size(1280, 840)
    driver.refresh()
    driver.execute_script("appState.isPinned = true; setNotchLevel(2); switchTab('malla');")
    with TemporaryDirectory() as folder:
        source = Path(folder) / 'malla-lyra.md'
        literal = '<img src=no-network onerror=window.notchTest=1>'
        source.write_text(f"""# Ingeniería en IA

Universidad: ESAN
Fuente: Lyra

| Código | Curso | Créditos | Ciclo | Tipo | Requisitos |
| --- | --- | --- | --- | --- | --- |
| 001 | Cálculo | 4.5 | 1 | curso | Ninguno |
| 002 | {literal} | 4 | 2 | curso | 001, 40 créditos |
""", encoding='utf-8')
        invalid = Path(folder) / 'archivo-vacio.md'
        invalid.write_text('Archivo sin tabla', encoding='utf-8')

        selector = (By.ID, 'lyraCurriculumFile')
        driver.find_element(*selector).send_keys(str(source))
        wait.until(lambda d: 'Malla importada' in d.find_element(By.ID, 'lyraCurriculumNotice').text)
        cards = driver.find_elements(By.CSS_SELECTOR, '#importedLyraCurriculum details')
        assert len(cards) == 2
        cards[1].find_element(By.TAG_NAME, 'summary').click()
        assert literal in cards[1].text and '001, 40 créditos' in cards[1].text
        assert not cards[1].find_elements(By.TAG_NAME, 'img')
        driver.find_element(*selector).send_keys(str(invalid))
        wait.until(lambda d: 'entre 1 y 400' in d.find_element(By.ID, 'lyraCurriculumNotice').text)
        assert len(driver.find_elements(By.CSS_SELECTOR, '#importedLyraCurriculum details')) == 2

        driver.refresh()
        driver.execute_script("appState.isPinned = true; setNotchLevel(2); switchTab('malla');")
        title = driver.find_element(By.ID, 'mallaNodeInsight').get_property('textContent')
        assert 'malla-lyra.md' in title, title
        restore = driver.find_element(By.ID, 'btnRestoreDemoCurriculum')
        restore.click()
        wait.until(lambda d: d.find_element(By.ID, 'demoCurriculum').is_displayed())
        assert driver.execute_script("return JSON.parse(localStorage.lyra_notch_state_v2).importedCurriculum") is None

        driver.execute_script("switchTab('ajustes');")
        driver.find_element(By.CSS_SELECTOR, '#sizeModeGroup [data-dyn="0"]').click()
        driver.execute_script("window.lyraSetContext(true);")
        driver.find_element(By.ID, 'btnResetDemoData').click()
        assert driver.execute_script("""
          const saved = JSON.parse(localStorage.lyra_notch_state_v2);
          return saved.dynamicSize === true && !Object.hasOwn(saved, 'ctxApp') &&
            !appState.ctxApp && document.querySelector('#ctxModeGroup [data-ctx="desk"]').classList.contains('active');
        """)


def check_native_bridge(driver, url):
    driver.execute_cdp_cmd('Page.addScriptToEvaluateOnNewDocument', {'source': """
      window.sentBounds = [];
      window.__TAURI_INTERNALS__ = {
        invoke: (command, payload) => {
          if (command === 'sync_lyra_notch_bounds') sentBounds.push(payload);
          return Promise.resolve(null);
        }
      };
    """})
    driver.get(url)
    wait = WebDriverWait(driver, 4)
    driver.execute_script("""
      appState.isPinned = true;
      appState.dynamicSize = false;
      setNotchLevel(2);
      switchTab('hoy');
    """)
    wait.until(lambda d: d.execute_script('return sentBounds.at(-1)?.width === 840 && sentBounds.at(-1)?.height === 485'))
    driver.execute_script("""
      appState.showCatComments = false;
      setNotchLevel(0);
      window.lyraSetContext(true);
      window.repeatedSync = setInterval(() => window.lyraSetContext(true), 80);
    """)
    wait.until(lambda d: d.execute_script('return sentBounds.at(-1)?.width === 170 && sentBounds.at(-1)?.height === 44'))
    driver.execute_script('clearInterval(repeatedSync);')


def run():
    server, port = start_server()
    url = f'http://127.0.0.1:{port}/lyra_campus_windows_11_v3.html'
    count = 0
    failures = []
    try:
        with webdriver.Chrome(options=make_options()) as driver:
            driver.execute_cdp_cmd('Emulation.setEmulatedMedia', {
                'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]
            })
            driver.get(url)
            for width, height in [(320, 620), (390, 520), (540, 480), (768, 620), (1280, 840), (1600, 900)]:
                driver.set_window_size(width, height)
                result = driver.execute_script(MATRIX)
                count += result['count']
                failures.extend((width, height, failure) for failure in result['report'])

            print(f"Verificadas {count} configuraciones, {len(failures)} fallos.", flush=True)
            upload_curriculum(driver)
            check_native_bridge(driver, url)
            failures.extend(log for log in driver.get_log('browser') if log['level'] == 'SEVERE')
    finally:
        server.shutdown()
    if failures:
        print(f'{len(failures)} fallos en {count} configuraciones:')
        for failure in failures[:35]:
            print(failure)
        raise SystemExit(1)
    print(f'{count} configuraciones adaptativas, importación real y puente Tauri simulado aprobados.')


if __name__ == '__main__':
    run()
