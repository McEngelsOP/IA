import http.server
import os
import sys
import threading
import functools
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.support.ui import WebDriverWait

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def log_message(self, format, *args):
        pass

def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    return server, port

def run_e2e():
    server, port = start_server()
    url = f'http://127.0.0.1:{port}/lyra_campus_windows_11_v3.html'
    opts = Options()
    opts.add_argument('--headless=new')
    opts.add_argument('--no-sandbox')
    opts.add_argument('--disable-gpu')
    opts.add_argument('--window-size=1280,840')
    opts.set_capability('goog:loggingPrefs', {'browser': 'ALL'})

    driver = webdriver.Chrome(options=opts)
    failures = []

    def check(cond, msg):
        if not cond:
            failures.append(msg)

    try:
        driver.get(url)
        driver.execute_script('localStorage.clear();')
        driver.refresh()
        time.sleep(0.35)

        # 1. Barra de opciones y scroll lateral sin scrollbar
        has_drawer = driver.execute_script(
            "return Boolean(document.getElementById('toggleOptionsBarBtn') || document.getElementById('sidebarOptionsDrawer'));"
        )
        check(has_drawer, 'Debe existir el control de la barra de opciones')

        sb_width_css = driver.execute_script(
            "return getComputedStyle(document.getElementById('sidebarNav')).scrollbarWidth;"
        )
        check(sb_width_css == 'none', f'scrollbarWidth debe ser none, obtenido: {sb_width_css}')

        # 2. Helper bar oculta por defecto en escritorio limpio
        helper_hidden = driver.execute_script(
            "return document.getElementById('desktopHelperBar').classList.contains('hidden');"
        )
        check(helper_hidden, 'La barra de pruebas en el escritorio debe estar oculta por defecto')

        # 3. Transiciones Nivel 0 -> Nivel 1 (hover) -> Nivel 2 (clic) -> Esc (Nivel 0) -> Alt+L
        notch = driver.find_element(By.ID, 'lyraNotch')
        ActionChains(driver).move_to_element(notch).perform()
        time.sleep(0.25)
        check('level-1' in notch.get_attribute('class'), 'Hover en Nivel 0 debe abrir Nivel 1')

        # Verificar acción rápida en Nivel 1 (Play Focus directo)
        l1_focus_btn = driver.find_element(By.ID, 'btnLevel1QuickFocus')
        l1_focus_btn.click()
        time.sleep(0.15)
        check(driver.execute_script('return appState.pomodoroRunning === true;'), 'Botón rápido en Nivel 1 debe iniciar Focus')
        l1_focus_btn.click()
        time.sleep(0.15)
        check(driver.execute_script('return appState.pomodoroRunning === false;'), 'Segundo clic debe pausar Focus')

        # Abrir Nivel 2 desde escritorio o click en notch
        driver.find_element(By.ID, 'btnPinFromLevel1').click()
        time.sleep(0.4)
        check('level-2' in notch.get_attribute('class'), 'Clic en Anclar desde Nivel 1 debe abrir Nivel 2')
        check(driver.execute_script('return appState.isPinned === true;'), 'Debe quedar anclado')

        # 4. Scroll con rueda/touchpad en lateral cuando el alto es compacto (Mini + tamaño gato grande)
        driver.execute_script("switchTab('ajustes');")
        driver.find_element(By.CSS_SELECTOR, '[data-sizepreset="mini"]').click()
        driver.find_element(By.CSS_SELECTOR, '#catSizeGroup [data-cat-size="lg"]').click()
        time.sleep(0.35)
        scroll_info = driver.execute_script("""
          const nav = document.getElementById('sidebarNav');
          nav.scrollTop = 0;
          const before = nav.scrollTop;
          const canScroll = nav.scrollHeight > nav.clientHeight;
          nav.scrollBy({ top: 80, behavior: 'instant' });
          return { before, after: nav.scrollTop, canScroll, sh: nav.scrollHeight, ch: nav.clientHeight };
        """)
        check(scroll_info['canScroll'] and scroll_info['after'] > scroll_info['before'],
              f'El menú lateral debe poder desplazarse fluidamente con rueda/touchpad en Mini: {scroll_info}')

        # Restaurar tamaños equilibrados
        driver.find_element(By.CSS_SELECTOR, '[data-sizepreset="balanced"]').click()
        driver.find_element(By.CSS_SELECTOR, '#catSizeGroup [data-cat-size="auto"]').click()
        time.sleep(0.35)

        # 5. Auditoría de diseño: 6 tamaños x 3 modos laterales x 7 pestañas (0 colisiones, 0 desbordes horizontales)
        layout_issues = driver.execute_script("""
          const out = [];
          const sizes = ['mini', 'subtle', 'light', 'balanced', 'comfort', 'panoramic'];
          const modes = ['full', 'rail', 'cat'];
          const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'ajustes'];
          const topbar = document.querySelector('.level2-topbar');

          for (const s of sizes) {
            appState.notchSize = s;
            for (const m of modes) {
              appState.sidebarMode = m;
              for (const t of tabs) {
                switchTab(t);
                const main = document.querySelector('.notch-main');
                const panel = document.getElementById('tab-' + t);
                if (main.scrollWidth > main.clientWidth + 2) {
                  out.push({ type: 'horiz_overflow', s, m, t, sw: main.scrollWidth, cw: main.clientWidth });
                }
                const tbRect = topbar.getBoundingClientRect();
                panel.querySelectorAll('h1, button, input, select, .chip-mono').forEach(el => {
                  const r = el.getBoundingClientRect();
                  if (r.width === 0 || r.height === 0) return;
                  const ox = Math.max(0, Math.min(r.right, tbRect.right) - Math.max(r.left, tbRect.left));
                  const oy = Math.max(0, Math.min(r.bottom, tbRect.bottom) - Math.max(r.top, tbRect.top));
                  if (ox > 2 && oy > 2) {
                    out.push({ type: 'topbar_overlap', s, m, t, el: el.id || el.tagName });
                  }
                });
              }
            }
          }
          appState.notchSize = 'balanced';
          appState.sidebarMode = 'auto';
          switchTab('hoy');
          return out;
        """)
        check(len(layout_issues) == 0, f'Se detectaron problemas de diseño/solapamiento: {layout_issues[:5]}')

        # 6. Tareas: crear con curso, filtrar, editar, enviar a Focus, completar y deshacer borrado
        driver.execute_script("switchTab('tareas');")
        time.sleep(0.2)
        driver.find_element(By.ID, 'newTaskInput').send_keys('Repasar Transformers')
        driver.find_element(By.CSS_SELECTOR, '#addTaskForm button[type="submit"]').click()
        time.sleep(0.2)
        check('Repasar Transformers' in driver.find_element(By.ID, 'taskList').text, 'La nueva tarea debe renderizarse')

        # Editar inline la primera tarea
        driver.find_element(By.CSS_SELECTOR, '#taskList [data-action="edit-task"]').click()
        edit_inp = driver.find_element(By.CSS_SELECTOR, '#taskList [data-edit-title]')
        edit_inp.clear()
        edit_inp.send_keys('Repasar Vision Transformers')
        driver.find_element(By.CSS_SELECTOR, '#taskList [data-action="save-edit-task"]').click()
        time.sleep(0.15)
        check('Repasar Vision Transformers' in driver.find_element(By.ID, 'taskList').text, 'Edición inline debe actualizar el título')

        # Enviar a Focus
        driver.find_element(By.CSS_SELECTOR, '#taskList [data-action="focus-task"]').click()
        time.sleep(0.2)
        check(driver.execute_script("return appState.activeTab === 'focus';"), 'Botón Focus en tarea debe abrir Mod Focus')
        selected_focus_task = driver.find_element(By.ID, 'focusTargetTaskSelect').get_attribute('value')
        check(selected_focus_task != '', 'La tarea debe quedar vinculada al Mod Focus')

        # 7. Mod Focus + Lab QA (30x Demo y meta diaria)
        driver.execute_script("switchTab('ajustes');")
        WebDriverWait(driver, 6).until(
            lambda d: 'is-visible' not in d.find_element(By.ID, 'notchNotice').get_attribute('class')
        )
        driver.find_element(By.ID, 'qaLabToggleBtn').click()
        time.sleep(0.15)
        driver.find_element(By.ID, 'focusSpeed30xBtn').click()
        driver.execute_script("switchTab('focus');")
        driver.find_element(By.CSS_SELECTOR, '[data-study-min="25"]').click()
        driver.find_element(By.ID, 'pomodoroToggleBtn').click()
        time.sleep(1.2)
        rem_after = driver.execute_script("return appState.focusPhaseRemainingSeconds;")
        check(rem_after < 25 * 60, 'El temporizador en 30x debe descontar tiempo rápidamente')
        driver.find_element(By.ID, 'pomodoroToggleBtn').click()

        # 8. Horario: Día / Semana / Mes, añadir clase manual, choque, calendario mensual dinámico
        driver.execute_script("switchTab('horario');")
        driver.find_element(By.ID, 'btnToggleAddClassForm').click()
        driver.find_element(By.ID, 'manualClassName').send_keys('Taller Robótica')
        driver.find_element(By.ID, 'manualClassDay').send_keys('Lun')
        driver.find_element(By.ID, 'manualClassStart').send_keys('14:30')
        driver.find_element(By.ID, 'manualClassEnd').send_keys('15:30')
        driver.find_element(By.ID, 'btnSaveManualClass').click()
        time.sleep(0.2)
        check('choque' in driver.find_element(By.ID, 'scheduleContent').text.lower() or
              driver.execute_script("return LyraCore.schedule.detectScheduleConflicts(appState.schedule).length > 0;"),
              'Debe detectar choque de horario al agregar clase traslapada')

        driver.find_element(By.CSS_SELECTOR, '[data-sview="month"]').click()
        time.sleep(0.2)
        month_cells = driver.find_elements(By.CSS_SELECTOR, '.month-cell')
        check(len(month_cells) >= 28, 'La vista mensual debe renderizar los días reales del mes')

        # 9. Malla curricular interactiva: clic en curso + desbloqueo en cascada
        driver.execute_script("switchTab('malla');")
        time.sleep(0.2)
        driver.execute_script("""
          document.querySelector('.malla-node[data-code="MAT-204"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        """)
        time.sleep(0.15)
        check('MAT-204' in driver.find_element(By.ID, 'mallaInspectorCard').text, 'Clic en nodo debe abrir inspector de curso')
        driver.find_element(By.CSS_SELECTOR, '#mallaInspectorActions [data-set-status="approved"]').click()
        driver.execute_script("""
          document.querySelector('.malla-node[data-code="AIA-301"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        """)
        driver.find_element(By.CSS_SELECTOR, '#mallaInspectorActions [data-set-status="approved"]').click()
        dl_status = driver.find_element(By.CSS_SELECTOR, '.malla-node[data-code="AIA-402"]').get_attribute('data-effective')
        check(dl_status == 'available', f'AIA-402 debe desbloquearse a available, fue: {dl_status}')

        # 10. Asistente IA + Paleta de Comandos Ctrl+K
        driver.execute_script("switchTab('asistente');")
        driver.find_element(By.CSS_SELECTOR, '#advisorChipsRow button').click()
        WebDriverWait(driver, 5).until(
            lambda d: len(d.find_elements(By.CSS_SELECTOR, '.chat-bubble-ai')) >= 2
        )

        ActionChains(driver).key_down(Keys.CONTROL).send_keys('k').key_up(Keys.CONTROL).perform()
        time.sleep(0.2)
        check(not driver.find_element(By.ID, 'commandPaletteOverlay').class_contains('hidden')
              if hasattr(driver.find_element(By.ID, 'commandPaletteOverlay'), 'class_contains')
              else 'hidden' not in driver.find_element(By.ID, 'commandPaletteOverlay').get_attribute('class'),
              'Ctrl+K debe abrir la paleta de comandos')
        ActionChains(driver).send_keys(Keys.ESCAPE).perform()
        time.sleep(0.15)

        # 11. Cat_v2: canvas activo con píxeles + interacciones (hover, shake, dblclick cozy)
        cat_pixels = driver.execute_script("""
          const c = document.querySelector('#catCanvasMainSlot canvas');
          if (!c) return 0;
          const ctx = c.getContext('2d');
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          let count = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 20) count++;
          return count;
        """)
        check(cat_pixels > 50, f'El canvas de Cat_v2 debe dibujar píxeles visibles (obtenido {cat_pixels})')

        cat_slot = driver.find_element(By.ID, 'catCanvasMainSlot')
        ActionChains(driver).double_click(cat_slot).perform()
        WebDriverWait(driver, 4).until(
            lambda d: d.execute_script("return animMachine.currentState === 'cozy';")
        )

        # 12. Persistencia tras recarga + Cero errores de consola
        driver.refresh()
        time.sleep(0.4)
        persisted_task = driver.execute_script("return appState.tasks.some(t => t.title.includes('Vision Transformers'));")
        check(persisted_task, 'Las tareas editadas deben persistir tras recargar la página')

        # 13. Ajustes v3: tamaño fijo, ventana lateral y notch en contexto de app.
        sizing = driver.execute_script("""
          appState.notchSize = 'balanced';
          appState.sidebarMode = 'full';
          setNotchLevel(2);
          switchTab('hoy');
          const nav = document.getElementById('sidebarNav');
          const toggle = document.getElementById('toggleOptionsBarBtn');
          const expanded = parseFloat(nav.style.maxHeight);
          toggle.click();
          const collapsed = parseFloat(nav.style.maxHeight);
          switchTab('tareas');
          const tall = parseFloat(document.getElementById('lyraNotch').style.getPropertyValue('--l2-h'));
          document.querySelector('#sizeModeGroup [data-dyn="0"]').click();
          const saved = JSON.parse(localStorage.getItem('lyra_notch_state_v2'));
          return { expanded, collapsed, tall, fixed: getL2Dims(),
                   fixedNav: nav.style.maxHeight === '', dynamicSize: saved.dynamicSize,
                   contextSaved: Object.hasOwn(saved, 'ctxApp') };
        """)
        check(sizing['expanded'] > sizing['collapsed'] > 0, f'La ventana lateral debe pasar de tres a dos filas: {sizing}')
        check(sizing['tall'] == 465 and sizing['fixed'] == {'w': 820, 'h': 465},
              f'Tareas y Fijo deben conservar el preset: {sizing}')
        check(sizing['fixedNav'] and sizing['dynamicSize'] is False and not sizing['contextSaved'],
              f'Fijo debe guardar su preferencia y quitar el límite de filas: {sizing}')
        driver.execute_script("""
          document.getElementById('catCommentsToggleBtn').click();
          window.lyraSetContext(true);
          document.getElementById('lyraNotch').classList.remove('peek');
          setNotchLevel(0);
        """)
        WebDriverWait(driver, 2).until(lambda d: d.find_element(By.ID, 'lyraNotch').size['width'] == 96)
        notch = driver.find_element(By.ID, 'lyraNotch')
        check(notch.size['height'] == 20, 'En una app, el notch minimalista debe medir 96 × 20')
        ActionChains(driver).move_to_element(notch).perform()
        WebDriverWait(driver, 2).until(lambda d: d.find_element(By.ID, 'lyraNotch').size['width'] == 140)
        check('level-0' in notch.get_attribute('class') and notch.size['height'] == 28,
              'Hover debe ampliar la píldora a 140 × 28 sin abrir Nivel 1')
        ActionChains(driver).key_down(Keys.ALT).send_keys('l').key_up(Keys.ALT).perform()
        check('level-2' in notch.get_attribute('class'), 'Alt+L debe abrir directamente el Nivel 2 minimalista')

        logs = driver.get_log('browser')
        severe = [l for l in logs if l.get('level') == 'SEVERE']
        check(len(severe) == 0, f'Errores SEVERE en consola del navegador: {severe}')

    finally:
        driver.quit()
        server.shutdown()

    if failures:
        print('E2E FAILURES:')
        for f in failures:
            print(' -', f)
        sys.exit(1)
    print('ALL E2E CHECKS PASSED!')

if __name__ == '__main__':
    run_e2e()
