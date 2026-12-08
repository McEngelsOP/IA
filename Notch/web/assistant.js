(() => {
  const title = { basic: 'Asistente básico', local: 'Modelo local', personal: 'Mi clave API', system: 'Servicio de Lyra' };

  function cloudMode(settings) {
    if (!settings || !['personal', 'system'].includes(settings.mode) ||
        typeof settings.access?.sharedEligible !== 'boolean' || !Array.isArray(settings.keys)) {
      throw new Error('No se pudo comprobar la configuración de Mi IA.');
    }
    return settings.mode === 'system' && settings.access.sharedEligible ? 'system' : 'personal';
  }

  async function cloudReply(call, mode, payload) {
    const settings = await call('settings', { action: 'list' });
    if (mode === 'system' && !settings.access?.sharedEligible) {
      throw new Error('El servicio compartido aún no está disponible para esta cuenta.');
    }
    if (cloudMode(settings) !== mode) throw new Error('Activa este modo en tu cuenta antes de enviar.');
    if (mode === 'personal' && !settings.keys.some(key => key.enabled)) {
      throw new Error('Guarda y activa una clave de API antes de enviar.');
    }
    const result = await call('chat', payload);
    if (result.usage?.source !== mode) throw new Error('El modo de Mi IA cambió durante la consulta. Revisa tu cuenta.');
    return result.answer;
  }

  function voiceCommand(text) {
    const phrase = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z\s]/g, '').trim().replace(/^(?:hola\s+)?(?:lyra|lira)\s+/, '').replace(/\s+/g, ' ');
    const commands = {
      'abre el asistente': 'asistente', 'abre hoy': 'hoy', 'abre mi horario': 'horario',
      'abre tareas': 'tareas', 'abre la malla': 'malla', 'abre ajustes': 'ajustes',
      'inicia focus': 'start', 'reanuda focus': 'start', 'pausa focus': 'pause'
    };
    return Object.hasOwn(commands, phrase) ? commands[phrase] : null;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cloudMode, cloudReply, voiceCommand };
    return;
  }

  window.initLyraAssistant = ({ call, local, voice }) => {
    const form = document.getElementById('assistantForm');
    const input = document.getElementById('assistantInput');
    const send = form.querySelector('[type="submit"]');
    const chats = new Map();
    const make = (tag, label, className) => {
      const node = document.createElement(tag);
      if (label) node.textContent = label;
      if (className) node.className = className;
      return node;
    };
    const controls = make('div', '', 'assistant-controls');
    const row = make('div', '', 'form-row');
    const select = make('select', '', 'lyra-input');
    select.setAttribute('aria-label', 'Modo del asistente');
    for (const [value, label] of Object.entries(title)) {
      const option = make('option', label);
      option.value = value;
      select.append(option);
    }
    const status = make('p', '', 'malla-source-note');
    status.setAttribute('role', 'status');
    const details = make('div');
    const click = (label, action) => {
      const button = make('button', label, 'btn-secondary');
      button.type = 'button';
      button.addEventListener('click', action);
      return button;
    };
    const microphone = click('Hablar', () => {
      if (voice) void operation(voice, false);
      else listen();
    });
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    microphone.disabled = !voice && !Recognition;
    if (microphone.disabled) microphone.title = 'Este navegador no ofrece reconocimiento de voz.';
    row.append(select, microphone);
    controls.append(row, details, status);
    document.getElementById('tab-asistente').querySelector('.panel-header-row').after(controls);

    let mode = 'basic';
    let busy = false;
    let generation = 0;
    let recognition;
    const isCloud = () => mode === 'personal' || mode === 'system';
    function chat() {
      if (!chats.has(mode)) chats.set(mode, { id: crypto.randomUUID(), messages: [], turns: 0 });
      return chats.get(mode);
    }
    function draw() { renderChatHistory(); }
    function lock(on) {
      busy = on;
      send.disabled = on;
      select.disabled = on;
      details.querySelectorAll('button').forEach(button => { button.disabled = on; });
    }
    async function operation(action, freeze = true) {
      if (busy) return;
      const started = generation;
      status.textContent = '';
      if (freeze) lock(true);
      try {
        const message = await action();
        if (started === generation && typeof message === 'string') status.textContent = message;
      } catch (error) {
        if (started === generation) status.textContent = error.message || 'No se pudo completar la solicitud.';
      } finally {
        if (freeze) lock(false);
      }
    }
    function renderMode() {
      document.getElementById('advisorModeBadge').textContent = title[mode];
      details.replaceChildren();
      status.textContent = '';
      if (mode === 'local') {
        details.append(make('p', local ? 'Qwen 2.5 1.5B corre en Ollama en esta PC.' :
          'Abre Lyra Notch en Windows para descargar y ejecutar el modelo local.', 'malla-source-note'));
        if (local) details.append(click('Descargar modelo', () => void operation(async () => {
          const done = await local('pull');
          return done?.ready ? 'El modelo ya está listo.' : 'Descarga iniciada. Consulta el estado antes de enviar.';
        })), click('Consultar estado', () => void operation(async () => (await local('status')).message)));
      } else if (isCloud()) {
        details.append(make('p', mode === 'personal' ?
          'Guardar una clave activa el modo personal en tu cuenta. El proveedor recibe la pregunta y el contexto académico necesario.' :
          'Usa la cuota compartida de tu cuenta. Los planes de pago aún están pendientes.', 'malla-source-note'));
        const accountMode = mode;
        details.append(click('Activar en mi cuenta', () => void operation(async () => {
          const result = await call('settings', { action: 'mode', mode: accountMode });
          if (cloudMode(result) !== accountMode) throw new Error('Este modo no está disponible para tu cuenta.');
          return 'Modo activado en tu cuenta de Lyra.';
        })));
        if (mode === 'personal') {
          const keyForm = make('form', '', 'form-row assistant-key');
          const provider = make('select', '', 'lyra-input');
          provider.setAttribute('aria-label', 'Proveedor de IA');
          for (const label of ['Gemini', 'Groq', 'OpenRouter']) {
            const option = make('option', label);
            option.value = label.toLowerCase();
            provider.append(option);
          }
          const key = make('input', '', 'lyra-input');
          key.type = 'password';
          key.autocomplete = 'off';
          key.placeholder = 'Clave API';
          key.setAttribute('aria-label', 'Clave API');
          key.minLength = 20;
          key.maxLength = 512;
          key.required = true;
          key.spellcheck = false;
          const save = make('button', 'Guardar clave', 'btn-secondary');
          keyForm.append(provider, key, save);
          keyForm.addEventListener('submit', event => {
            event.preventDefault();
            if (busy) return;
            const value = key.value.trim();
            key.value = '';
            void operation(async () => {
              await call('settings', { action: 'save', provider: provider.value, key: value });
              return 'Clave guardada. Tu cuenta usa el modo personal.';
            });
          });
          details.append(keyForm);
        }
      }
      draw();
    }
    function listen() {
      if (recognition) {
        recognition.abort();
        return;
      }
      const session = new Recognition();
      session.lang = 'es-PE';
      session.continuous = false;
      session.interimResults = false;
      session.onresult = event => {
        const action = voiceCommand(event.results[0][0].transcript);
        if (!action) {
          status.textContent = 'Prueba «Lyra, abre mi horario» o «Lyra, inicia Focus».';
          return;
        }
        if (appState.isSessionLocked) {
          status.textContent = 'Desbloquea Lyra para usar comandos.';
          return;
        }
        if (action === 'start') startPomodoroTimer();
        else if (action === 'pause') {
          stopPomodoroTimer();
          document.getElementById('pomodoroToggleBtn').textContent = 'Reanudar';
        } else switchTab(action);
        status.textContent = 'Comando ejecutado.';
      };
      session.onerror = () => { status.textContent = 'No pude escuchar el comando. Revisa el permiso del micrófono.'; };
      session.onend = () => { recognition = null; microphone.textContent = 'Hablar'; };
      try {
        session.start();
        recognition = session;
        microphone.textContent = 'Detener';
        status.textContent = 'Escuchando un comando…';
      } catch {
        status.textContent = 'No se pudo iniciar el micrófono.';
      }
    }
    if (!voice && Recognition) microphone.title = 'El navegador puede procesar el audio con su servicio de voz.';
    select.addEventListener('change', () => {
      mode = select.value;
      renderMode();
    });
    input.maxLength = 1200;
    return {
      messages: () => mode === 'basic' ? null : chat().messages,
      clear() {
        if (mode === 'basic') return false;
        chats.delete(mode);
        generation++;
        draw();
        return true;
      },
      resetCloud() {
        chats.delete('personal');
        chats.delete('system');
        if (isCloud()) {
          generation++;
          renderMode();
          if (busy) lock(true);
        }
      },
      send(prompt) {
        if (mode === 'basic') return false;
        if (busy) return true;
        if (mode === 'local' && !local) {
          status.textContent = 'El modelo local está disponible en la versión de Windows.';
          return true;
        }
        const current = chat();
        const selected = mode;
        const history = current.messages.slice(-8).map(({ role, text }) => ({
          role: role === 'ai' ? 'assistant' : 'user', content: text.slice(0, 750)
        }));
        const payload = { question: prompt, history, chatId: current.id, previousQuestions: current.turns };
        const started = generation;
        void operation(async () => {
          status.textContent = 'Consultando…';
          const guardedCall = (kind, data) => {
            if (started !== generation) throw new Error('La sesión del asistente cambió.');
            return call(kind, data);
          };
          const response = selected === 'local' ? await local('chat', payload) : await cloudReply(guardedCall, selected, payload);
          if (started !== generation) return;
          if (typeof response !== 'string' || !response.trim()) throw new Error('El asistente devolvió una respuesta vacía.');
          current.messages.push({ role: 'user', text: prompt }, { role: 'ai', text: response });
          current.turns++;
          input.value = '';
          draw();
          return '';
        });
        return true;
      }
    };
  };
})();
