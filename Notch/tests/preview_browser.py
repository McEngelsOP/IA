"""Prueba de la vista web con cursor real y datos de cuenta simulados."""

from datetime import datetime, timedelta
from pathlib import Path
from socket import socket
from subprocess import Popen
from tempfile import TemporaryDirectory
import wave
from urllib.request import urlopen
from zoneinfo import ZoneInfo
import json
import os
import time

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

from adaptive_browser import make_options

ROOT = Path(__file__).resolve().parents[1]
MOCK = """
window.SpeechRecognition = class {
  start() { window.voiceFixture = this; }
  abort() { this.onend?.(); }
};
window.sayToLyra = text => window.voiceFixture.onresult({
  resultIndex: 0, results: [Object.assign([{transcript: text}], {isFinal: true})]
});
const underlyingFetch = window.fetch;
window.lyraRequests = [];
window.fetch = async function (input, config) {
  'use strict';
  if (this != null && this !== window) throw new TypeError('Illegal invocation');
  const url = new URL(input, location.href);
  const respond = rows => new Response(JSON.stringify(rows));
  if (url.pathname === '/account-config') return respond({url:'https://fixture.supabase.co',key:'sb_publishable_fixture'});
  if (url.pathname === '/catalog/ia/source-fixture') return respond({
    key:'ia', institutionId:'esan', version:'source-fixture', nombre:'Ingeniería de prueba',
    cursos:[{id:'a',n:'Cálculo vinculado',code:'CAL',c:1,cr:4},{id:'b',n:'Álgebra vinculada',c:2,cr:4,r:['a']}]
  });
  if (url.hostname === 'api.open-meteo.com') return respond({
    current: {temperature_2m: 24, weather_code: 0, relative_humidity_2m: 63, wind_speed_10m: 11},
    hourly: {time:['2026-12-08T12:00'],temperature_2m:[25],weather_code:[1]}
  });
  if (url.hostname !== 'fixture.supabase.co') return underlyingFetch.call(window, input, config);
  lyraRequests.push({path:url.pathname,query:url.search,authenticated:Boolean(config?.headers?.Authorization)});
  if (url.pathname === '/functions/v1/auth-by-code') return respond({ok:true,session:{access_token:'mock-session'}});
  if (url.pathname === '/functions/v1/personal-ai') {
    const request = JSON.parse(config.body);
    if (request.action === 'mode') window.fixtureMode = request.mode;
    return respond({mode:window.fixtureMode || 'system',keys:[{provider:'groq',enabled:true}],access:{sharedEligible:true}});
  }
  if (url.pathname === '/functions/v1/study-advisor') return respond({
    answer:'Tu clase sincronizada es a las 08:00.', usage:{source:window.fixtureMode || 'system'}
  });
  if (url.pathname === '/auth/v1/user') return respond({id:'mock-user',email:'alumna@example.test'});
  if (url.pathname === '/rest/v1/profiles') return respond([{id:'mock-user',institution_id:'esan',carrera:'ia',curriculum_version:'source-fixture'}]);
  if (url.pathname === '/rest/v1/progress') return respond([{done:['a']}]);
  if (url.pathname === '/rest/v1/course_status') return respond([]);
  if (url.pathname === '/rest/v1/calendar_events') return respond(window.fixtureEvents);
  return new Response('',{status:404});
};
"""


def wait_for_server(url):
    for _ in range(60):
        try:
            with urlopen(url, timeout=1) as response:
                assert response.status == 200
            return
        except OSError:
            time.sleep(.1)
    raise AssertionError('El servidor del prototipo no inició')


def run():
    with socket() as listener:
        listener.bind(('127.0.0.1', 0))
        port = listener.getsockname()[1]
    url = f'http://127.0.0.1:{port}/'
    server = Popen(['node', 'web/serve.mjs'], cwd=ROOT, env={**os.environ, 'PORT': str(port)})
    try:
        wait_for_server(url)
        with webdriver.Chrome(options=make_options()) as driver:
            driver.set_window_size(1280, 840)
            today = datetime.now(ZoneInfo('America/Lima')).date()
            future = today + timedelta(days=1)
            events = [
                {'id': 'cal', 'title': 'Clase sincronizada', 'date': today.isoformat(), 'event_type': 'clase',
                 'start_time': '08:00:00', 'end_time': '09:30:00', 'course_id': 'a', 'location': 'Aula 211'},
                {'id': 'su', 'title': 'Clase única de mañana', 'date': future.isoformat(),
                 'event_type': 'clase', 'start_time': '10:00:00', 'end_time': '11:00:00'}
            ]
            preload = 'window.fixtureEvents=' + json.dumps(events) + ';' + MOCK
            driver.execute_cdp_cmd('Page.addScriptToEvaluateOnNewDocument', {'source': preload})
            driver.get(url)
            wait = WebDriverWait(driver, 6)
            element = lambda selector: driver.find_element(By.CSS_SELECTOR, selector)
            script = driver.execute_script

            wait.until(lambda _d: element('#lyraNotch').size['height'] == 8)
            notch = element('#lyraNotch')
            assert notch.rect['y'] == 0
            assert notch.value_of_css_property('background-color') == 'rgba(8, 8, 8, 1)'
            ActionChains(driver).move_to_element(notch).perform()
            wait.until(lambda _d: 'level-2' in notch.get_attribute('class'))
            wait.until(lambda _d: element('#viewLevel2').is_displayed())
            assert element('#tab-hoy').is_displayed()
            assert 'cubic-bezier' in notch.value_of_css_property('transition-timing-function')

            # Keep crossing between the activation area and the actual panel without closing it.
            ActionChains(driver).move_to_element(element('#tab-hoy')).perform()
            assert 'level-2' in notch.get_attribute('class')
            outside = ActionChains(driver)
            outside.w3c_actions.pointer_action.move_to_location(15, 600)
            outside.perform()
            wait.until(lambda _d: 'level-0' in notch.get_attribute('class'))
            wait.until(lambda _d: notch.size['height'] == 8)
            assert element('#viewLevel2').get_property('inert')
            wait.until(lambda _d: script('return renderLoopController.isPaused'))

            ActionChains(driver).move_to_element(notch).perform()
            wait.until(lambda _d: 'level-2' in notch.get_attribute('class'))
            script("switchTab('malla');")
            assert not element('#demoCurriculum').get_attribute('class').split().count('hidden')
            element('[data-plan-mode="list"]').click()
            assert 'Cálculo' in element('.preview-plan').text
            element('[data-plan-mode="graph"]').click()
            assert element('#curriculumGraph').is_displayed()

            def toolbar_layout():
                return script("""
                    const rect = node => node.getBoundingClientRect();
                    const extra = document.getElementById('notchExtras');
                    const toggle = document.querySelector('[aria-controls="notchExtras"]');
                    const primary = [...document.querySelectorAll('.notch-primary-nav button')];
                    const row = rect(toggle);
                    const tools = rect(extra);
                    const controls = rect(document.querySelector('.level2-top-controls'));
                    const header = rect(document.querySelector('.level2-topbar'));
                    return {
                        primary: primary.map(button => Math.round(rect(button).left - header.left)),
                        height: header.height,
                        inline: tools.left >= row.right && tools.right <= controls.left &&
                            [...extra.children].every(button => Math.abs(rect(button).top - row.top) < 1),
                        toolWidth: tools.width,
                        overflow: extra.scrollWidth > extra.clientWidth
                    };
                """)

            closed_bar = toolbar_layout()
            element('[aria-label="Abrir herramientas"]').click()
            assert 'Configuración' in element('#tab-herramientas').text
            assert element('[data-section="tareas"]').is_displayed()
            assert element('#notchExtras').is_displayed()
            open_bar = toolbar_layout()
            assert open_bar['inline'] and not open_bar['overflow']
            assert open_bar['primary'] == closed_bar['primary']
            assert open_bar['height'] == closed_bar['height']
            element('[data-section="hoy"]').click()
            assert not element('#notchExtras').is_displayed()
            assert 'Siguiente hueco libre' in element('#hoyTimelineStrip').text
            element('[aria-label="Abrir herramientas"]').click()
            assert element('[data-tool="quick"]').get_attribute('aria-pressed') == 'true'
            element('[data-tool="media"]').click()
            with TemporaryDirectory() as folder:
                sound = Path(folder) / 'tono-de-prueba.wav'
                with wave.open(str(sound), 'wb') as audio:
                    audio.setparams((1, 2, 8000, 0, 'NONE', 'not compressed'))
                    audio.writeframes(bytes(8000 * 2 * 6))
                element('#tab-herramientas input[type="file"]').send_keys(str(sound))
                wait.until(lambda _d: script("return document.querySelector('#tab-herramientas audio').duration === 6"))
                driver.find_element(By.XPATH, '//button[text()="Reproducir"]').click()
                wait.until(lambda _d: script("return !document.querySelector('#tab-herramientas audio').paused"))
                driver.find_element(By.XPATH, '//button[text()="Pausar"]').click()
                assert script("return document.querySelector('#tab-herramientas audio').paused")
            element('[data-tool="clipboard"]').click()
            element('#tab-herramientas textarea').send_keys('apunte privado del curso')
            driver.find_element(By.XPATH, '//button[text()="Guardar texto"]').click()
            assert 'apunte privado del curso' in element('.preview-clip').text
            script('''
              const transfer = new DataTransfer();
              transfer.items.add(new File(['test'], 'test.png', {type:'image/png'}));
              document.querySelector('#tab-herramientas textarea').dispatchEvent(
                new ClipboardEvent('paste', {clipboardData: transfer}));
            ''')
            assert element('.preview-clip img').get_attribute('src').startswith('blob:')
            element('#tab-herramientas input[type="search"]').send_keys('oculto')
            assert 'Sin coincidencias' in element('#tab-herramientas').text
            element('[data-tool="weather"]').click()
            driver.find_element(By.XPATH, '//button[text()="Consultar"]').click()
            wait.until(lambda _d: '24°' in element('.preview-weather-now').text)
            element('[data-tool="stats"]').click()
            wait.until(lambda _d: 'Memoria' in element('.preview-stat-grid').text)
            element('[data-tool="capture"]').click()
            script("navigator.mediaDevices.getDisplayMedia = () => Promise.reject(new DOMException('Canceled', 'NotAllowedError'));")
            element('.notch-capture-actions button').click()
            wait.until(lambda _d: 'se canceló' in element('#tab-herramientas').text)
            script("switchTab('ajustes');")
            element('[data-settings="widgets"]').click()
            element('[data-widget-toggle="media"]').click()
            script("switchTab('herramientas');")
            assert not driver.find_elements(By.CSS_SELECTOR, '[data-tool="media"]')
            script("switchTab('ajustes');")
            element('[data-settings="account"]').click()
            wait.until(lambda _d: element('[aria-label="Correo o código universitario"]').is_displayed())
            element('[aria-label="Correo o código universitario"]').send_keys('01234567')
            element('.preview-account input[type="password"]').send_keys('demo-password')
            element('.preview-account button[type="submit"]').click()
            wait.until(lambda _d: script("return document.documentElement.dataset.accountSchedule === 'true'"))
            assert not element('.preview-account input[type="password"]').is_displayed()
            assert 'demo-password' not in script('return JSON.stringify(localStorage)')

            script("switchTab('malla');")
            assert element('.preview-graph-stage').is_displayed()
            wait.until(lambda _d: len(driver.find_elements(By.CSS_SELECTOR, '.preview-graph-stage path')) == 1)
            course = element('button[title="Álgebra vinculada"]')
            course.click()
            assert 'Cálculo vinculado' in element('.preview-graph-inspector').text
            element('[data-plan-mode="list"]').click()
            assert 'Aprobado' in element('.preview-plan').text

            script("switchTab('horario');")
            assert 'Clase sincronizada' in element('#scheduleContent').text
            assert 'Clase única de mañana' not in element('#scheduleContent').text
            assert not element('#btnToggleAddClassForm').is_displayed()
            element('[data-sview="month"]').click()
            assert 'Clase sincronizada' in element('#scheduleContent').text
            assert script("return lyraRequests.filter(r=>r.path.startsWith('/rest/v1/')).every(r=>r.authenticated && r.query.includes('eq.mock-user'))")

            script("switchTab('hoy'); setNotchLevel(0);")
            voice = element('.preview-voice-dock button')
            voice.click()
            script("sayToLyra('Añade una tarea Ignorada sin activador')")
            assert 'level-0' in notch.get_attribute('class')
            script("sayToLyra('Lyra'); sayToLyra('agrega una tarea Revisar química')")
            wait.until(lambda _d: element('#newTaskInput').get_property('value') == 'Revisar química')
            assert not script("return appState.tasks.some(task => task.title === 'Revisar química')")
            element('#addTaskForm button[type=submit]').click()
            assert script("return appState.tasks.some(task => task.title === 'Revisar química')")
            script("sayToLyra('Lyra, ¿qué debo priorizar hoy?')")
            wait.until(lambda _d: '¿qué debo priorizar hoy?' in element('#chatMessages').text)
            voice.click()
            assert voice.get_attribute('aria-pressed') == 'false'
            selector = element('[aria-label="Modo del asistente"]')
            for mode in ('system', 'personal'):
                script("arguments[0].value=arguments[1]; arguments[0].dispatchEvent(new Event('change'))", selector, mode)
                driver.find_element(By.XPATH, '//button[text()="Activar en mi cuenta"]').click()
                wait.until(lambda _d: 'Modo activado' in element('.assistant-controls [role="status"]').text)
                element('#assistantInput').send_keys('¿Cuándo tengo clase?')
                element('#assistantForm button[type="submit"]').click()
                wait.until(lambda _d: 'Tu clase sincronizada' in element('#chatMessages').text)
            assert script("return lyraRequests.filter(r=>r.path.endsWith('/study-advisor')).length===2 && lyraRequests.filter(r=>r.path.endsWith('/study-advisor')).every(r=>r.authenticated)")
            script("switchTab('ajustes');")
            element('[data-settings="account"]').click()
            driver.find_element(By.XPATH, '//button[text()="Desconectar"]').click()
            script("switchTab('asistente');")
            assert 'Tu clase sincronizada' not in element('#chatMessages').text
            assert script("return document.documentElement.dataset.accountSchedule === 'false'")
            assert not script("return JSON.stringify(localStorage).includes('mock-session')")

            for width in (390, 320):
                driver.execute_cdp_cmd('Emulation.setDeviceMetricsOverride', {
                    'width': width, 'height': 840, 'deviceScaleFactor': 1, 'mobile': True
                })
                wait.until(lambda _d: script('return innerWidth') == width)
                script("switchTab('hoy')")
                closed_bar = toolbar_layout()
                script("document.querySelector('[aria-controls=notchExtras]').click()")
                open_bar = toolbar_layout()
                assert open_bar['inline'] and open_bar['overflow']
                assert open_bar['toolWidth'] >= 32
                assert open_bar['primary'] == closed_bar['primary']
                assert open_bar['height'] == closed_bar['height']
                assert script("""
                    const extra = document.getElementById('notchExtras');
                    extra.dispatchEvent(new WheelEvent('wheel', {deltaY: 180, cancelable: true}));
                    return extra.scrollLeft > 0;
                """)
                assert toolbar_layout()['primary'] == closed_bar['primary']
                script("switchTab('tareas'); document.querySelector('[aria-controls=notchExtras]').click()")
                assert script("return document.getElementById('notchExtras').scrollLeft === 0")

            failures = [event for event in driver.get_log('browser') if event['level'] == 'SEVERE']
            assert not failures, failures
    finally:
        server.terminate()
        server.wait(timeout=5)
    print('Vista previa: apertura, música, portapapeles, clima, ajustes, grafo, cuenta y calendario aprobados en Chromium.')


if __name__ == '__main__':
    run()
