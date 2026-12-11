    // =========================================================================
    // 9. IMPORTACIÓN DE ARCHIVOS, NAVEGACIÓN, PALETA DE COMANDOS Y DRAG & DROP
    // =========================================================================
    let scheduleImportRevision = 0;
    let finishScheduleImport;
    async function processImportedScheduleFile(fileName, fileObj = null, simulatedText = null) {
      const lower = (fileName || '').toLowerCase();
      const isCsvOrTsv = lower.endsWith('.csv') || lower.endsWith('.tsv');
      const isXlsx = lower.endsWith('.xlsx') || lower.endsWith('.xls');
      const banner = document.getElementById('scheduleImportBanner');
      const bannerText = document.getElementById('scheduleImportText');

      if (!isCsvOrTsv && !isXlsx) {
        if (appState.notchLevel === 0) setNotchLevel(1);
        showNotchFeedback(`${fileName} · solo se admiten .xlsx o .csv`, true, { title: 'Formato no admitido', icon: 'urgent' });
        requestCatState('mischief', { lockMs: 2100, forceOverrideSleep: true, customCaption: 'Formato no soportado', nextAfterLock: resolveDefaultRestingState() });
        return;
      }

      setNotchLevel(2);
      switchTab('horario');
      if (banner && bannerText) {
        banner.classList.remove('hidden', 'ok', 'err'); banner.classList.add('ok');
        bannerText.textContent = `Analizando "${fileName}"...`;
      }

      const revision = ++scheduleImportRevision;
      finishScheduleImport?.();
      const finish = lyraCatInteraction.startOperation('Importando horario');
      finishScheduleImport = finish;
      lyraCatInteraction.play('atrapa', { hold: 180 });
      requestCatState('reading', { forceOverrideSleep: true });
      try {
        let matrix = [];
        if (simulatedText !== null) matrix = LyraCore.importer.parseRFC4180Csv(simulatedText);
        else if (fileObj && isCsvOrTsv) matrix = LyraCore.importer.parseRFC4180Csv(await fileObj.text());
        else if (fileObj && isXlsx) matrix = await LyraCore.importer.extractRowsFromXlsxBuffer(await fileObj.arrayBuffer());
        else throw new Error('No se recibió contenido legible del archivo.');

        if (revision !== scheduleImportRevision) return;
        const { schedule, importedCount } = LyraCore.importer.normalizeMatrixToScheduleDays(matrix, fileName);
        appState.schedule = schedule;
        persistAppState();
        renderScheduleContent();
        syncCourseDropdowns();
        syncHoySection();

        if (banner && bannerText) {
          banner.classList.remove('hidden', 'err'); banner.classList.add('ok');
          bannerText.textContent = `Sincronizado "${fileName}": ${importedCount} bloque(s) importados.`;
        }
        showNotchFeedback(`${importedCount} bloques importados en tu semana`, false, { title: 'Horario sincronizado', icon: 'horario' });
        requestCatState('celebrate', { lockMs: 2000, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      } catch (err) {
        if (revision !== scheduleImportRevision) return;
        const errMsg = err && err.message ? err.message : 'Error al procesar el archivo.';
        if (banner && bannerText) {
          banner.classList.remove('hidden', 'ok'); banner.classList.add('err');
          bannerText.textContent = `Error en "${fileName}": ${errMsg}`;
        }
        showNotchFeedback(`${errMsg}`, true, { title: 'No se pudo importar', icon: 'urgent' });
        requestCatState('urgent', { lockMs: 2000, forceOverrideSleep: true, customCaption: 'Archivo inválido', nextAfterLock: resolveDefaultRestingState() });
      } finally {
        finish();
        if (revision === scheduleImportRevision) finishScheduleImport = undefined;
      }
    }

    function downloadTextFile(fileName, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    }

    function switchTab(tabName) {
      if (!document.getElementById(`tab-${tabName}`)) return;
      if (appState.activeTab !== tabName) {
        hideCatContextMenu();
      }
      appState.activeTab = tabName;
      lyraCatInteraction.refreshStatus();
      document.querySelectorAll('#sidebarNav .nav-btn, #compactTabStrip .tab-strip-btn').forEach(btn => {
        const selected = btn.dataset.tab === tabName;
        btn.classList.toggle('active', selected);
        if (selected) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.add('hidden'));
      const targetPanel = document.getElementById(`tab-${tabName}`);
      if (targetPanel) targetPanel.classList.remove('hidden');

      const mainScroller = document.querySelector('.notch-main');
      if (mainScroller) mainScroller.scrollTop = 0;

      if (tabName === 'hoy') syncHoySection();
      if (tabName === 'tareas') renderTasks();
      if (tabName === 'horario') renderScheduleContent();
      if (tabName === 'focus') {
        document.getElementById('focusSettingsScroll').scrollTop = 0;
        syncCourseDropdowns();
        updatePomodoroDisplay();
      }
      if (tabName === 'malla') renderCurriculum();
      if (tabName === 'asistente') renderChatHistory();
      syncNotchSizeClasses();
      window.LyraDesktop?.sectionChanged(tabName);
      window.LyraPreview?.section(tabName);
      wakeRenderLoop();
      renderActiveCatCanvas();
      if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
    }

    function setDragDropOverlayActive(overWindow, overNotch) {
      appState.isDraggingOverWindow = overWindow;
      appState.isDraggingOverNotch = overNotch;
      const notch = document.getElementById('lyraNotch');
      const compactDrop = document.getElementById('viewDragDropCompact');
      const l2Banner = document.getElementById('level2DropBanner');
      const v0 = document.getElementById('viewLevel0');
      const v1 = document.getElementById('viewLevel1');

      if (overWindow || overNotch) {
        clearSleepBridgeTimers();
        if (appState.notchLevel < 2) {
          notch.classList.add('drag-magnetic');
          notch.classList.toggle('drag-hover-active', overNotch);
          v0.classList.add('hidden'); v1.classList.add('hidden');
          compactDrop.classList.remove('hidden');
        } else {
          l2Banner.classList.remove('hidden');
        }
        requestCatState('reading', { forceOverrideSleep: true });
      } else {
        notch.classList.remove('drag-magnetic', 'drag-hover-active');
        compactDrop.classList.add('hidden');
        l2Banner.classList.add('hidden');
        setNotchLevel(appState.notchLevel);
        if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
      }
    }

    function setupDragAndDrop() {
      const sampleCsv = [
        'Codigo,Curso,Dia,Inicio,Fin,Aula',
        'AIA-301,"Inteligencia Artificial Aplicada, Sec. A",Lunes,0.583333,0.666667,Aula C-304',
        'GPT-305,"Gestión de Proyectos TI",Lunes,16:30,18:30,Lab. B-202',
        'IOP-302,"Investigación Operativa",Martes,9:00 am,11:00 am,Aula A-101',
        'AND-308,"Analítica de Datos",Miércoles,14:00,16:00,Aula D-105',
        'VIS-306,"Lab. Visión Computacional",Jueves,16:00,18:00,Lab. IA-01',
        'SEM-310,"Seminario de Innovación ESAN",Viernes,10:00,12:00,Auditorio'
      ].join('\r\n');

      document.querySelectorAll('.desktop-file-item[draggable="true"]').forEach(item => {
        item.addEventListener('dragstart', (e) => {
          appState.simulatedDragFileName = item.dataset.simFile || 'Horario_ESAN_2026_2.csv';
          item.classList.add('is-dragging');
          if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', appState.simulatedDragFileName); }
          setDragDropOverlayActive(true, false);
        });
        item.addEventListener('dragend', () => {
          item.classList.remove('is-dragging');
          appState.simulatedDragFileName = null; appState.windowDragDepth = 0; appState.notchDragDepth = 0;
          setDragDropOverlayActive(false, false);
        });
      });

      window.addEventListener('dragenter', (e) => { e.preventDefault(); appState.windowDragDepth += 1; setDragDropOverlayActive(true, appState.isDraggingOverNotch); });
      window.addEventListener('dragover', (e) => e.preventDefault());
      window.addEventListener('dragleave', () => {
        appState.windowDragDepth = Math.max(0, appState.windowDragDepth - 1);
        if (appState.windowDragDepth === 0) { appState.notchDragDepth = 0; setDragDropOverlayActive(false, false); }
      });
      window.addEventListener('drop', (e) => { e.preventDefault(); appState.windowDragDepth = 0; appState.notchDragDepth = 0; setDragDropOverlayActive(false, false); });

      const notchEl = document.getElementById('lyraNotch');
      notchEl.addEventListener('dragenter', (e) => { e.preventDefault(); e.stopPropagation(); appState.notchDragDepth += 1; setDragDropOverlayActive(true, true); });
      notchEl.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
      notchEl.addEventListener('dragleave', (e) => {
        e.stopPropagation();
        appState.notchDragDepth = Math.max(0, appState.notchDragDepth - 1);
        if (appState.notchDragDepth === 0) setDragDropOverlayActive(appState.isDraggingOverWindow, false);
      });
      notchEl.addEventListener('drop', (e) => {
        e.preventDefault(); e.stopPropagation();
        const simName = appState.simulatedDragFileName;
        appState.simulatedDragFileName = null; appState.windowDragDepth = 0; appState.notchDragDepth = 0;
        setDragDropOverlayActive(false, false);
        if (visibleSchedule().readOnly) return;
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const f = e.dataTransfer.files[0];
          processImportedScheduleFile(f.name, f, null);
          return;
        }
        if (simName) processImportedScheduleFile(simName, null, simName.toLowerCase().endsWith('.csv') ? sampleCsv : null);
      });
    }

    // ---- Paleta de Comandos Rápidos (Ctrl+K / Alt+K) ----
    function getCommandCatalog() {
      return [
        { label: 'Ir a Hoy', hint: 'Alt+1', run: () => switchTab('hoy') },
        { label: 'Ir a Tareas', hint: 'Alt+2', run: () => switchTab('tareas') },
        { label: 'Ir a Mod Focus', hint: 'Alt+3', run: () => switchTab('focus') },
        { label: 'Ir a Horario', hint: 'Alt+4', run: () => switchTab('horario') },
        { label: 'Ir a Malla curricular', hint: 'Alt+5', run: () => switchTab('malla') },
        { label: 'Ir a Asistente IA', hint: 'Alt+6', run: () => switchTab('asistente') },
        { label: 'Ir a Ajustes', hint: 'Alt+7', run: () => switchTab('ajustes') },
        { label: 'Focus rápido: 25 min', hint: 'Pomodoro', run: () => launchFocusWithPreset(25, null) },
        { label: 'Focus meta +25m: 30 min', hint: 'Euforia', run: () => launchFocusWithPreset(30, null) },
        { label: appState.pomodoroRunning ? 'Pausar temporizador Focus' : 'Iniciar temporizador Focus', hint: 'Focus', run: () => (appState.pomodoroRunning ? stopPomodoroTimer() : startPomodoroTimer()) },
        { label: 'Cambiar vista lateral (Completa / Compacta / Solo gato)', hint: 'Layout', run: () => cycleSidebarMode() },
        { label: 'Tamaño Mini (500×320)', hint: 'Escala', run: () => { appState.notchSize = 'mini'; persistAppState(); syncNotchSizeClasses(); } },
        { label: 'Tamaño Equilibrado (820×465)', hint: 'Escala', run: () => { appState.notchSize = 'balanced'; persistAppState(); syncNotchSizeClasses(); } },
        { label: 'Bloquear sesión por privacidad', hint: 'Seguridad', run: () => lockSessionNow() },
        { label: 'Abrir Lab / Pruebas QA', hint: 'QA', run: () => { switchTab('ajustes'); setQaLabOpen(true); } }
      ];
    }

    function openCommandPalette() {
      if (appState.notchLevel < 2) setNotchLevel(2);
      appState.commandPaletteOpen = true;
      appState.cmdSelectedIdx = 0;
      const overlay = document.getElementById('commandPaletteOverlay');
      const input = document.getElementById('commandPaletteInput');
      overlay.classList.remove('hidden');
      input.value = '';
      renderCommandPaletteList('');
      setTimeout(() => input.focus(), 20);
    }

    function closeCommandPalette() {
      appState.commandPaletteOpen = false;
      const overlay = document.getElementById('commandPaletteOverlay');
      if (overlay) overlay.classList.add('hidden');
    }

    function renderCommandPaletteList(query) {
      const list = document.getElementById('commandPaletteList');
      if (!list) return;
      list.replaceChildren();
      const q = (query || '').trim().toLowerCase();
      const items = getCommandCatalog().filter(c => !q || c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
      if (appState.cmdSelectedIdx >= items.length) appState.cmdSelectedIdx = Math.max(0, items.length - 1);

      items.forEach((cmd, idx) => {
        const btn = createEl('button', `cmd-item-btn${idx === appState.cmdSelectedIdx ? ' selected' : ''}`);
        btn.type = 'button';
        btn.append(createEl('span', '', cmd.label), createEl('span', 'kbd-chip', cmd.hint));
        btn.addEventListener('click', () => { closeCommandPalette(); cmd.run(); });
        list.appendChild(btn);
      });
    }

    // ---- Privacidad e Inactividad Real ----
    function setSettingsSwitch(button, active) {
      button.classList.toggle('on', active);
      button.setAttribute('aria-checked', String(active));
    }

    function lockSessionNow(reasonText = 'Tus datos académicos están ocultos y Cat_v2 entró en reposo de 0% CPU.') {
      appState.isSessionLocked = true;
      lyraCatInteraction.settle();
      hideCatContextMenu();
      hideNotchFeedback();
      lyraCatInteraction.refreshStatus();
      document.getElementById('sessionLockedSubtitle').textContent = reasonText;
      document.getElementById('sessionLockedOverlay').classList.remove('hidden');
      appState.sleepStartedAt = Date.now();
      forceCatState('sleep');
    }

    function resetInactivityWatchdog() {
      if (appState.inactivityTimer) { clearTimeout(appState.inactivityTimer); appState.inactivityTimer = null; }
      if (!appState.inactivityMinutes || appState.inactivityMinutes <= 0 || appState.isSessionLocked) return;
      appState.inactivityTimer = setTimeout(() => {
        lockSessionNow(`Sesión oculta tras ${appState.inactivityMinutes} min sin actividad.`);
      }, appState.inactivityMinutes * 60 * 1000);
    }

    function setQaLabOpen(open) {
      appState.qaLabOpen = Boolean(open);
      document.getElementById('qaLabPanel').classList.toggle('hidden', !appState.qaLabOpen);
      document.getElementById('qaLabToggleBtn').setAttribute('aria-expanded', appState.qaLabOpen ? 'true' : 'false');
      if (appState.activeTab === 'ajustes' && appState.notchLevel === 2) applyL2Dims();
      document.getElementById('qaLabChevron').textContent = appState.qaLabOpen ? 'Ocultar' : 'Mostrar';
    }

    function hideCatContextMenu() {
      const m = document.getElementById('catContextMenu');
      if (m) m.classList.add('hidden');
      document.getElementById('catTopButton')?.setAttribute('aria-expanded', 'false');
    }

    function syncNetworkStatus() {
      appState.isOffline = navigator.onLine === false;
      const status = document.getElementById('networkStatus');
      const label = appState.isOffline ? 'Sin conexión de red' : 'Conexión de red disponible';
      status.title = label;
      status.setAttribute('aria-label', label);
      document.getElementById('taskbarWifiIcon').setAttribute('stroke', appState.isOffline ? '#71717a' : '#34d399');
    }

    function updateWindowsClock() {
      const now = new Date();
      window.LyraPreview?.updateClock(now, LyraCore.schedule.computeNextClassStatus(visibleSchedule(), getCurrentReferenceTime()));
      if (refreshFocusDay(now)) updatePomodoroDisplay();
      const timePart = now.toLocaleTimeString(LyraLanguage.locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
      const dayPart = now.toLocaleDateString(LyraLanguage.locale(), { weekday: 'short', day: 'numeric', month: 'short' });
      const datePart = now.toLocaleDateString(LyraLanguage.locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
      const fullDatePart = now.toLocaleDateString(LyraLanguage.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
      document.getElementById('winClockTime').textContent = `${dayPart} ${timePart}`;
      document.getElementById('winClockDate').textContent = datePart;
      const sub = document.getElementById('hoyDateSubtitle');
      if (sub) sub.textContent = `${fullDatePart.charAt(0).toUpperCase() + fullDatePart.slice(1)}`;
      syncHoySection();
    }

    // =========================================================================
    // 10. EVENTOS E INICIALIZACIÓN
    // =========================================================================
    function bindAllEvents() {
      const notch = document.getElementById('lyraNotch');
      // Inactividad watchdog
      ['mousemove', 'keydown', 'mousedown', 'wheel'].forEach(ev => document.addEventListener(ev, resetInactivityWatchdog, { passive: true }));

      notch.addEventListener('mouseenter', () => {
        if (appState.hoverLeaveTimer) { clearTimeout(appState.hoverLeaveTimer); appState.hoverLeaveTimer = null; }
        if (window.lyraNativeHost || window.LyraPreview || appState.isPinned) return;
        if (!appState.showCatComments && appState.notchLevel === 0 && !appState.isDraggingOverWindow) { notch.classList.add('peek'); return; }
        if (appState.notchLevel === 0 && !appState.isDraggingOverWindow && !appState.hoverEnterTimer) {
          appState.hoverEnterTimer = setTimeout(() => {
            appState.hoverEnterTimer = null;
            if (appState.notchLevel === 0 && !appState.isDraggingOverWindow && !appState.isPinned
                && !document.getElementById('btnPinFromLevel0').matches(':hover')) setNotchLevel(1);
          }, 90);
        }
      });

      notch.addEventListener('mouseleave', () => {
        if (window.lyraNativeHost || window.LyraPreview) return;
        notch.classList.remove('peek');
        if (appState.hoverEnterTimer) { clearTimeout(appState.hoverEnterTimer); appState.hoverEnterTimer = null; }
        if (appState.isPinned || appState.isInputFocused || isTaskBusy() || appState.isDraggingOverWindow || !appState.autoCollapse) return;
        appState.hoverLeaveTimer = setTimeout(() => {
          if (!appState.isPinned && !appState.isInputFocused && appState.notchLevel > 0) setNotchLevel(0);
        }, 380);
      });

      notch.addEventListener('click', (e) => {
        if (!e.target.closest('#catContextMenu')) hideCatContextMenu();
        if (e.target.closest('button, input, select, a, .malla-node')) return;
        if (appState.notchLevel < 2) setNotchLevel(2);
      });

      document.addEventListener('click', event => {
        if ((appState.isPinned || appState.notchLevel > 0) && !event.composedPath().includes(notch)) dismissNotch();
      }, true);

      notch.addEventListener('keydown', (e) => {
        if (e.target !== notch) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNotchLevel(appState.notchLevel === 2 ? 0 : 2); }
      });

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey || e.altKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          if (appState.commandPaletteOpen) closeCommandPalette();
          else openCommandPalette();
          return;
        }
        if (e.altKey && (e.key === 'l' || e.key === 'L')) {
          e.preventDefault();
          setNotchLevel(appState.notchLevel === 2 ? 0 : 2);
          return;
        }
        if (e.altKey && ['1', '2', '3', '4', '5', '6', '7'].includes(e.key)) {
          e.preventDefault();
          const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'ajustes'];
          if (appState.notchLevel < 2) setNotchLevel(2);
          switchTab(tabs[Number(e.key) - 1]);
          return;
        }
        if (e.key === 'Escape') {
          if (appState.commandPaletteOpen) { e.preventDefault(); closeCommandPalette(); return; }
          if (!document.getElementById('catContextMenu').classList.contains('hidden')) {
            const returnToCat = document.getElementById('catTopButton').getAttribute('aria-expanded') === 'true';
            hideCatContextMenu();
            if (returnToCat) document.getElementById('catTopButton').focus({ preventScroll: true });
            return;
          }
          if (window.LyraQuickSettings?.closeToolPanel?.(true)) { e.preventDefault(); return; }
          if (appState.notchLevel > 0 || appState.isPinned) {
            e.preventDefault();
            dismissNotch();
          }
        }
      });

      // Nivel 1 acciones rápidas
      document.getElementById('btnLevel1QuickFocus').addEventListener('click', (e) => {
        e.stopPropagation();
        if (appState.pomodoroRunning) stopPomodoroTimer();
        else startPomodoroTimer();
      });
      notchPinIds.forEach(id => document.getElementById(id).addEventListener('click', pressNotchPin));

      const catTop = document.getElementById('catTopButton');
      window.addEventListener('lyra-focus-style', () => { wakeRenderLoop(); renderActiveCatCanvas(); });
      catTop.addEventListener('click', event => {
        event.stopPropagation();
        if (appState.isSessionLocked) return;
        const menu = document.getElementById('catContextMenu');
        if (appState.notchLevel < 2) { setNotchLevel(2); return; }
        if (!menu.classList.contains('hidden')) { hideCatContextMenu(); return; }
        lyraCatPlacement.openMenu(catTop);
      });
      document.addEventListener('visibilitychange', () => { if (document.hidden) lyraCatInteraction.settle(); });

      // Topbar controles
      document.getElementById('btnCommandPalette').addEventListener('click', (e) => { e.stopPropagation(); openCommandPalette(); });
      document.getElementById('btnSidebarMode').addEventListener('click', (e) => { e.stopPropagation(); cycleSidebarMode(); });
      document.getElementById('btnQuickLock').addEventListener('click', (e) => { e.stopPropagation(); lockSessionNow(); });
      document.getElementById('btnCollapseNotch').addEventListener('click', (e) => { e.stopPropagation(); dismissNotch(); });

      // Notificación botón acción (Deshacer / Marcar hecha)
      document.getElementById('noticeActionBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof appState.noticeActionCallback === 'function') appState.noticeActionCallback();
      });

      // Paleta de comandos eventos
      const cmdOverlay = document.getElementById('commandPaletteOverlay');
      const cmdInput = document.getElementById('commandPaletteInput');
      cmdOverlay.addEventListener('click', (e) => { if (e.target === cmdOverlay) closeCommandPalette(); });
      cmdInput.addEventListener('input', () => { appState.cmdSelectedIdx = 0; renderCommandPaletteList(cmdInput.value); });
      cmdInput.addEventListener('keydown', (e) => {
        const items = document.querySelectorAll('#commandPaletteList .cmd-item-btn');
        if (e.key === 'ArrowDown' && items.length) {
          e.preventDefault(); appState.cmdSelectedIdx = (appState.cmdSelectedIdx + 1) % items.length;
          renderCommandPaletteList(cmdInput.value);
        } else if (e.key === 'ArrowUp' && items.length) {
          e.preventDefault(); appState.cmdSelectedIdx = (appState.cmdSelectedIdx - 1 + items.length) % items.length;
          renderCommandPaletteList(cmdInput.value);
        } else if (e.key === 'Enter' && items[appState.cmdSelectedIdx]) {
          e.preventDefault(); items[appState.cmdSelectedIdx].click();
        }
      });

      // Lateral: scroll suave con actualización de máscara y navegación directa
      document.getElementById('toggleOptionsBarBtn').addEventListener('click', () => {
        appState.optionsBarExpanded = !appState.optionsBarExpanded;
        applyL2Dims(true);
        persistAppState();
      });
      const sidebarNav = document.getElementById('sidebarNav');
      sidebarNav.addEventListener('scroll', updateSidebarScrollMasks, { passive: true });
      sidebarNav.addEventListener('click', (e) => {
        const btn = e.target.closest('.nav-btn');
        if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
      });
      document.getElementById('compactTabStrip').addEventListener('click', (e) => {
        const btn = e.target.closest('.tab-strip-btn');
        if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
      });

      // Interacción directa con Cat_v2 (hover purr, shake dizzy, click wake/celebrate, dblclick cozy, contextmenu)
      const bumpBond = () => {
        appState.catBondCount += 1;
        const chip = document.getElementById('catBondChip');
        if (chip) {
          chip.replaceChildren(lyraGlyph('heart'), String(appState.catBondCount));
          chip.classList.add('show');
          clearTimeout(chip._hideTimer);
          chip._hideTimer = setTimeout(() => chip.classList.remove('show'), 1800);
        }
        persistAppState();
      };

      const mainCatSlot = catTop;
      mainCatSlot.addEventListener('mouseenter', () => {
        appState.isPettingCat = true;
        wakeRenderLoop();
        applyStateVisualBadges(animMachine.currentState);
      });
      mainCatSlot.addEventListener('mouseleave', () => {
        appState.isPettingCat = false; appState.shakeLastX = null; appState.shakeDirectionChanges = 0;
        applyStateVisualBadges(animMachine.currentState);
      });
      mainCatSlot.addEventListener('mousemove', (e) => {
        if (appState.shakeLastX !== null) {
          const dx = e.clientX - appState.shakeLastX;
          if (Math.abs(dx) > 4) {
            const dir = dx > 0 ? 1 : -1;
            if (appState.shakeLastDir !== 0 && dir !== appState.shakeLastDir) {
              appState.shakeDirectionChanges += 1;
              if (appState.shakeResetTimer) clearTimeout(appState.shakeResetTimer);
              appState.shakeResetTimer = setTimeout(() => { appState.shakeDirectionChanges = 0; appState.shakeLastDir = 0; }, 480);
              if (appState.shakeDirectionChanges >= 4 && animMachine.lockUntil === 0) {
                appState.shakeDirectionChanges = 0; appState.shakeLastDir = 0;
                requestCatState('dizzy', { lockMs: 1700, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
              }
            }
            appState.shakeLastDir = dir;
          }
        }
        appState.shakeLastX = e.clientX;
      });
      mainCatSlot.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (appState.notchLevel !== 2 || appState.isSessionLocked) return;
        hideCatContextMenu();
        bumpBond();
        requestCatState('cozy', { lockMs: 2800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      });
      mainCatSlot.addEventListener('contextmenu', e => {
        e.preventDefault(); e.stopPropagation();
        if (appState.notchLevel === 2 && !appState.isSessionLocked) lyraCatPlacement.openMenu(catTop);
      });

      document.getElementById('catContextMenu').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat-cmd]');
        if (!btn) return;
        const fromTop = catTop.getAttribute('aria-expanded') === 'true';
        hideCatContextMenu();
        if (fromTop) catTop.focus({ preventScroll: true });
        if (appState.isSessionLocked) return;
        const cmd = btn.dataset.catCmd;
        if (cmd === 'preview') { lyraCatInteraction.play(btn.dataset.catPreview, { priority: 2 }); return; }
        if (cmd === 'read') { lyraCatInteraction.readView(); return; }
        if (cmd === 'curious') { lyraCatInteraction.play('curioso', { priority: 2 }); return; }
        if (cmd === 'pet') { bumpBond(); lyraCatInteraction.play('colmillos', { priority: 2 }); requestCatState('calm_wake', { lockMs: 1600, forceOverrideSleep: true, customCaption: 'Ronroneando feliz ~', nextAfterLock: resolveDefaultRestingState() }); }
        else if (cmd === 'cozy') requestCatState('cozy', { lockMs: 2800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        else if (cmd === 'sleep') { appState.sleepStartedAt = Date.now(); requestCatState('sleep', { forceOverrideSleep: true }); }
        else if (cmd === 'focus25') launchFocusWithPreset(25, null);
        else if (cmd === 'sidebar') cycleSidebarMode();
      });

      // Nivel 0/1 clic en mini gato
      document.getElementById('catCanvasMiniSlot').addEventListener('click', (e) => {
        if (animMachine.currentState === 'sleep') { e.stopPropagation(); handleWakeUpOnNotchOpen(); }
      });
      document.getElementById('catCanvasHoverSlot').addEventListener('mouseenter', () => {
        appState.isPettingCat = true; wakeRenderLoop(); applyStateVisualBadges(animMachine.currentState);
      });
      document.getElementById('catCanvasHoverSlot').addEventListener('mouseleave', () => {
        appState.isPettingCat = false; applyStateVisualBadges(animMachine.currentState);
      });

      // HOY
      document.getElementById('cardHoyFocus').addEventListener('click', () => switchTab('focus'));
      document.getElementById('cardHoyPending').addEventListener('click', () => switchTab('tareas'));
      document.getElementById('cardHoyNextClass').addEventListener('click', () => switchTab('horario'));
      document.getElementById('cardHoyNextTask').addEventListener('click', (e) => {
        if (e.target.closest('#btnHoyFocusNextTask')) return;
        switchTab('tareas');
      });
      document.getElementById('btnHoyFocusNextTask').addEventListener('click', (e) => {
        e.stopPropagation();
        const t = LyraCore.tasks.getNextPriorityDeadlineTask(appState.tasks);
        if (t) launchFocusWithPreset(30, t.id);
      });
      document.getElementById('btnHoyStartGapFocus').addEventListener('click', () => launchFocusWithPreset(30, null));

      // TAREAS
      const newTaskInput = document.getElementById('newTaskInput');
      const newTaskPriority = document.getElementById('newTaskPriority');
      const newTaskDeadline = document.getElementById('newTaskDeadline');
      const newTaskCourse = document.getElementById('newTaskCourse');

      [newTaskInput, newTaskPriority, newTaskDeadline, newTaskCourse].forEach(el => {
        el.addEventListener('focus', () => { appState.isInputFocused = true; if (animMachine.lockUntil === 0) requestCatState('thinking', { forceOverrideSleep: true }); });
        el.addEventListener('blur', () => { appState.isInputFocused = false; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState()); });
      });

      const addTaskFromForm = (e) => {
        e.preventDefault();
        const title = newTaskInput.value.trim();
        if (!title) { newTaskInput.focus(); return; }
        appState.tasks.unshift({
          id: Date.now(), title, priority: newTaskPriority.value || 'media',
          deadline: newTaskDeadline.value || '', courseCode: newTaskCourse.value || '', done: false, focusMinutesSpent: 0
        });
        persistAppState();
        newTaskInput.value = ''; newTaskDeadline.value = '';
        // Si el filtro o la búsqueda ocultan la tarea nueva, volver a Pendientes
        const added = appState.tasks[0];
        const shown = LyraCore.tasks.filterAndSortTasks(appState.tasks, { filter: appState.taskFilter, search: appState.taskSearch, sortBy: appState.taskSort, refCtx: getCurrentReferenceTime() });
        if (!shown.includes(added)) {
          appState.taskFilter = 'pending'; appState.taskSearch = '';
          document.getElementById('taskSearchInput').value = '';
        }
        renderTasks();
        document.querySelector(`#taskList [data-task-id="${added.id}"]`)?.closest('.task-item-row').scrollIntoView({ block: 'nearest' });
        requestCatState('celebrate', { lockMs: 1650, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      };
      document.getElementById('addTaskForm').addEventListener('submit', addTaskFromForm);
      document.getElementById('btnAddTask').addEventListener('click', addTaskFromForm);
      newTaskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) addTaskFromForm(e); });

      // Edición con teclado: Enter guarda, Esc cancela (sin cerrar el notch)
      document.getElementById('taskList').addEventListener('keydown', (e) => {
        if (!e.target.matches('[data-edit-title], [data-edit-prio], [data-edit-course], [data-edit-deadline]')) return;
        const action = e.key === 'Enter' ? 'save-edit-task' : e.key === 'Escape' ? 'cancel-edit-task' : '';
        if (!action) return;
        e.preventDefault(); e.stopPropagation();
        e.target.closest('.task-item-row').querySelector(`[data-action="${action}"]`).click();
      });

      document.getElementById('taskFilterGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn');
        if (!b || !b.dataset.tfilter) return;
        appState.taskFilter = b.dataset.tfilter;
        renderTasks();
      });
      document.getElementById('taskSearchInput').addEventListener('input', (e) => { appState.taskSearch = e.target.value; renderTasks(); });
      document.getElementById('taskSortSelect').addEventListener('change', (e) => { appState.taskSort = e.target.value; renderTasks(); });
      document.getElementById('btnClearDoneTasks').addEventListener('click', () => {
        appState.tasks = appState.tasks.filter(t => !t.done);
        persistAppState(); renderTasks();
      });

      document.getElementById('taskList').addEventListener('click', (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        const id = Number(actionEl.dataset.taskId);
        const action = actionEl.dataset.action;
        const item = appState.tasks.find(t => t.id === id);

        if (action === 'toggle-task' && item) {
          item.done = !item.done;
          persistAppState(); renderTasks();
          if (item.done) {
            lyraCatInteraction.play('tacha');
            requestCatState('celebrate', { lockMs: 1850, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
          }
        } else if (action === 'edit-task' && item) {
          appState.editingTaskId = item.id;
          renderTasks();
        } else if (action === 'cancel-edit-task') {
          appState.editingTaskId = null;
          renderTasks();
        } else if (action === 'save-edit-task' && item) {
          const row = actionEl.closest('.task-item-row');
          const tVal = row.querySelector('[data-edit-title]').value.trim();
          if (tVal) item.title = tVal;
          item.priority = row.querySelector('[data-edit-prio]').value;
          item.deadline = row.querySelector('[data-edit-deadline]').value;
          item.courseCode = row.querySelector('[data-edit-course]').value;
          appState.editingTaskId = null;
          persistAppState(); renderTasks();
        } else if (action === 'focus-task' && item) {
          appState.focusTargetTaskId = item.id;
          persistAppState();
          switchTab('focus');
          showNotchFeedback(`Objetivo Focus: "${item.title}"`, false, { title: 'Tarea vinculada', icon: 'target' });
        } else if (action === 'delete-task' && item) {
          const backupIdx = appState.tasks.findIndex(t => t.id === id);
          const removed = { ...item };
          appState.tasks = appState.tasks.filter(t => t.id !== id);
          persistAppState(); renderTasks();
          showNotchFeedback(`"${removed.title}" eliminada`, false, {
            title: 'Tarea eliminada', icon: 'delete', actionLabel: 'Deshacer',
            onAction: () => {
              appState.tasks.splice(Math.min(backupIdx, appState.tasks.length), 0, removed);
              persistAppState(); renderTasks(); hideNotchFeedback();
              lyraCatInteraction.play('deshace');
            }
          });
        }
      });

      // MOD FOCUS
      document.getElementById('focusTargetTaskSelect').addEventListener('change', (e) => {
        appState.focusTargetTaskId = e.target.value ? Number(e.target.value) : null;
        persistAppState();
      });
      document.getElementById('focusDailyGoalBtn').addEventListener('click', () => {
        const hidden = document.getElementById('dailyGoalEditorRow').classList.toggle('hidden');
        if (!hidden) document.getElementById('focusSettingsScroll').scrollTop = 0;
      });
      document.getElementById('dailyGoalPresetsGroup').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goal-min]');
        if (!b) return;
        appState.dailyGoalMinutes = Number(b.dataset.goalMin);
        persistAppState(); updatePomodoroDisplay(); syncHoySection();
        document.getElementById('dailyGoalEditorRow').classList.add('hidden');
      });
      document.getElementById('focusSoundToggleBtn').addEventListener('click', () => {
        appState.focusSoundEnabled = !appState.focusSoundEnabled;
        document.getElementById('focusSoundSettingBtn').classList.toggle('on', appState.focusSoundEnabled);
        persistAppState(); updatePomodoroDisplay();
      });

      document.getElementById('studyPresetsRow').addEventListener('click', (e) => {
        const chip = e.target.closest('.focus-preset-chip');
        if (chip && chip.dataset.studyMin) applyCustomFocusConfig({ studyMinutes: Number(chip.dataset.studyMin) });
      });
      const customStudyInput = document.getElementById('customStudyMinutesInput');
      customStudyInput.addEventListener('focus', () => { appState.isInputFocused = true; });
      customStudyInput.addEventListener('blur', () => { appState.isInputFocused = false; });
      customStudyInput.addEventListener('change', () => {
        const val = Number(customStudyInput.value);
        if (Number.isFinite(val) && val >= 1) applyCustomFocusConfig({ studyMinutes: val });
        else customStudyInput.value = String(appState.focusStudyMinutes);
      });

      document.getElementById('breakOptionalToggleBtn').addEventListener('click', () => applyCustomFocusConfig({ breakEnabled: !appState.focusBreakEnabled }));
      document.getElementById('breakPresetsRow').addEventListener('click', (e) => {
        const chip = e.target.closest('.focus-preset-chip');
        if (chip && chip.dataset.breakMin && appState.focusBreakEnabled) applyCustomFocusConfig({ breakMinutes: Number(chip.dataset.breakMin) });
      });
      const customBreakInput = document.getElementById('customBreakMinutesInput');
      customBreakInput.addEventListener('focus', () => { appState.isInputFocused = true; });
      customBreakInput.addEventListener('blur', () => { appState.isInputFocused = false; });
      customBreakInput.addEventListener('change', () => {
        const val = Number(customBreakInput.value);
        if (Number.isFinite(val) && val >= 1) applyCustomFocusConfig({ breakMinutes: val });
        else customBreakInput.value = String(appState.focusBreakMinutes);
      });

      document.getElementById('pomodoroToggleBtn').addEventListener('click', () => {
        if (appState.pomodoroRunning) { stopPomodoroTimer(); document.getElementById('pomodoroToggleBtn').textContent = 'Reanudar'; setFocusProactiveAlert('Temporizador en pausa', false); }
        else startPomodoroTimer();
      });
      document.getElementById('pomodoroAdd5Btn').addEventListener('click', () => {
        appState.focusPhaseTotalSeconds += 300;
        appState.focusPhaseRemainingSeconds += 300;
        updatePomodoroDisplay();
        showNotchFeedback('+5 minutos añadidos a la fase actual', false, { title: 'Mod Focus extendido', icon: 'focus' });
      });
      document.getElementById('pomodoroSkipBreakBtn').addEventListener('click', () => { if (appState.focusPhase === 'break_mid') advanceFocusPhaseOrComplete(); });
      document.getElementById('pomodoroResetBtn').addEventListener('click', () => {
        const elapsed = appState.focusPhaseTotalSeconds - appState.focusPhaseRemainingSeconds;
        if (elapsed > 10 && !appState.focusResetConfirmArmed) {
          appState.focusResetConfirmArmed = true;
          document.getElementById('pomodoroResetBtn').textContent = '¿Seguro?';
          setTimeout(() => {
            if (appState.focusResetConfirmArmed) {
              appState.focusResetConfirmArmed = false;
              document.getElementById('pomodoroResetBtn').textContent = 'Reiniciar';
            }
          }, 3000);
          return;
        }
        resetFocusCycleToStart(true);
        if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
      });
      document.getElementById('btnFocusConfigToggle').addEventListener('click', () => {
        appState.focusConfigCollapsed = !isFocusConfigCollapsed();
        syncFocusConfigCollapsedUI();
        document.getElementById('focusSettingsScroll').scrollTop = 0;
        applyL2Dims();
        persistAppState();
      });

      // HORARIO
      document.getElementById('scheduleViewSwitcher').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !btn.dataset.sview) return;
        appState.scheduleView = btn.dataset.sview;
        document.querySelectorAll('#scheduleViewSwitcher .seg-btn').forEach(b => {
        const selected = b.dataset.sview === appState.scheduleView;
        b.classList.toggle('active', selected); b.setAttribute('aria-pressed', String(selected));
      });
        const labelsMap = { day: 'Día', week: 'Semana', month: 'Mes' };
        const subsMap = { day: 'Vista del día y huecos libres', week: 'Semana completa (clic en bloque para editar)', month: 'Calendario real con clases y entregas' };
        document.getElementById('scheduleModeTag').textContent = labelsMap[appState.scheduleView];
        document.getElementById('scheduleSubtitle').textContent = subsMap[appState.scheduleView];
        syncNotchSizeClasses();
        renderScheduleContent();
      });
      document.getElementById('scheduleDayPicker').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sday]');
        if (!btn) return;
        appState.selectedScheduleDay = btn.dataset.sday;
        renderScheduleContent();
      });
      document.getElementById('btnScheduleTodayDay').addEventListener('click', () => {
        appState.selectedScheduleDay = getCurrentReferenceTime().dayKey;
        renderScheduleContent();
      });
      document.getElementById('shFocus').addEventListener('click', () => { if (heroInfo?.focusMin) launchFocusWithPreset(heroInfo.focusMin, null); });
      document.getElementById('shGo').addEventListener('click', () => {
        if (!heroInfo?.dayKey) return;
        appState.selectedScheduleDay = heroInfo.dayKey;
        renderScheduleContent();
      });
      document.getElementById('btnPrevMonth').addEventListener('click', () => {
        appState.calendarMonth -= 1;
        if (appState.calendarMonth < 0) { appState.calendarMonth = 11; appState.calendarYear -= 1; }
        renderScheduleContent();
      });
      document.getElementById('btnNextMonth').addEventListener('click', () => {
        appState.calendarMonth += 1;
        if (appState.calendarMonth > 11) { appState.calendarMonth = 0; appState.calendarYear += 1; }
        renderScheduleContent();
      });
      document.getElementById('btnResetCurrentMonth').addEventListener('click', () => {
        const now = new Date();
        appState.calendarYear = now.getFullYear(); appState.calendarMonth = now.getMonth();
        appState.selectedCalendarDateISO = LyraCore.time.toLocalDateISO(now);
        renderScheduleContent();
      });

      document.getElementById('btnToggleAddClassForm').addEventListener('click', () => {
        const box = document.getElementById('manualAddClassBox');
        if (box.classList.contains('hidden')) openManualClassForm(null, appState.selectedScheduleDay, null);
        else box.classList.add('hidden');
      });
      document.getElementById('btnCancelManualClass').addEventListener('click', () => {
        appState.editingClassRef = null;
        document.getElementById('manualAddClassBox').classList.add('hidden');
      });
      document.getElementById('btnSaveManualClass').addEventListener('click', () => {
        const name = document.getElementById('manualClassName').value.trim();
        const code = document.getElementById('manualClassCode').value.trim() || 'CUR-100';
        const room = document.getElementById('manualClassRoom').value.trim();
        const dayKey = document.getElementById('manualClassDay').value;
        const start = document.getElementById('manualClassStart').value;
        const end = document.getElementById('manualClassEnd').value;
        const sMin = LyraCore.time.parseHHMMToMinutes(start), eMin = LyraCore.time.parseHHMMToMinutes(end);
        if (!name || sMin === null || eMin === null || eMin <= sMin) {
          showNotchFeedback('Ingresa nombre y hora de fin mayor a inicio', true, { title: 'Datos de clase inválidos', icon: 'urgent' });
          return;
        }
        if (appState.editingClassRef) {
          const oldList = LyraCore.schedule.getClassesForDay(appState.schedule, appState.editingClassRef.dayKey);
          const targetObj = oldList[appState.editingClassRef.index];
          if (targetObj) {
            const arr = appState.schedule.days[appState.editingClassRef.dayKey];
            const rawIdx = arr.indexOf(targetObj);
            if (rawIdx !== -1) arr.splice(rawIdx, 1);
          }
        }
        if (!appState.schedule.days[dayKey]) appState.schedule.days[dayKey] = [];
        const savedClass = { code, name, start, end, room };
        appState.schedule.days[dayKey].push(savedClass);
        appState.schedule.days[dayKey].sort((a, b) => (LyraCore.time.parseHHMMToMinutes(a.start) || 0) - (LyraCore.time.parseHHMMToMinutes(b.start) || 0));
        appState.editingClassRef = null;
        appState.selectedScheduleDay = dayKey;
        document.getElementById('manualAddClassBox').classList.add('hidden');
        persistAppState(); renderScheduleContent(); syncCourseDropdowns(); syncHoySection();
        showNotchFeedback(`${name} guardada en ${DAY_FULL_NAMES[dayKey]}`, false, { title: 'Horario actualizado', icon: 'horario' });
        const overlaps = appState.schedule.days[dayKey].some(other => other !== savedClass &&
          sMin < LyraCore.time.parseHHMMToMinutes(other.end) && eMin > LyraCore.time.parseHHMMToMinutes(other.start));
        if (overlaps) lyraCatInteraction.play('cruce', { priority: 2, hold: 180 });
      });
      document.getElementById('btnDeleteManualClass').addEventListener('click', () => {
        if (!appState.editingClassRef) return;
        const { dayKey, index } = appState.editingClassRef;
        const sorted = LyraCore.schedule.getClassesForDay(appState.schedule, dayKey);
        const target = sorted[index];
        if (target) {
          const arr = appState.schedule.days[dayKey];
          const rawIdx = arr.indexOf(target);
          if (rawIdx !== -1) arr.splice(rawIdx, 1);
        }
        appState.editingClassRef = null;
        document.getElementById('manualAddClassBox').classList.add('hidden');
        persistAppState(); renderScheduleContent(); syncHoySection();
      });

      document.getElementById('btnExportCsvSchedule').addEventListener('click', () => {
        const csv = LyraCore.importer.exportScheduleToCsv(appState.schedule);
        downloadTextFile('Horario_Lyra_Export.csv', csv, 'text/csv;charset=utf-8;');
        showNotchFeedback('Horario exportado en formato CSV', false, { title: 'Exportación lista', icon: 'download' });
      });

      const fileInput = document.getElementById('excelFileInput');
      document.getElementById('btnTriggerExcelPicker').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) { processImportedScheduleFile(e.target.files[0].name, e.target.files[0], null); e.target.value = ''; }
      });

      // MALLA CURRICULAR
      let curriculumWrite = 0;
      const curriculumInput = document.getElementById('lyraCurriculumFile');
      const curriculumNotice = document.getElementById('lyraCurriculumNotice');
      document.getElementById('btnImportLyraCurriculum').addEventListener('click', () => curriculumInput.click());
      curriculumInput.addEventListener('change', async () => {
        const file = curriculumInput.files[0];
        if (!file) return;
        const request = ++curriculumWrite;
        curriculumInput.value = '';
        try {
          if (file.size > portalCurriculum.MAX_SOURCE * 4) throw new Error('El archivo Markdown es demasiado grande.');
          const rows = readPortalCurriculum(await file.text());
          if (request !== curriculumWrite) return;
          appState.importedCurriculum = { name: file.name, rows };
          persistAppState();
          renderCurriculum();
          curriculumNotice.textContent = 'Malla importada en este dispositivo.';
          curriculumNotice.classList.remove('error');
        } catch (err) {
          if (request !== curriculumWrite) return;
          curriculumNotice.textContent = err.message;
          curriculumNotice.classList.add('error');
        }
      });
      document.getElementById('btnRestoreDemoCurriculum').addEventListener('click', () => {
        curriculumWrite++;
        appState.importedCurriculum = null;
        curriculumNotice.textContent = '';
        curriculumNotice.classList.remove('error');
        persistAppState();
        renderCurriculum();
      });
      document.getElementById('mallaFilterGroup').addEventListener('click', (e) => {
        const b = e.target.closest('[data-mfilter]');
        if (!b) return;
        appState.curriculumFilter = b.dataset.mfilter;
        renderCurriculumGraph();
      });
      document.getElementById('mallaInspectorActions').addEventListener('click', (e) => {
        const stBtn = e.target.closest('[data-set-status]');
        if (!stBtn || !appState.selectedCourseCode) return;
        appState.curriculumStatuses[appState.selectedCourseCode] = stBtn.dataset.setStatus;
        persistAppState();
        renderCurriculum();
        if (stBtn.dataset.setStatus === 'approved') {
          requestCatState('celebrate', { lockMs: 1600, forceOverrideSleep: true, customCaption: `¡${appState.selectedCourseCode} aprobado!`, nextAfterLock: resolveDefaultRestingState() });
        }
      });
      document.getElementById('btnMallaCreateTask').addEventListener('click', () => {
        if (!appState.selectedCourseCode) return;
        const c = DEFAULT_CURRICULUM.find(x => x.code === appState.selectedCourseCode);
        if (!c) return;
        appState.tasks.unshift({ id: Date.now(), title: `Estudiar ${c.name}`, priority: 'media', deadline: '', courseCode: c.code, done: false, focusMinutesSpent: 0 });
        persistAppState(); renderTasks();
        showNotchFeedback(`Tarea de ${c.code} añadida`, false, { title: 'Malla → Tareas', icon: 'check' });
      });
      document.getElementById('curriculumGraph').addEventListener('mouseleave', () => {
        if (!appState.importedCurriculum) document.getElementById('mallaNodeInsight').textContent = 'Plan de ejemplo · Ingeniería en Inteligencia Artificial';
        appState.overrideGazeX = null; appState.overrideGazeY = null;
      });

      // ASISTENTE IA
      const assistantInput = document.getElementById('assistantInput');
      assistantInput.addEventListener('focus', () => { appState.isInputFocused = true; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState(), { forceOverrideSleep: true }); });
      assistantInput.addEventListener('blur', () => { appState.isInputFocused = false; if (animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState()); });

      const sendAdvisorPrompt = (promptText) => {
        const clean = (promptText || '').trim();
        if (!clean || aiPending) return;
        appState.chatHistory.push({ role: 'user', text: clean });
        saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
        assistantInput.value = '';
        beginAiThinking();
        const request = aiPending;

        setTimeout(() => {
          if (aiPending !== request) return;
          const snapshot = {
            isOffline: appState.isOffline,
            refCtx: getCurrentReferenceTime(),
            tasks: appState.tasks,
            schedule: visibleSchedule(),
            importedCurriculum: Boolean(appState.importedCurriculum),
            curriculum: LyraCore.curriculum.computeCurriculumState(DEFAULT_CURRICULUM, appState.curriculumStatuses),
            focus: { dailyStudiedMinutes: appState.dailyStudiedMinutes, dailyGoalMinutes: appState.dailyGoalMinutes }
          };
          const payload = aiSmallTalk(clean) || LyraCore.advisor.computeStudyAdvisorResponse(clean, snapshot);
          const mood = aiReactionFor(clean, payload.text);
          appState.chatHistory.push({ role: 'ai', text: payload.text, actions: payload.actions });
          saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
          endAiThinking(mood);
        }, 1100);
      };

      document.getElementById('assistantForm').addEventListener('submit', (e) => { e.preventDefault(); sendAdvisorPrompt(assistantInput.value); });
      document.getElementById('advisorChipsRow').addEventListener('click', (e) => {
        const btn = e.target.closest('.chip-prompt-btn');
        if (btn && btn.dataset.prompt) sendAdvisorPrompt(btn.dataset.prompt);
      });
      document.getElementById('btnClearChat').addEventListener('click', startNewChat);
      document.getElementById('btnChatHistory').addEventListener('click', () => {
        showChatHistoryList(!document.getElementById('tab-asistente').classList.contains('show-history'));
      });
      document.getElementById('chatMessages').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-advisor-act]');
        if (!btn) return;
        const act = btn.dataset.advisorAct;
        let payload = {};
        try { payload = JSON.parse(btn.dataset.advisorPayload || '{}'); } catch (_) {}
        if (act === 'add-task') {
          appState.tasks.unshift({ id: Date.now(), title: payload.title || 'Tarea sugerida', priority: payload.priority || 'media', deadline: '', courseCode: '', done: false, focusMinutesSpent: 0 });
          persistAppState(); renderTasks();
          showNotchFeedback('Añadida a tu lista de tareas', false, { title: 'Tarea creada', icon: 'check' });
          requestCatState('celebrate', { lockMs: 1500, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
        } else if (act === 'start-focus') {
          launchFocusWithPreset(payload.minutes || 25, payload.taskId || null);
        } else if (act === 'open-tab' && payload.tab) {
          switchTab(payload.tab);
        }
      });

      // AJUSTES Y LAB QA
      document.getElementById('sizePresetsContainer').addEventListener('click', (e) => {
        const btn = e.target.closest('.size-preset-btn');
        if (!btn || !SIZE_PRESETS[btn.dataset.sizepreset]) return;
        appState.notchSize = btn.dataset.sizepreset;
        persistAppState(); syncNotchSizeClasses();
      });
      document.getElementById('sidebarModeGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !SIDEBAR_MODES.includes(btn.dataset.sidebarMode)) return;
        appState.sidebarMode = btn.dataset.sidebarMode;
        syncNotchSizeClasses(); persistAppState();
      });
      document.getElementById('catSizeGroup').addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn || !CAT_SIZES.includes(btn.dataset.catSize)) return;
        appState.catSize = btn.dataset.catSize;
        syncNotchSizeClasses(); persistAppState();
      });

      const catCommentsBtn = document.getElementById('catCommentsToggleBtn');
      setSettingsSwitch(catCommentsBtn, appState.showCatComments);
      syncMinimalMode(true);
      catCommentsBtn.addEventListener('click', () => {
        appState.showCatComments = !appState.showCatComments;
        setSettingsSwitch(catCommentsBtn, appState.showCatComments);
        syncMinimalMode(); applyStateVisualBadges(animMachine.currentState);
        setFocusProactiveAlert(appState.focusAlertCalloutText, appState.focusAlertCalloutSuper);
        persistAppState();
      });

      document.getElementById('sizeModeGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn'); if (!b) return;
        appState.dynamicSize = b.dataset.dyn === '1';
        syncNotchSizeClasses(); persistAppState();
      });

      const autoCollapseBtn = document.getElementById('autoCollapseToggleBtn');
      setSettingsSwitch(autoCollapseBtn, appState.autoCollapse);
      autoCollapseBtn.addEventListener('click', () => { appState.autoCollapse = !appState.autoCollapse; setSettingsSwitch(autoCollapseBtn, appState.autoCollapse); persistAppState(); });

      const reducedMotionBtn = document.getElementById('reducedMotionToggleBtn');
      document.body.classList.toggle('reduced-motion', appState.reducedMotion);
      setSettingsSwitch(reducedMotionBtn, appState.reducedMotion);
      reducedMotionBtn.addEventListener('click', () => {
        appState.reducedMotion = !appState.reducedMotion;
        document.body.classList.toggle('reduced-motion', appState.reducedMotion);
        setSettingsSwitch(reducedMotionBtn, appState.reducedMotion);
        persistAppState(); wakeRenderLoop();
      });

      const focusSoundSetBtn = document.getElementById('focusSoundSettingBtn');
      setSettingsSwitch(focusSoundSetBtn, appState.focusSoundEnabled);
      focusSoundSetBtn.addEventListener('click', () => {
        appState.focusSoundEnabled = !appState.focusSoundEnabled;
        setSettingsSwitch(focusSoundSetBtn, appState.focusSoundEnabled);
        persistAppState(); updatePomodoroDisplay();
      });

      const inactSelect = document.getElementById('inactivityTimeoutSelect');
      inactSelect.value = String(appState.inactivityMinutes);
      inactSelect.addEventListener('change', (e) => {
        appState.inactivityMinutes = Number(e.target.value);
        persistAppState(); resetInactivityWatchdog();
      });

      // Respaldo JSON
      document.getElementById('btnExportJsonBackup').addEventListener('click', () => {
        persistAppState();
        const raw = lyraDemoStorage.getItem(STORAGE_STATE_KEY) || '{}';
        downloadTextFile('Lyra_Campus_Backup.json', raw, 'application/json');
        showNotchFeedback('Respaldo JSON descargado', false, { title: 'Respaldo exportado', icon: 'download' });
      });
      const jsonInput = document.getElementById('jsonBackupInput');
      document.getElementById('btnImportJsonBackup').addEventListener('click', () => jsonInput.click());
      jsonInput.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Respaldo inválido');
          const imported = restoredCurriculum(parsed.importedCurriculum);
          if (parsed.importedCurriculum != null && !imported) throw new Error('Malla inválida');
          if (Array.isArray(parsed.tasks)) appState.tasks = parsed.tasks;
          if (parsed.schedule && parsed.schedule.days) appState.schedule = parsed.schedule;
          if (parsed.curriculumStatuses) appState.curriculumStatuses = parsed.curriculumStatuses;
          if (Object.hasOwn(parsed, 'importedCurriculum')) {
            curriculumWrite++;
            appState.importedCurriculum = imported;
          }
          persistAppState();
          renderTasks(); renderScheduleContent(); renderCurriculum(); syncHoySection();
          showNotchFeedback('Datos restaurados desde JSON', false, { title: 'Respaldo importado', icon: 'check' });
        } catch (_) {
          showNotchFeedback('Archivo JSON inválido', true, { title: 'Error de respaldo', icon: 'urgent' });
        }
        e.target.value = '';
      });

      // Lab QA colapsable
      document.getElementById('qaLabToggleBtn').addEventListener('click', () => setQaLabOpen(!appState.qaLabOpen));
      document.getElementById('ctxModeGroup').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn'); if (!b) return;
        window.lyraSetContext(b.dataset.ctx === 'app');
      });
      document.getElementById('simulatedClockSelect').addEventListener('change', (e) => {
        appState.simulatedClock = e.target.value; syncHoySection(); renderScheduleContent();
      });
      document.getElementById('simulatedDaySelect').addEventListener('change', (e) => {
        appState.simulatedDayKey = e.target.value;
        appState.selectedScheduleDay = getCurrentReferenceTime().dayKey;
        syncHoySection(); renderScheduleContent();
      });
      document.getElementById('focusSpeed1xBtn').addEventListener('click', () => { appState.focusSpeedMultiplier = 1; updatePomodoroDisplay(); });
      document.getElementById('focusSpeed30xBtn').addEventListener('click', () => {
        appState.focusSpeedMultiplier = 30;
        showNotchFeedback('Avisos y descansos acelerados 30x', false, { title: 'Modo Demo 30x', icon: 'focus' });
        updatePomodoroDisplay();
      });
      document.getElementById('btnSim25m').addEventListener('click', () => {
        requestCatState('drowsy', { lockMs: 2400, forceOverrideSleep: true, customCaption: 'Aviso 25m: ¿Sigues ahí?', nextAfterLock: resolveDefaultRestingState() });
      });
      document.getElementById('btnSim30m').addEventListener('click', () => lockSessionNow('Simulación 30m: tus datos académicos se ocultaron por inactividad.'));
      document.getElementById('btnReactivateSession').addEventListener('click', () => {
        appState.isSessionLocked = false; appState.sleepStartedAt = null;
        lyraCatInteraction.refreshStatus();
        document.getElementById('sessionLockedOverlay').classList.add('hidden');
        resetInactivityWatchdog();
        requestCatState('calm_wake', { lockMs: 1800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      });

      document.getElementById('btnResetDemoData').addEventListener('click', () => {
        curriculumWrite++;
        lyraDemoStorage.removeItem(STORAGE_STATE_KEY);
        LEGACY_KEYS.forEach(key => lyraDemoStorage.removeItem(key));
        appState.tasks = createDefaultTasks();
        appState.schedule = createDefaultSchedule();
        appState.curriculumStatuses = createDefaultCurriculumStatuses();
        appState.importedCurriculum = null;
        curriculumNotice.textContent = '';
        curriculumNotice.classList.remove('error');
        appState.notchSize = 'balanced'; appState.sidebarMode = 'auto'; appState.catSize = 'auto';
        appState.focusConfigCollapsed = null; appState.showCatComments = true; appState.ctxApp = false;
        appState.optionsBarExpanded = true;
        appState.dynamicSize = true; appState.autoCollapse = true; appState.focusSoundEnabled = true;
        appState.simulatedClock = 'realtime'; appState.simulatedDayKey = 'realtime';
        appState.dailyStudiedMinutes = 0; appState.dailyGoalMinutes = 60; appState.completedSessions = 0; appState.focusHistory = [];
        appState.focusDay = LyraCore.time.toLocalDateISO(new Date());
        appState.focusTargetTaskId = null;
        document.getElementById('simulatedClockSelect').value = 'realtime';
        document.getElementById('simulatedDaySelect').value = 'realtime';
        setSettingsSwitch(catCommentsBtn, true);
        setSettingsSwitch(autoCollapseBtn, true);
        setSettingsSwitch(focusSoundSetBtn, true);
        syncMinimalMode(); applyCustomFocusConfig({ studyMinutes: 30, breakEnabled: true, breakMinutes: 6 });
        syncNotchSizeClasses(); renderTasks(); renderScheduleContent(); renderCurriculum(); syncHoySection();
        showNotchFeedback('Datos y ajustes restablecidos', false, { title: 'Demo restaurada', icon: 'reset' });
      });

      // Escritorio Windows 11, Menú Inicio y Barra de Tareas
      document.querySelectorAll('.desktop-file-item').forEach(el => {
        el.addEventListener('click', () => {
          const action = el.dataset.desktopAction;
          if (action === 'open-hoy') { setNotchLevel(2); switchTab('hoy'); }
          else if (action === 'open-horario') { setNotchLevel(2); switchTab('horario'); }
        });
      });

      const sampleCsvTemplate = [
        'Codigo,Curso,Dia,Inicio,Fin,Aula',
        'AIA-301,"Inteligencia Artificial Aplicada, Sec. A",Lunes,0.583333,0.666667,Aula C-304',
        'GPT-305,"Gestión de Proyectos TI",Lunes,16:30,18:30,Lab. B-202',
        'IOP-302,"Investigación Operativa",Martes,9:00 am,11:00 am,Aula A-101',
        'AND-308,"Analítica de Datos",Miércoles,14:00,16:00,Aula D-105',
        'VIS-306,"Lab. Visión Computacional",Jueves,16:00,18:00,Lab. IA-01',
        'SEM-310,"Seminario de Innovación ESAN",Viernes,10:00,12:00,Auditorio'
      ].join('\r\n');

      document.getElementById('btnDownloadCsvTemplate').addEventListener('click', () => downloadTextFile('Plantilla_Horario_ESAN.csv', sampleCsvTemplate, 'text/csv;charset=utf-8;'));
      document.getElementById('btnSimulateValidDrop').addEventListener('click', () => processImportedScheduleFile('Horario_ESAN_2026_2.csv', null, sampleCsvTemplate));
      document.getElementById('btnSimulateInvalidDrop').addEventListener('click', () => processImportedScheduleFile('Apuntes_Sin_Horario.pdf', null, null));

      const startMenu = document.getElementById('win11StartMenu');
      document.getElementById('btnTaskbarStart').addEventListener('click', (e) => {
        e.stopPropagation(); appState.startMenuOpen = !appState.startMenuOpen; startMenu.classList.toggle('hidden', !appState.startMenuOpen);
      });
      document.getElementById('startMenuGrid').addEventListener('click', (e) => {
        const btn = e.target.closest('.start-tile-btn'); if (!btn) return;
        appState.startMenuOpen = false; startMenu.classList.add('hidden');
        setNotchLevel(2); switchTab(btn.dataset.startTab || 'hoy');
      });
      document.getElementById('btnTaskbarSearch').addEventListener('click', () => { setNotchLevel(2); switchTab('asistente'); });
      document.getElementById('btnTaskbarLyra').addEventListener('click', () => setNotchLevel(appState.notchLevel === 2 ? 0 : 2));
      document.getElementById('taskbarFocusChip').addEventListener('click', () => { setNotchLevel(2); switchTab('focus'); });
      document.getElementById('win11DesktopArea').addEventListener('click', () => {
        if (appState.startMenuOpen) { appState.startMenuOpen = false; startMenu.classList.add('hidden'); }
        hideCatContextMenu();
      });
    }

    window.onload = function () {
      window.LyraDesktop?.init();
      window.LyraPreview?.init();
      buildCompactTabStrip();
      bindAllEvents();
      syncNetworkStatus();
      window.addEventListener('online', syncNetworkStatus);
      window.addEventListener('offline', syncNetworkStatus);
      setupDragAndDrop();
      syncNotchSizeClasses();
      renderTasks();
      renderScheduleContent();
      renderCurriculum();
      renderChatHistory();
      updatePomodoroDisplay();
      updateWindowsClock();
      setInterval(updateWindowsClock, 15000);
      if (window.LyraPreview && !window.LyraTauriBridge.isTauri) setNotchLevel(0);
      resetInactivityWatchdog();
      wakeRenderLoop();
      for (const card of document.querySelectorAll('#tab-hoy .interactive')) {
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'card-link';
        link.setAttribute('aria-label', 'Abrir ' + ({cardHoyPending:'tareas pendientes', cardHoyNextClass:'horario',cardHoyNextTask:'siguiente entrega',cardHoyFocus:'Mod Focus'}[card.id]));
        card.prepend(link);
      }
      document.getElementById('curriculumGraph').addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"]')) {
          e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', {bubbles:true}));
        }
      });
      if (typeof ResizeObserver !== 'undefined') {
        let fitFrame = 0;
        const observer = new ResizeObserver(() => {
          cancelAnimationFrame(fitFrame);
          fitFrame = requestAnimationFrame(() => {
            if (appState.notchLevel === 2 && (['tareas', 'horario', 'focus'].includes(appState.activeTab) || (appState.dynamicSize && SHORT_TABS.includes(appState.activeTab)))) applyL2Dims();
          });
        });
        [...SHORT_TABS, 'horario'].filter(tab => tab !== 'ajustes').forEach(tab => {
          const panel = document.getElementById(`tab-${tab}`);
          if (panel) observer.observe(panel);
        });
        document.querySelectorAll('.preview-settings-pane').forEach(pane => observer.observe(pane));
      }
    };
