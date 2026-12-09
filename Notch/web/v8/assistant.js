(() => {
  const title = { basic: 'Asistente básico', local: 'Modelo local', personal: 'Mi clave API', system: 'Servicio de Lyra' };

  function cloudMode(settings) {
    if (!settings || !['personal', 'system'].includes(settings.mode) ||
        typeof settings.access?.sharedEligible !== 'boolean' || !Array.isArray(settings.keys)) {
      throw new Error('No se pudo comprobar la configuración de Mi IA.');
    }
    return settings.mode === 'system' && settings.access.sharedEligible ? 'system' : 'personal';
  }

  async function cloudReply(call, mode, payload, routing = false) {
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
    if (routing && result.draft?.kind === 'task' && typeof result.draft.title === 'string')
      return 'TAREA: ' + result.draft.title.trim().slice(0, 160);
    return result.answer;
  }

  function voiceCommand(text) {
    const phrase = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z\s]/g, '').trim().replace(/^(?:hola\s+)?(?:lyra|lira)\s+/, '').replace(/\s+/g, ' ');
    const commands = {
      'abre el asistente': 'asistente', 'abre hoy': 'hoy', 'abre mi horario': 'horario',
      'abre tareas': 'tareas', 'abre notas': 'notas', 'abre notas rapidas': 'notas', 'abre la malla': 'malla', 'abre ajustes': 'ajustes',
      'inicia focus': 'start', 'reanuda focus': 'start', 'pausa focus': 'pause'
    };
    return Object.hasOwn(commands, phrase) ? commands[phrase] : null;
  }

  function voiceIntent(text, requireWake = true) {
    const heard = String(text).trim();
    const wake = /^(?:[¡¿]\s*)?(?:hola[\s,]+)?(?:lyra|lira)(?=$|[\s,.:;!?])[,.:;!?\s]*/i.exec(heard);
    if (requireWake && !wake) return null;
    const request = (wake ? heard.slice(wake[0].length) : heard).trim();
    if (!request) return wake ? { kind: 'wake' } : null;
    const command = voiceCommand(request);
    if (command) return { kind: 'command', value: command };
    const actionable = request.replace(/^¿?\s*(?:(?:por favor[,:]?|puedes|podr[ií]as)\s+){0,2}/i, '');
    const task = /^(?:a[ñn]ade|a[ñn]adir|agrega|agregar|crea|crear|anota|registra|apunta|quiero a[ñn]adir|quiero agregar)\s+(?:(?:(?:una|la)\s+)?tarea(?:\s+(?:llamada|para|de)(?=\s|$))?)(?=$|[\s,:.])[,.:\s]*/i.exec(actionable);
    if (task) return { kind: 'task', value: actionable.slice(task[0].length).trim().replace(/[?]+$/, '').trim().slice(0, 240) };
    const imperative = /^(?:recu[ée]rdame|anota|apunta|ag[eé]ndame|registra)\s+(.+)$/i.exec(request);
    if (imperative && !/[¿?]/.test(request) && !/^(cu[aá]ndo|qu[eé]|d[oó]nde|c[oó]mo)(?=\s|$)/i.test(imperative[1])) return { kind: 'task', value: imperative[1].slice(0, 240) };
    if (/[¿?]/.test(request) || /^(?:qu[eé]|cu[aá]l(?:es)?|cu[aá]ndo|c[oó]mo|d[oó]nde|cu[aá]nt[oa]s?|por qu[eé]|dime|expl[ií]came|ay[uú]dame a entender)(?=\s|$)/i.test(request)) {
      return { kind: 'question', value: request.slice(0, 1200) };
    }
    return { kind: 'ambiguous', value: request.slice(0, 500) };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cloudMode, cloudReply, voiceCommand, voiceIntent };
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
    const microphone = click('', () => {
      if (voice) void operation(voice, false);
      else if (listening) stopListening();
      else startListening();
    });
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    microphone.disabled = !voice && !Recognition;
    if (microphone.disabled) microphone.title = 'Este navegador no ofrece reconocimiento de voz.';
    microphone.className = 'ai-icon-btn ai-mic';
    microphone.setAttribute('aria-label', 'Hablar');
    microphone.title = 'Hablar';
    microphone.setAttribute('aria-pressed', 'false');
    microphone.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    row.append(select);
    controls.append(row, details);
    controls.hidden = true;
    document.getElementById('tab-asistente').querySelector('.panel-header-row').after(controls);
    send.before(microphone);
    form.before(status);

    let mode = 'basic';
    try {
      const saved = localStorage.getItem('lyra_notch_standalone_assistant_mode');
      if (Object.hasOwn(title, saved)) mode = saved;
    } catch { /* Session defaults are enough without storage. */ }
    select.value = mode;
    let busy = false;
    let generation = 0;
    let recognition;
    let listening = false;
    let restart;
    let wakeUntil = 0;
    let wakeTimer;
    let routeAttempt = 0;
    let rapidEnds = 0;
    let lastResult;
    let lastHeardAt = 0;
    let globalVoice;
    let voiceStatus;
    const announce = message => {
      if (voiceStatus) voiceStatus.textContent = message;
      status.textContent = message;
    };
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
    async function classifyVoice(phrase) {
      const attempt = ++routeAttempt;
      const selected = mode;
      if (selected !== 'system' && selected !== 'personal') {
        showVoiceChoices(phrase, '¿Quieres guardar una tarea o hacer una pregunta?');
        return;
      }
      announce('Identificando el comando…');
      let answer;
      try {
        const signal = AbortSignal.timeout(15000);
        answer = await cloudReply((kind, payload) => call(kind, payload, signal), selected, {
          question: 'Clasifica este dictado para la interfaz. Responde únicamente PREGUNTA, ACLARAR o TAREA: seguido por el título. No contestes el dictado. Si pide registrar un pendiente elige TAREA; si pide información o ayuda elige PREGUNTA. Si no es seguro elige ACLARAR. Dictado: ' + JSON.stringify(phrase),
          chatId: crypto.randomUUID(), previousQuestions: 0, history: [], responseStyle: 'brief'
        }, true);
      } catch { /* A manual choice remains available if the model cannot classify. */ }
      if (routeAttempt !== attempt || appState.isSessionLocked || selected !== mode || document.hidden) return;
      const result = /^(PREGUNTA|ACLARAR|TAREA:\s*(.{1,160}))\s*$/i.exec(String(answer || '').trim());
      if (!result || /^ACLARAR/i.test(result[1])) {
        showVoiceChoices(phrase, 'Confirma qué hacer con el dictado.');
      } else if (result[2]) performVoice({ kind: 'task', value: result[2] });
      else performVoice({ kind: 'question', value: phrase });
    }

    const choices = make('div', '', 'v8-voice-choices');
    choices.hidden = true;
    function showVoiceChoices(phrase, message) {
      reactCat('puzzled', 2800);
      announce(message);
      choices.replaceChildren(...[['Tarea', 'task'], ['Pregunta', 'question']].map(([label, kind]) =>
        click(label, () => {
          choices.hidden = true;
          performVoice({ kind, value: phrase.slice(0, kind === 'task' ? 240 : 1200) });
        })
      ), click('Cancelar', () => { choices.hidden = true; announce('Dictado descartado.'); }));
      choices.hidden = false;
    }

    function executeVoice(text, requireWake = true) {
      if (appState.isSessionLocked) return false;
      const intent = voiceIntent(text, requireWake);
      if (!intent) return false;
      routeAttempt++;
      choices.hidden = true;
      clearTimeout(wakeTimer);
      if (intent.kind === 'wake') {
        wakeUntil = Date.now() + 9000;
        announce('Te escucho. Di la tarea o la pregunta.');
        wakeTimer = setTimeout(() => { wakeUntil = 0; announce('Di «Lyra» para empezar otro comando.'); }, 9000);
        return true;
      }
      wakeUntil = 0;
      if (intent.kind === 'ambiguous') { void classifyVoice(intent.value); return true; }
      performVoice(intent);
      return true;
    }

    function performVoice(intent) {
      if (appState.isSessionLocked) return;
      if (intent.kind === 'task') {
        const field = document.getElementById('newTaskInput');
        if (field.value.trim() && field.value.trim() !== intent.value) {
          announce('Ya hay una tarea en edición. Añádela o borra el título antes de dictar otra.');
          return true;
        }
        setNotchLevel(2);
        switchTab('tareas');
        field.value = intent.value;
        field.focus({ preventScroll: true });
        announce(intent.value ? 'Revisa el título y pulsa Añadir.' : 'Escribe o dicta el título de la tarea.');
        return true;
      }
      if (intent.kind === 'command') {
        const action = intent.value;
        if (action === 'start') startPomodoroTimer();
        else if (action === 'pause') {
          stopPomodoroTimer();
          document.getElementById('pomodoroToggleBtn').textContent = 'Reanudar';
        } else {
          setNotchLevel(2);
          switchTab(action);
        }
        announce('Comando ejecutado.');
        return true;
      }
      if (busy || (input.value.trim() && input.value.trim() !== intent.value)) {
        announce('Termina la consulta en curso antes de hacer otra pregunta.');
        return;
      }
      setNotchLevel(2);
      switchTab('asistente');
      input.value = intent.value;
      form.requestSubmit();
      return true;
    }

    function updateVoiceButtons() {
      microphone.setAttribute('aria-pressed', String(listening));
      microphone.setAttribute('aria-label', listening ? 'Detener voz' : 'Hablar');
      microphone.title = listening ? 'Detener voz' : 'Hablar';
      globalVoice?.setAttribute('aria-pressed', String(listening));
      if (globalVoice) globalVoice.textContent = listening ? 'Detener voz' : 'Activar voz';
    }

    function stopListening(message = 'Micrófono apagado.') {
      listening = false;
      routeAttempt++;
      choices.hidden = true;
      clearTimeout(wakeTimer);
      wakeUntil = 0;
      clearTimeout(restart);
      const session = recognition;
      recognition = undefined;
      session?.abort();
      updateVoiceButtons();
      announce(message);
    }

    function listen() {
      if (!listening || document.hidden) return;
      const session = new Recognition();
      const started = Date.now();
      recognition = session;
      session.lang = 'es-PE';
      session.continuous = true;
      session.interimResults = false;
      session.onresult = event => {
        if (recognition !== session || document.hidden) return;
        rapidEnds = 0;
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index];
          if (!result.isFinal || !result[0]?.transcript) continue;
          const text = result[0].transcript.trim();
          const now = Date.now();
          if (lastResult === text.toLowerCase() && now - lastHeardAt < 1800) continue;
          if (executeVoice(text, now >= wakeUntil)) { lastResult = text.toLowerCase(); lastHeardAt = now; }
        }
      };
      session.onerror = event => {
        if (recognition !== session || ['no-speech', 'aborted'].includes(event.error)) return;
        const messages = {
          'not-allowed': 'El navegador bloqueó el micrófono. Habilítalo en los permisos del sitio.',
          'service-not-allowed': 'El navegador bloqueó el servicio de voz. Usa el comando escrito.',
          'audio-capture': 'No se encontró un micrófono disponible.',
          network: 'El servicio de reconocimiento perdió la conexión. Puedes escribir el comando.',
          'language-not-supported': 'El navegador no admite el reconocimiento en español.'
        };
        stopListening(messages[event.error] || 'Se interrumpió la voz. Puedes activarla de nuevo o escribir el comando.');
      };
      session.onend = () => {
        if (recognition !== session) return;
        recognition = undefined;
        if (Date.now() - started < 900) rapidEnds++;
        else rapidEnds = 0;
        if (rapidEnds >= 4) { stopListening('El navegador no mantiene la escucha. Usa el comando escrito o vuelve a activar la voz.'); return; }
        if (listening && !document.hidden) restart = setTimeout(listen, 350 * (rapidEnds + 1));
      };
      try { session.start(); }
      catch { stopListening('No se pudo iniciar el reconocimiento de voz.'); }
    }

    function startListening() {
      listening = true;
      rapidEnds = 0;
      lastResult = undefined;
      updateVoiceButtons();
      announce('Voz activa. Di «Lyra» y tu tarea o pregunta.');
      listen();
    }

    if (!voice) {
      const dock = make('aside', '', 'preview-voice-dock');
      globalVoice = click('Activar voz', () => listening ? stopListening() : startListening());
      globalVoice.disabled = !Recognition;
      globalVoice.setAttribute('aria-pressed', 'false');
      globalVoice.title = Recognition ? 'El navegador puede usar su servicio de voz.' : 'Este navegador no admite reconocimiento de voz.';
      microphone.title = globalVoice.title;
      voiceStatus = make('p', Recognition ? '' : 'Voz no disponible en este navegador.');
      voiceStatus.setAttribute('role', 'status');
      const fallback = make('details', '', 'v8-voice-fallback');
      fallback.append(make('summary', 'Escribir comando'));
      const typed = make('form', '', 'form-row');
      const text = make('input', '', 'lyra-input');
      text.placeholder = 'Lyra, recuérdame repasar';
      text.setAttribute('aria-label', 'Comando escrito');
      text.required = true;
      text.maxLength = 1200;
      const run = make('button', 'Enviar', 'btn-secondary');
      run.type = 'submit';
      typed.append(text, run);
      typed.addEventListener('submit', event => {
        event.preventDefault();
        if (!executeVoice(text.value, false)) return;
        text.value = '';
        fallback.open = false;
      });
      fallback.append(typed);
      dock.append(voiceStatus, choices, fallback, globalVoice);
      document.body.append(dock);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && listening) stopListening('Activa la voz al volver a Lyra.');
        else if (document.hidden) { routeAttempt++; choices.hidden = true; }
      });
    }

    select.addEventListener('change', () => {
      mode = select.value;
      routeAttempt++;
      choices.hidden = true;
      endAiThinking();
      try { localStorage.setItem('lyra_notch_standalone_assistant_mode', mode); } catch { /* Use the current selection. */ }
      renderMode();
    });
    input.maxLength = 1200;
    queueMicrotask(renderMode);
    return {
      executeVoice,
      stopVoice: () => { if (listening) stopListening(); },
      messages: () => mode === 'basic' ? null : chat().messages,
      threadId: () => mode === 'basic' ? null : chat().id,
      restore(thread) {
        generation++;
        mode = thread.mode;
        select.value = mode;
        try { localStorage.setItem('lyra_notch_standalone_assistant_mode', mode); } catch { /* Use the current selection. */ }
        if (mode !== 'basic') chats.set(mode, { id: thread.id, messages: thread.messages.slice(), turns: thread.turns });
        renderMode();
        if (busy) lock(true);
      },
      clear() {
        if (mode === 'basic') return false;
        chats.delete(mode);
        generation++;
        endAiThinking();
        draw();
        return true;
      },
      resetCloud() {
        routeAttempt++;
        choices.hidden = true;
        appState.chatThreads = appState.chatThreads.filter(t => !isAccountThread(t));
        showChatHistoryList(false);
        chats.delete('personal');
        chats.delete('system');
        if (isCloud()) {
          generation++;
          endAiThinking();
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
        beginAiThinking(prompt);
        const request = aiPending;
        let reaction = 'startled';
        void operation(async () => {
          const guardedCall = (kind, data) => {
            if (started !== generation) throw new Error('La sesión del asistente cambió.');
            return call(kind, data);
          };
          const response = selected === 'local' ? await local('chat', payload) : await cloudReply(guardedCall, selected, payload);
          if (started !== generation) return;
          if (typeof response !== 'string' || !response.trim()) throw new Error('El asistente devolvió una respuesta vacía.');
          reaction = aiReactionFor(prompt, response);
          current.messages.push({ role: 'user', text: prompt }, { role: 'ai', text: response });
          current.turns++;
          saveChatThread(selected, current.id, current.messages, current.turns);
          input.value = '';
          draw();
          return '';
        }).finally(() => { if (aiPending === request) endAiThinking(reaction); });
        return true;
      }
    };
  };
})();
