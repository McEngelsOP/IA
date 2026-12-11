    // =========================================================================
    // 6. SHELL DEL NOTCH, LATERAL CON SCROLL INVISIBLE Y TAMAÑOS
    // =========================================================================
    const SIDEBAR_MODE_LABELS = { auto: 'Auto', full: 'Completa', rail: 'Compacta', cat: 'Solo gato' };

    function updateSidebarScrollMasks() {
      const nav = document.getElementById('sidebarNav');
      if (!nav) return;
      const canTop = nav.scrollTop > 4;
      const canBot = (nav.scrollTop + nav.clientHeight) < (nav.scrollHeight - 4);
      nav.classList.toggle('has-scroll-top', canTop);
      nav.classList.toggle('has-scroll-bottom', canBot);
    }

    function resolveSidebarMode() {
      let mode = appState.sidebarMode;
      if (mode === 'auto') {
        const preset = SIZE_PRESETS[appState.notchSize] || SIZE_PRESETS.balanced;
        mode = preset.autoSidebar;
      }
      if (!window.LyraTauriBridge.isTauri && window.innerWidth < 720 && mode === 'full') mode = 'rail';
      if (!window.LyraTauriBridge.isTauri && window.innerWidth < 390) mode = 'cat';
      return mode;
    }

    function resolveCatPx(mode) {
      const manual = { sm: 48, md: 72, lg: 112 };
      if (manual[appState.catSize]) return manual[appState.catSize];
      return mode === 'full' ? 112 : (mode === 'rail' ? 54 : 64);
    }

    function applySidebarMode() {
      const notch = document.getElementById('lyraNotch');
      const v2 = document.getElementById('viewLevel2');
      if (!notch || !v2) return;

      const mode = resolveSidebarMode();
      const px = Math.min(resolveCatPx(mode), window.innerWidth < 390 && !window.LyraTauriBridge.isTauri ? 48 : Infinity);
      appState.resolvedSidebarMode = mode;
      appState.catPx = px;
      v2.dataset.sidebarMode = mode;
      notch.style.setProperty('--cat-px', `${px}px`);
      const asideEl = document.querySelector('.notch-sidebar');
      if (asideEl) notch.style.setProperty('--sidebar-px', `${asideEl.offsetWidth}px`);

      document.querySelectorAll('#sidebarModeGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.sidebarMode === appState.sidebarMode));
      document.querySelectorAll('#catSizeGroup .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.catSize === appState.catSize));

      const badge = document.getElementById('sidebarModeBadge');
      if (badge) badge.textContent = appState.sidebarMode === 'auto' ? `Auto · ${SIDEBAR_MODE_LABELS[mode]}` : SIDEBAR_MODE_LABELS[mode];
      const catBadge = document.getElementById('catSizeBadge');
      if (catBadge) catBadge.textContent = `${px} px`;
      const toggle = document.getElementById('btnSidebarMode');
      if (toggle) toggle.title = `Vista lateral: ${SIDEBAR_MODE_LABELS[mode]} (clic para cambiar)`;

      renderActiveCatCanvas();
      requestAnimationFrame(updateSidebarScrollMasks);
    }

    function cycleSidebarMode() {
      const order = ['full', 'rail', 'cat'];
      const current = resolveSidebarMode();
      appState.sidebarMode = order[(order.indexOf(current) + 1) % order.length];
      syncNotchSizeClasses();
      persistAppState();
    }

    function buildCompactTabStrip() {
      const strip = document.getElementById('compactTabStrip');
      if (!strip) return;
      strip.replaceChildren();
      document.querySelectorAll('#sidebarNav .nav-btn[data-tab]').forEach(src => {
        const btn = document.createElement('button');
        const label = src.getAttribute('aria-label') || src.dataset.tab;
        btn.type = 'button';
        btn.className = 'tab-strip-btn' + (src.classList.contains('active') ? ' active' : '');
        btn.dataset.tab = src.dataset.tab;
        if (src.hasAttribute('aria-current')) btn.setAttribute('aria-current', 'page');
        btn.title = label;
        btn.setAttribute('aria-label', label);
        const icon = src.querySelector('svg');
        if (icon) btn.appendChild(icon.cloneNode(true));
        strip.appendChild(btn);
      });
    }

    function isFocusConfigCollapsed() {
      if (typeof appState.focusConfigCollapsed === 'boolean') return appState.focusConfigCollapsed;
      return appState.notchSize === 'mini' || appState.notchSize === 'subtle';
    }

    function syncFocusConfigCollapsedUI() {
      const section = document.getElementById('tab-focus');
      const btn = document.getElementById('btnFocusConfigToggle');
      if (!section || !btn) return;
      const collapsed = isFocusConfigCollapsed();
      section.classList.toggle('config-collapsed', collapsed);
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      const lbl = btn.querySelector('.cfg-label');
      btn.title = collapsed ? 'Mostrar ajustes' : 'Ocultar ajustes';
      btn.setAttribute('aria-label',btn.title);
      if (lbl) lbl.textContent = btn.title;
    }

    const { SHORT_TABS, notchDimensions, sidebarRows } = LyraCore.layout;

    function getL2Dims(fitHeight = Infinity) {
      const preset = SIZE_PRESETS[appState.notchSize];
      const mode = appState.resolvedSidebarMode;
      return notchDimensions(preset, {
        wide: appState.wideNow,
        dynamic: appState.dynamicSize,
        sidebarWidth: document.documentElement.classList.contains('notch-top-navigation') ? 228 : mode === 'full' ? 228 : appState.catPx + 30,
        fitHeight
      });
    }

    function measureFitHeight(panel, nav, rowsHeight) {
      const [main, topbar] = [panel.parentElement, document.querySelector('.level2-topbar')];
      const sidebar = document.querySelector('.notch-sidebar');
      const padding = element => {
        const style = getComputedStyle(element);
        return parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      };
      let panelHeight = panel.getBoundingClientRect().height;
      const settingsPane = panel.querySelector('.preview-settings-pane:not([hidden])');
      if (settingsPane) {
        const area = settingsPane.parentElement;
        const rail = panel.querySelector('.preview-settings-nav');
        panelHeight = panel.firstElementChild.offsetHeight + parseFloat(getComputedStyle(panel).rowGap) +
          Math.max(rail.offsetHeight, settingsPane.offsetHeight + padding(area));
      }
      const contentHeight = panelHeight + padding(main) + topbar.offsetHeight;
      if (document.documentElement.classList.contains('notch-top-navigation')) return contentHeight + 2;
      const drawer = document.getElementById('sidebarOptionsDrawer');
      const toggle = document.getElementById('toggleOptionsBarBtn');
      const navHeight = appState.resolvedSidebarMode === 'cat' ? 0 :
        parseFloat(getComputedStyle(drawer).marginTop) +
        (toggle.hidden ? 0 : toggle.offsetHeight + parseFloat(getComputedStyle(toggle).marginBottom)) +
        Math.min(nav.scrollHeight, rowsHeight);
      const sidebarHeight = padding(sidebar) + sidebar.querySelector('.sidebar-mascot-block').offsetHeight + navHeight;
      return Math.max(contentHeight, sidebarHeight) + 2;
    }

    function keepActiveInView(nav, horizontal = false) {
      const active = nav.querySelector('.active');
      if (!active || !nav.clientHeight) return;
      const bounds = nav.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (horizontal) {
        if (item.left < bounds.left) nav.scrollLeft += item.left - bounds.left;
        if (item.right > bounds.right) nav.scrollLeft += item.right - bounds.right;
      } else {
        if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top;
        if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom;
      }
    }

    function applyL2Dims(revealActive = false) {
      const notch = document.getElementById('lyraNotch');
      const nav = document.getElementById('sidebarNav');
      const toggle = document.getElementById('toggleOptionsBarBtn');
      const dynamic = appState.dynamicSize;
      const tab = appState.activeTab;
      const visible = appState.notchLevel === 2 && !document.getElementById('viewLevel2').classList.contains('hidden');
      const rows = visible ? sidebarRows({ dynamic, tab, mode: appState.resolvedSidebarMode, expanded: appState.optionsBarExpanded }) : 0;
      const badge = document.getElementById('currentSizeDimensionsBadge');
      toggle.hidden = !dynamic || tab === 'ajustes';
      toggle.setAttribute('aria-expanded', String(!dynamic || appState.optionsBarExpanded));
      document.querySelectorAll('#sizeModeGroup .seg-btn').forEach(button => {
        const selected = (button.dataset.dyn === '1') === dynamic;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });

      const tauri = window.LyraTauriBridge.isTauri;
      const preset = getL2Dims();
      const width = tauri ? preset.w : Math.min(preset.w, Math.floor(window.innerWidth * 0.96));
      notch.style.setProperty('--l2-w', `${width}px`);
      const navStyle = getComputedStyle(nav);
      const rowsHeight = rows ?
        Math.ceil(rows * parseFloat(navStyle.getPropertyValue('--nav-row')) + (rows - 1) * parseFloat(navStyle.rowGap) +
          parseFloat(navStyle.paddingTop) + parseFloat(navStyle.paddingBottom)) : Infinity;
      nav.style.maxHeight = rows ? `${rowsHeight}px` : '';

      // Tareas y Horario ajustan su alto al contenido (en modo Dinámico y Fijo).
      // Pueden crecer hasta un 30 % sobre el tamaño elegido si la pantalla lo permite.
      const autoList = { tareas: 'taskList', horario: 'scheduleContent' };
      const autoFit = visible && Object.hasOwn(autoList, tab);
      const focusPanel = visible && tab === 'focus' ? document.getElementById('tab-focus') : null;
      const room = Math.floor((tauri ? window.screen.availHeight : window.innerHeight) * 0.88);
      const autoMax = Math.min(room, Math.round(preset.h * 1.3));
      Object.entries(autoList).forEach(([name, listId]) => {
        const panel = document.getElementById(`tab-${name}`);
        const list = document.getElementById(listId);
        if (!panel || !list) return;
        const scrollTop = list.scrollTop;
        panel.classList.remove('fill');
        if (name === 'tareas') panel.classList.toggle('nt-few', list.children.length <= 2);
        list.style.maxHeight = '';
        if (autoFit && tab === name) {
          const main = panel.parentElement, topbar = document.querySelector('.level2-topbar');
          const pad = parseFloat(getComputedStyle(main).paddingTop) + parseFloat(getComputedStyle(main).paddingBottom);
          const chrome = panel.getBoundingClientRect().height - list.getBoundingClientRect().height;
          list.style.maxHeight = Math.max(96, Math.floor(autoMax - chrome - pad - topbar.offsetHeight - 2)) + 'px';
          list.scrollTop = scrollTop;
        }
      });
      const focusMax = Math.min(room, preset.h);
      if (focusPanel) {
        const layout = focusPanel.querySelector('.focus-layout');
        const mainStyle = getComputedStyle(focusPanel.parentElement);
        const topBar = document.querySelector('.level2-topbar');
        const sectionChrome = focusPanel.offsetHeight - layout.offsetHeight;
        const padding = parseFloat(mainStyle.paddingTop) + parseFloat(mainStyle.paddingBottom);
        const bodyMax = Math.max(0, focusMax - sectionChrome - padding - topBar.offsetHeight - 2);
        if (focusPanel.style.getPropertyValue('--focus-body-max') !== bodyMax + 'px') {
          focusPanel.style.setProperty('--focus-body-max', bodyMax + 'px');
        }
      }
      const fitHeight = visible && (autoFit || focusPanel || (dynamic && SHORT_TABS.includes(tab))) ?
        measureFitHeight(document.getElementById(`tab-${tab}`), nav, rowsHeight) : Infinity;
      const dims = getL2Dims(fitHeight);
      if (dynamic && tab === 'hoy' && width < 560 && visible) dims.h = Math.min(room, Math.max(210, Math.ceil(fitHeight)));
      if (autoFit) dims.h = Math.min(autoMax, Math.max(210, Math.ceil(fitHeight)));
      if (focusPanel) dims.h = Math.min(focusMax, Math.max(210, Math.ceil(fitHeight)));
      const height = tauri ? dims.h : Math.min(dims.h, Math.floor(window.innerHeight * 0.88));
      notch.style.setProperty('--l2-h', `${height}px`);
      const text = `${width} × ${height} px`;
      if (badge.textContent !== text) badge.textContent = text;
      if (visible && revealActive) {
        keepActiveInView(nav);
        keepActiveInView(document.getElementById('compactTabStrip'), true);
      }
      const level = appState.noticeActive && appState.notchLevel < 2 ? 1 : appState.notchLevel;
      updateSidebarScrollMasks();
      window.LyraTauriBridge.syncNotchWindowSize(level, dims);
    }

    function syncNotchSizeClasses() {
      const notch = document.getElementById('lyraNotch');
      notch.classList.remove('size-mini', 'size-subtle', 'size-light', 'size-balanced', 'size-comfort', 'size-panoramic', 'schedule-wide');
      notch.classList.add(`size-${appState.notchSize}`);

      const isScheduleWide = appState.notchLevel === 2 && appState.activeTab === 'horario' && (appState.scheduleView === 'week' || appState.scheduleView === 'month');
      if (isScheduleWide) notch.classList.add('schedule-wide');

      const preset = SIZE_PRESETS[appState.notchSize] || SIZE_PRESETS.balanced;
      appState.wideNow = isScheduleWide;

      document.getElementById('sizeTagNav').textContent = preset.tag;
      document.querySelectorAll('.size-preset-btn').forEach(button => {
        const active = button.dataset.sizepreset === appState.notchSize;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });

      applySidebarMode();
      syncFocusConfigCollapsedUI();
      applyL2Dims(true);
    }

    function syncMinimalMode(skipBridge) {
      const n = document.getElementById('lyraNotch');
      const mini = !appState.showCatComments;
      n.classList.toggle('is-minimal', mini);
      n.classList.toggle('ctx-app', mini && Boolean(appState.ctxApp));
      if (!mini) n.classList.remove('peek');
      if (mini && appState.hoverEnterTimer) {
        clearTimeout(appState.hoverEnterTimer);
        appState.hoverEnterTimer = null;
      }
      if (mini && appState.notchLevel === 1) setNotchLevel(0);
      document.querySelectorAll('#ctxModeGroup .seg-btn').forEach(b => b.classList.toggle('active', (b.dataset.ctx === 'app') === Boolean(appState.ctxApp)));
      renderActiveCatCanvas();
      if (!skipBridge) syncNotchSizeClasses();
    }
    window.lyraSetContext = (inApp) => { appState.ctxApp = Boolean(inApp); syncMinimalMode(); };

    const notchPinIds = ['btnPinFromLevel0', 'btnPinFromLevel1', 'pinNotchBtn'];
    const selectNotchPin = (level, pinned) => !pinned ? { level, pinned: true }
      : level < 2 ? { level: 2, pinned: true } : { level, pinned: false };

    function syncPinUI() {
      const descriptions = ['Fijar la píldora', 'Fijar el resumen', 'Fijar el panel completo'];
      notchPinIds.forEach((id, level) => {
        const control = document.getElementById(id);
        const pinned = appState.isPinned && appState.notchLevel === level;
        const label = pinned ? (level < 2 ? 'Abrir y fijar el panel completo' : 'Desfijar el panel completo') : descriptions[level];
        control.classList.toggle('is-pinned', pinned);
        control.setAttribute('aria-pressed', String(pinned));
        control.setAttribute('aria-label', label);
        control.title = label;
      });
      document.getElementById('pinNotchLabel').textContent = appState.isPinned && appState.notchLevel === 2 ? 'Fijado' : 'Anclar';
    }

    function pressNotchPin(event) {
      event.stopPropagation();
      const previous = appState.notchLevel;
      const next = selectNotchPin(previous, appState.isPinned);
      appState.isPinned = next.pinned;
      if (previous !== next.level) {
        setNotchLevel(next.level);
        document.getElementById(notchPinIds[next.level]).focus({ preventScroll: true });
      } else syncPinUI();
    }

    function dismissNotch() {
      appState.isPinned = false;
      const notch = document.getElementById('lyraNotch');
      notch.classList.remove('preview-peek', 'peek');
      if (appState.notchLevel > 0) setNotchLevel(0);
      else syncPinUI();
    }

    function setNotchLevel(newLevel) {
      const prevLevel = appState.notchLevel;
      if (newLevel === 1 && (window.lyraNativeHost || !appState.showCatComments)) newLevel = 0;
      if (newLevel < prevLevel) appState.isPinned = false;
      appState.notchLevel = newLevel;
      syncPinUI();
      const notch = document.getElementById('lyraNotch');
      const v0 = document.getElementById('viewLevel0');
      const v1 = document.getElementById('viewLevel1');
      const v2 = document.getElementById('viewLevel2');

      notch.classList.remove('level-0', 'level-1', 'level-2');
      notch.classList.add(`level-${newLevel}`);
      notch.setAttribute('aria-expanded', newLevel === 2 ? 'true' : 'false');
      window.LyraPreview?.level(newLevel);

      [v0, v1, v2].forEach(el => el.classList.add('hidden'));
      if (!appState.isDraggingOverWindow && !appState.isDraggingOverNotch) {
        (newLevel === 0 ? v0 : newLevel === 1 ? v1 : v2).classList.remove('hidden');
      }
      syncNotchSizeClasses();
      if (newLevel === 0 && prevLevel > 0) {
        appState.isPettingCat = false;
        closeCommandPalette();
        hideCatContextMenu();
        scheduleDrowsyAndSleepAfterCollapse();
      } else if (newLevel > 0 && prevLevel === 0) {
        handleWakeUpOnNotchOpen();
      }
      renderActiveCatCanvas();
      requestAnimationFrame(updateSidebarScrollMasks);
    }

    function clearSleepBridgeTimers() {
      if (appState.preDrowsyTimer) { clearTimeout(appState.preDrowsyTimer); appState.preDrowsyTimer = null; }
    }

    function scheduleDrowsyAndSleepAfterCollapse() {
      clearSleepBridgeTimers();
      appState.sleepStartedAt = null;
      if (appState.pomodoroRunning || appState.isOffline || appState.isDraggingOverWindow || appState.isSessionLocked) return;
      requestCatState('idle');
      appState.preDrowsyTimer = setTimeout(() => {
        if (appState.notchLevel === 0 && !appState.pomodoroRunning && !appState.isOffline && !appState.isDraggingOverWindow) {
          if (lyraCatInteraction.isPlaying() || lyraCatAmbient.isPlaying()) {
            scheduleDrowsyAndSleepAfterCollapse();
            return;
          }
          requestCatState('drowsy', {
            lockMs: 2100, nextAfterLock: 'sleep',
            onComplete: () => {
              if (appState.notchLevel === 0 && !appState.pomodoroRunning && !appState.isOffline && !appState.isDraggingOverWindow) {
                appState.sleepStartedAt = Date.now();
                requestCatState('sleep');
              } else {
                requestCatState(resolveDefaultRestingState());
              }
            }
          });
        }
      }, 3000);
    }

    function handleWakeUpOnNotchOpen() {
      clearSleepBridgeTimers();
      if (appState.isSessionLocked) { requestCatState('sleep', { forceOverrideSleep: true }); return; }
      const isSleepingOrDrowsy = animMachine.currentState === 'sleep' || animMachine.currentState === 'drowsy' || Boolean(appState.sleepStartedAt);
      if (!isSleepingOrDrowsy) { requestCatState(resolveDefaultRestingState()); return; }
      const asleepMs = appState.sleepStartedAt ? (Date.now() - appState.sleepStartedAt) : 1200;
      appState.sleepStartedAt = null;
      if (asleepMs < 3000) requestCatState('startled', { lockMs: 2100, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      else if (asleepMs <= 30000) requestCatState('mischief', { lockMs: 2500, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
      else requestCatState('calm_wake', { lockMs: 1800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState() });
    }

    function showNotchFeedback(message, isError = false, meta = {}) {
      if (appState.isSessionLocked) return;
      const notch = document.getElementById('lyraNotch');
      const notice = document.getElementById('notchNotice');
      const actionBtn = document.getElementById('noticeActionBtn');
      if (!notch || !notice) return;

      const title = meta.title || (isError ? 'Atención' : 'Lyra');
      const icon = meta.icon || (isError ? 'urgent' : 'check');
      const durationMs = meta.durationMs || (isError ? 5600 : 4200);

      document.getElementById('noticeIcon').replaceChildren(lyraGlyph(icon));
      document.getElementById('noticeTitle').textContent = title;
      document.getElementById('noticeText').textContent = message;
      document.getElementById('noticeLiveRegion').textContent = `${title}. ${message}`;
      notice.classList.toggle('err', isError);
      lyraCatInteraction.setNoticeError(isError);
      notice.style.setProperty('--notice-ms', `${durationMs}ms`);

      if (meta.actionLabel && typeof meta.onAction === 'function') {
        appState.noticeActionCallback = meta.onAction;
        actionBtn.textContent = meta.actionLabel;
        actionBtn.classList.remove('hidden');
      } else {
        appState.noticeActionCallback = null;
        actionBtn.classList.add('hidden');
      }

      const bar = notice.querySelector('.notice-progress');
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      if (appState.feedbackTimer) clearTimeout(appState.feedbackTimer);
      appState.noticeActive = true;
      notice.classList.add('is-visible');
      notch.classList.add('has-notice');
      syncNotchSizeClasses();
      appState.feedbackTimer = setTimeout(hideNotchFeedback, durationMs);
    }

    function hideNotchFeedback() {
      const notch = document.getElementById('lyraNotch');
      const notice = document.getElementById('notchNotice');
      if (appState.feedbackTimer) clearTimeout(appState.feedbackTimer);
      appState.feedbackTimer = null;
      appState.noticeActive = false;
      lyraCatInteraction.setNoticeError(false);
      appState.noticeActionCallback = null;
      if (notice) notice.classList.remove('is-visible');
      if (notch) notch.classList.remove('has-notice');
      syncNotchSizeClasses();
    }

    // =========================================================================
    // 7. RENDERIZADORES SEGUROS DEL DOM
    // =========================================================================
    function createEl(tag, className = '', text = null) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      if (text !== null && text !== undefined) el.textContent = String(text);
      return el;
    }

    function formatDeadlineShort(isoStr) {
      if (!isoStr) return 'Sin fecha límite';
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return isoStr;
      const day = d.toLocaleDateString(LyraLanguage.locale(), { day: '2-digit', month: 'short' });
      const time = d.toLocaleTimeString(LyraLanguage.locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${day} · ${time}`;
    }

    function formatTime(sec) {
      const safeSec = Math.max(0, Math.round(sec));
      return `${String(Math.floor(safeSec / 60)).padStart(2, '0')}:${String(safeSec % 60).padStart(2, '0')}`;
    }

    function getCourseCatalogOptions() {
      const seen = new Map();
      DEFAULT_CURRICULUM.forEach(c => seen.set(c.code, `${c.code} · ${c.name}`));
      DAY_KEYS.forEach(k => {
        ((appState.schedule && appState.schedule.days && appState.schedule.days[k]) || []).forEach(b => {
          if (b.code && !seen.has(b.code)) seen.set(b.code, `${b.code} · ${b.name}`);
        });
      });
      return [...seen.entries()].map(([code, label]) => ({ code, label }));
    }

    function syncCourseDropdowns() {
      const options = getCourseCatalogOptions();
      const taskCourseSel = document.getElementById('newTaskCourse');
      if (taskCourseSel) {
        const cur = taskCourseSel.value;
        taskCourseSel.replaceChildren(createEl('option', '', 'Sin curso'));
        taskCourseSel.firstChild.value = '';
        options.forEach(o => {
          const opt = createEl('option', '', o.label);
          opt.value = o.code;
          taskCourseSel.appendChild(opt);
        });
        taskCourseSel.value = cur;
      }

      const focusSel = document.getElementById('focusTargetTaskSelect');
      if (focusSel) {
        focusSel.replaceChildren();
        const noneOpt = createEl('option', '', 'Estudio libre (sin tarea vinculada)');
        noneOpt.value = '';
        focusSel.appendChild(noneOpt);
        appState.tasks.filter(t => !t.done).forEach(t => {
          const opt = createEl('option', '', `${t.courseCode ? `[${t.courseCode}] ` : ''}${t.title}`);
          opt.value = String(t.id);
          focusSel.appendChild(opt);
        });
        focusSel.value = appState.focusTargetTaskId ? String(appState.focusTargetTaskId) : '';
      }
    }

    function ringText(min) {
      if (min < 60) return `${Math.max(0, Math.round(min))}m`;
      if (min < 1440) return `${Math.floor(min / 60)}h`;
      return `${Math.floor(min / 1440)}d`;
    }

    // Datos normalizados de la clase actual o próxima (los usan la tarjeta de Inicio y el Horario)
    function nextClassView(st) {
      const fmt = LyraCore.schedule.fmtCountdown;
      const refDay = getCurrentReferenceTime().dayKey;
      const up = st.upcoming;
      const later = up ? `Luego · ${up.dayOffset ? `${up.dayLabelShort} ` : ''}${up.start} ${up.name}` : '';
      if (st.status === 'ongoing') {
        const c = st.cls;
        return {
          state: 'ongoing', tag: 'En curso', cardLabel: 'Clase en curso', name: c.name, time: `${c.start} – ${c.end}`,
          start: c.start, end: c.end, dayLabel: 'Hoy', dayKey: refDay, room: c.room || '', code: c.code || '',
          countText: fmt(st.remainingMin), countLabel: 'restantes', progress: st.progressPct, ringText: ringText(st.remainingMin),
          footer: later, focusMin: 0
        };
      }
      if (st.status === 'upcoming') {
        const c = st.cls;
        const near = st.startsInMin <= 60;
        return {
          state: 'upcoming', tag: 'Siguiente · Hoy', cardLabel: 'Siguiente clase', name: c.name, time: `Hoy · ${c.start} – ${c.end}`,
          start: c.start, end: c.end, dayLabel: 'Hoy', dayKey: refDay, room: c.room || '', code: c.code || '',
          countText: fmt(st.startsInMin), countLabel: 'para empezar', progress: near ? Math.round((1 - st.startsInMin / 60) * 100) : 0,
          ringText: ringText(st.startsInMin), footer: '', focusMin: st.startsInMin >= 15 ? Math.min(25, st.startsInMin - 5) : 0
        };
      }
      if (st.status === 'finished' && up) {
        return {
          state: 'later', tag: `Siguiente · ${up.dayLabel}`, cardLabel: 'Siguiente clase', name: up.name,
          time: `${up.dayLabel} · ${up.start} – ${up.end}`, start: up.start, end: up.end, dayLabel: up.dayLabel, dayKey: up.dayKey,
          room: up.room, code: up.code, countText: fmt(up.startsInMin), countLabel: 'para la próxima', progress: 0,
          ringText: ringText(up.startsInMin), footer: 'Sin más clases hoy', focusMin: 0
        };
      }
      return {
        state: st.status === 'empty' ? 'empty' : 'finished', tag: st.status === 'empty' ? 'Sin clases' : 'Jornada completada',
        cardLabel: 'Siguiente clase', name: st.title, time: st.timeText, start: '', end: '', dayLabel: '', dayKey: '',
        room: '', code: '', countText: '', countLabel: '', progress: 0, ringText: '—', footer: st.subnote || '', focusMin: 0
      };
    }

    function classStatusLine(st) {
      const up = st.upcoming;
      if (st.status === 'finished' && up) return `${up.dayLabel} ${up.start} · ${up.name}`;
      return `${st.title} · ${st.timeText}`;
    }

    function renderClassDay() {
      const ref = getCurrentReferenceTime();
      const blocks = LyraCore.schedule.getClassesForDay(visibleSchedule(), ref.dayKey, ref.dateISO);
      const chart = document.getElementById('classDay');
      chart.hidden = !blocks.length;
      if (chart.hidden) return;
      const ruler = document.getElementById('classDayRuler');
      const signature = JSON.stringify([ref.dateISO, blocks.map(b => [b.start, b.end, b.name]), ref.minutesOfDay]);
      if (ruler.dataset.snapshot === signature) return;
      ruler.dataset.snapshot = signature;
      const minutes = time => { const [h,m] = time.split(':').map(Number); return h * 60 + m; };
      const from = Math.min(8 * 60, ...blocks.map(b => Math.floor(minutes(b.start) / 60) * 60));
      const to = Math.max(20 * 60, ...blocks.map(b => Math.ceil(minutes(b.end) / 60) * 60));
      const segments = blocks.map(b => {
        const segment = document.createElement('i');
        const a = minutes(b.start), z = minutes(b.end);
        segment.style.left = (a - from) * 100 / (to - from) + '%';
        segment.style.width = (z - a) * 100 / (to - from) + '%';
        segment.classList.toggle('current', ref.minutesOfDay >= a && ref.minutesOfDay < z);
        return segment;
      });
      document.getElementById('classDayCount').textContent = blocks.length === 1 ? '1 clase hoy' : blocks.length + ' clases hoy';
      ruler.replaceChildren(...segments);
      const hours = document.getElementById('classDayHours');
      hours.replaceChildren(...[from,to].map(n => createEl('span', '', String(n / 60).padStart(2,'0') + ':00')));
      chart.setAttribute('aria-label', blocks.map(b => b.name + ', ' + b.start + ' a ' + b.end).join('. '));
    }

    function renderNextClassCard(st) {
      renderClassDay();
      const v = nextClassView(st);
      const card = document.getElementById('cardHoyNextClass');
      if (!card) return;
      card.dataset.state = v.state;
      document.getElementById('hoyNextClassLabel').textContent = v.cardLabel;
      const title = document.getElementById('hoyNextClassName');
      title.textContent = v.name;
      title.title = v.name;
      const time = document.getElementById('hoyNextClassTime');
      time.textContent = v.time;
      time.className = (v.state === 'finished' || v.state === 'empty') && !v.countText ? 'hoy-card-meta' : 'hoy-card-meta emerald';
      document.getElementById('hoyNextClassDot').className = v.state === 'ongoing' ? 'status-dot dot-lime'
        : (v.state === 'upcoming' || v.state === 'later' ? 'status-dot dot-emerald' : 'status-dot dot-zinc');
      const count = document.getElementById('hoyNextClassCount');
      count.classList.toggle('hidden', !v.countText);
      const value = document.getElementById('hoyNextClassCountValue');
      if (value.textContent !== v.countText) {
        value.textContent = v.countText;
        value.classList.remove('tick');
        void value.offsetWidth;
        value.classList.add('tick');
      }
      document.getElementById('hoyNextClassCountLabel').textContent = v.countLabel;
      const chips = document.getElementById('hoyNextClassChips');
      chips.replaceChildren();
      for (const text of [v.room, v.code]) if (text) chips.appendChild(createEl('span', 'chip-mono', text));
      const sub = document.getElementById('hoyNextClassSubnote');
      sub.textContent = v.footer;
      sub.classList.toggle('hidden', !v.footer);
      const wrap = document.getElementById('hoyNextClassProgressWrap');
      const bar = document.getElementById('hoyNextClassProgressBar');
      wrap.classList.toggle('hidden', !(v.state === 'ongoing' || (v.state === 'upcoming' && v.progress > 0)));
      bar.style.width = `${Math.max(0, Math.min(100, v.progress))}%`;
    }

    let heroInfo = null;
    function renderScheduleHero(st) {
      const hero = document.getElementById('scheduleHero');
      if (!hero) return;
      const hide = appState.scheduleView === 'month';
      hero.classList.toggle('hidden', hide);
      if (hide) return;
      const status = st || LyraCore.schedule.computeNextClassStatus(visibleSchedule(), getCurrentReferenceTime());
      const v = nextClassView(status);
      hero.dataset.state = v.state;
      document.getElementById('shTag').textContent = v.tag;
      document.getElementById('shName').textContent = v.name;
      document.getElementById('shRing').textContent = v.ringText;
      document.getElementById('shArc').style.strokeDashoffset = String(125.66 * (1 - (v.progress || 0) / 100));
      hero.style.setProperty('--p', String(v.progress || 0));
      const meta = document.getElementById('shMeta');
      meta.replaceChildren();
      for (const text of [v.state === 'empty' || !v.start ? '' : `${v.start} – ${v.end}`, v.room, v.code]) {
        if (text) meta.appendChild(createEl('span', 'sh-chip', text));
      }
      if (v.countText) meta.appendChild(createEl('span', 'sh-count', `${v.countText} ${v.countLabel}`));
      if (v.footer) meta.appendChild(createEl('span', 'sh-count', v.footer));
      if (!v.countText && !v.footer && v.time) meta.appendChild(createEl('span', 'sh-count', v.time));
      const focus = document.getElementById('shFocus');
      focus.classList.toggle('hidden', !v.focusMin);
      focus.textContent = `Focus ${v.focusMin}m`;
      const canJump = appState.scheduleView === 'day' && v.dayKey && (appState.selectedScheduleDay || getCurrentReferenceTime().dayKey) !== v.dayKey;
      document.getElementById('shGo').classList.toggle('hidden', !canJump);
      document.getElementById('shGo').textContent = `Ver ${v.dayLabel.toLowerCase()}`;
      heroInfo = { focusMin: v.focusMin, dayKey: v.dayKey };
    }

    function updateTimelineLive(ref = getCurrentReferenceTime()) {
      const fmt = LyraCore.schedule.fmtCountdown;
      const rows = document.querySelectorAll('#scheduleContent .tl-row[data-today="1"]');
      let nextMarked = false;
      rows.forEach(row => {
        const s = Number(row.dataset.s), e = Number(row.dataset.e), now = ref.minutesOfDay;
        const past = now >= e, live = now >= s && now < e;
        const next = !past && !live && !nextMarked;
        if (next) nextMarked = true;
        row.classList.toggle('is-past', past);
        row.classList.toggle('is-now', live);
        row.classList.toggle('is-next', next);
        const badge = row.querySelector('.tl-badge');
        if (badge) badge.textContent = live ? `En curso · ${fmt(e - now)}` : past ? 'Terminada' : `en ${fmt(s - now)}`;
        const fill = row.querySelector('.tl-fill');
        if (fill) fill.style.setProperty('--p', String(live ? Math.round(((now - s) / Math.max(1, e - s)) * 100) : past ? 100 : 0));
      });
    }

    function syncHoySection() {
      const ref = getCurrentReferenceTime();
      const pendingList = appState.tasks.filter(t => !t.done);
      const overdueCount = pendingList.filter(t => LyraCore.tasks.getTaskDueStatus(t, ref) === 'overdue').length;
      const highCount = pendingList.filter(t => t.priority === 'alta').length;

      const hr = Math.floor(ref.minutesOfDay / 60);
      const greeting = hr < 12 ? 'Buenos días' : (hr < 19 ? 'Buenas tardes' : 'Buenas noches');
      document.getElementById('hoyGreetingTitle').textContent = greeting;
      document.getElementById('hoyPendingNumber').textContent = String(pendingList.length);
      document.getElementById('taskCounterBadge').textContent = String(pendingList.length);
      document.getElementById('hoyPendingBreakdown').textContent = overdueCount > 0
        ? `${overdueCount} vencida(s) · ${highCount} alta`
        : (pendingList.length === 0 ? 'Todo al día' : `${highCount} alta`);
      document.getElementById('hoyDailyFocusChip').textContent = `${appState.dailyStudiedMinutes}/${appState.dailyGoalMinutes}m Focus`;
      document.getElementById('hoyClockReferenceChip').textContent = `${ref.isSimulated ? 'Simulación · ' : ''}${ref.timeLabel}`;

      // Badge urgente en Nivel 1
      const urgentBadge1 = document.getElementById('urgentBadgeLevel1');
      if (urgentBadge1) {
        const urgentCount = pendingList.filter(t => ['overdue', 'today'].includes(LyraCore.tasks.getTaskDueStatus(t, ref))).length;
        urgentBadge1.textContent = `${urgentCount} URG`;
        urgentBadge1.classList.toggle('hidden', urgentCount === 0);
      }

      const nextTask = LyraCore.tasks.getNextPriorityDeadlineTask(appState.tasks);
      const titleEl = document.getElementById('hoyNextTaskTitle');
      const deadlineEl = document.getElementById('hoyNextTaskDeadline');
      const badgeEl = document.getElementById('hoyNextTaskPriorityBadge');
      const btnFocusNext = document.getElementById('btnHoyFocusNextTask');

      if (nextTask) {
        const dueState = LyraCore.tasks.getTaskDueStatus(nextTask, ref);
        titleEl.textContent = nextTask.title;
        titleEl.title = nextTask.title;
        deadlineEl.textContent = dueState === 'today' ? 'Hoy · ' + formatDeadlineShort(nextTask.deadline).split(' · ').pop() : (dueState === 'overdue' ? 'Vencida · ' : '') + formatDeadlineShort(nextTask.deadline);
        deadlineEl.className = dueState === 'overdue' ? 'hoy-card-meta rose' : 'hoy-card-meta';
        badgeEl.classList.remove('hidden', 'prio-alta', 'prio-media', 'prio-baja');
        badgeEl.classList.add(`prio-${nextTask.priority}`);
        badgeEl.textContent = nextTask.priority.toUpperCase();
        btnFocusNext.classList.remove('hidden');
      } else {
        titleEl.textContent = 'Sin entregas con fecha límite';
        titleEl.removeAttribute('title');
        deadlineEl.textContent = '—';
        deadlineEl.className = 'hoy-card-meta';
        badgeEl.classList.add('hidden');
        btnFocusNext.classList.add('hidden');
      }

      const classStatus = LyraCore.schedule.computeNextClassStatus(visibleSchedule(), ref);
      renderNextClassCard(classStatus);
      renderScheduleHero(classStatus);
      updateTimelineLive(ref);
      window.LyraPreview?.updateClock(new Date(), classStatus);

      // Franja Pulso del día (huecos libres futuros + clases restantes)
      const pulseContent = document.getElementById('hoyTimelineContent');
      const btnGapFocus = document.getElementById('btnHoyStartGapFocus');
      if (pulseContent) {
        pulseContent.replaceChildren();
        const gaps = LyraCore.schedule.computeFreeGapsToday(visibleSchedule(), ref, 30);
        const todayClasses = LyraCore.schedule.getClassesForDay(visibleSchedule(), ref.dayKey, ref.dateISO);
        const ownCard = pulseContent.parentElement.classList.contains('notch-gap-card');
        if (!ownCard) pulseContent.appendChild(createEl('span', 'chip-mono', `${todayClasses.length} clase(s) hoy`));
        if (gaps.length > 0) {
          pulseContent.appendChild(createEl('span', 'chip-mono', `${ownCard ? '' : 'Hueco libre: '}${gaps[0].start}–${gaps[0].end} (${gaps[0].minutes}m)`));
          btnGapFocus.classList.remove('hidden');
        } else {
          pulseContent.appendChild(createEl('span', 'chip-mono', 'Sin huecos libres restantes hoy'));
          btnGapFocus.classList.add('hidden');
        }
      }

      document.getElementById('summaryLevel1').textContent = appState.pomodoroRunning
        ? `${appState.focusPhase === 'break_mid' ? 'Descanso ' : 'Focus activo'} · ${formatTime(appState.focusPhaseRemainingSeconds)} restantes`
        : classStatusLine(classStatus);
      applyStateVisualBadges(animMachine.currentState);
      window.LyraDesktop?.focusUpdate();
    }

    function renderTasks() {
      syncCourseDropdowns();
      syncHoySection();
      const list = document.getElementById('taskList');
      if (!list) return;
      if (appState.notchLevel === 2 && appState.activeTab === 'tareas') requestAnimationFrame(() => applyL2Dims());
      list.replaceChildren();
      const insight = document.getElementById('taskInsight');
      if (insight) {
        const rc = getCurrentReferenceTime();
        const pend = appState.tasks.filter(t => !t.done);
        const urg = pend.filter(t => ['overdue', 'today'].includes(LyraCore.tasks.getTaskDueStatus(t, rc))).length;
        insight.textContent = `${pend.length} ${pend.length === 1 ? 'pendiente' : 'pendientes'}` + (urg ? ` · ${urg} urgente${urg === 1 ? '' : 's'}` : '');
      }

      const hasDone = appState.tasks.some(t => t.done);
      document.getElementById('btnClearDoneTasks').classList.toggle('hidden', !hasDone);
      document.querySelectorAll('#taskFilterGroup .seg-btn').forEach(b => {
        const selected = b.dataset.tfilter === appState.taskFilter;
        b.classList.toggle('active', selected); b.setAttribute('aria-pressed', String(selected));
      });

      const refCtx = getCurrentReferenceTime();
      const visible = LyraCore.tasks.filterAndSortTasks(appState.tasks, {
        filter: appState.taskFilter, search: appState.taskSearch, sortBy: appState.taskSort, refCtx
      });

      if (visible.length === 0) {
        const empty = createEl('div', '', appState.tasks.length === 0 ? 'No tienes tareas registradas. Añade una arriba.' : 'No hay tareas que coincidan con este filtro.');
        empty.style.cssText = 'padding:16px;text-align:center;font-size:12px;color:var(--text-muted);';
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      visible.forEach(task => {
        const row = createEl('div', 'task-item-row');

        if (appState.editingTaskId === task.id) {
          const editRow = createEl('div', 'form-row');
          const inpTitle = createEl('input', 'lyra-input');
          inpTitle.type = 'text'; inpTitle.value = task.title; inpTitle.setAttribute('data-edit-title', '1');
          const selPrio = createEl('select', 'lyra-select');
          selPrio.setAttribute('data-edit-prio', '1');
          ['alta', 'media', 'baja'].forEach(p => {
            const o = createEl('option', '', p.toUpperCase());
            o.value = p; if (p === task.priority) o.selected = true;
            selPrio.appendChild(o);
          });
          const inpDate = createEl('input', 'lyra-input font-mono-tech');
          inpDate.type = 'datetime-local'; inpDate.value = task.deadline || ''; inpDate.setAttribute('data-edit-deadline', '1');
          inpDate.style.maxWidth = '175px';

          const saveBtn = createEl('button', 'btn-primary', 'Guardar');
          saveBtn.type = 'button'; saveBtn.dataset.action = 'save-edit-task'; saveBtn.dataset.taskId = String(task.id);
          const cancelBtn = createEl('button', 'btn-secondary', 'Cancelar');
          cancelBtn.type = 'button'; cancelBtn.dataset.action = 'cancel-edit-task'; cancelBtn.dataset.taskId = String(task.id);

          const selCourse = createEl('select', 'lyra-select');
          selCourse.setAttribute('data-edit-course', '1'); selCourse.setAttribute('aria-label', 'Curso vinculado');
          [...document.getElementById('newTaskCourse').options].forEach(o => selCourse.add(new Option(o.text, o.value)));
          if (task.courseCode && ![...selCourse.options].some(o => o.value === task.courseCode)) selCourse.add(new Option(task.courseCode, task.courseCode));
          selCourse.value = task.courseCode || '';

          editRow.append(inpTitle, selPrio, selCourse, inpDate, saveBtn, cancelBtn);
          row.appendChild(editRow);
          frag.appendChild(row);
          return;
        }

        const dueState = LyraCore.tasks.getTaskDueStatus(task, refCtx);
        const prio = task.priority || 'media';
        const tone = task.done ? '#71717a' : dueState === 'overdue' ? '#fb7185' : ({ alta: '#fb7185', media: '#fbbf24', baja: '#60a5fa' }[prio] || '#a1a1aa');
        row.style.setProperty('--c', tone);
        row.classList.toggle('is-done', !!task.done);
        const toggleBtn = createEl('button', 'task-toggle-area');
        toggleBtn.type = 'button'; toggleBtn.dataset.action = 'toggle-task'; toggleBtn.dataset.taskId = String(task.id);
        toggleBtn.setAttribute('aria-label', (task.done ? 'Reabrir: ' : 'Completar: ') + task.title);
        const ring = createEl('span', task.done ? 'nt-check on' : 'nt-check');
        if (task.done) ring.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>';
        const textWrap = createEl('div', 'task-text');
        textWrap.append(createEl('div', task.done ? 'task-title-text done' : 'task-title-text', task.title));
        const sub = [task.courseCode, dueState === 'overdue' && !task.done ? 'Vencida' : '', task.focusMinutesSpent > 0 ? `${task.focusMinutesSpent}m` : ''].filter(Boolean).join(' · ');
        if (sub) textWrap.append(createEl('div', 'task-sub', sub));
        toggleBtn.append(ring, textWrap);
        let when = '';
        if (task.deadline) {
          const hhmm = String(task.deadline).slice(11, 16), dt = new Date(task.deadline);
          when = dueState === 'today' ? hhmm : dt.toLocaleDateString(LyraLanguage.locale(), { day: 'numeric', month: 'short' }).replace('.', '') + (hhmm ? ' ' + hhmm : '');
        }
        const right = createEl('div', 'task-right');
        right.appendChild(createEl('span', 'nt-time', when));
        const actions = createEl('div', 'task-row-actions');
        if (!task.done) {
          const focusBtn = createEl('button', 'btn-task-mini'); focusBtn.append(lyraGlyph('target'));
          focusBtn.type = 'button'; focusBtn.title = 'Trabajar esta tarea en Mod Focus';
          focusBtn.dataset.action = 'focus-task'; focusBtn.dataset.taskId = String(task.id);
          actions.appendChild(focusBtn);
        }
        const editBtn = createEl('button', 'btn-task-mini'); editBtn.append(lyraGlyph('edit'));
        editBtn.type = 'button'; editBtn.title = 'Editar tarea';
        editBtn.dataset.action = 'edit-task'; editBtn.dataset.taskId = String(task.id);
        const delBtn = createEl('button', 'btn-task-mini del'); delBtn.append(lyraGlyph('delete'));
        delBtn.type = 'button'; delBtn.title = 'Eliminar tarea';
        delBtn.dataset.action = 'delete-task'; delBtn.dataset.taskId = String(task.id);
        actions.append(editBtn, delBtn);
        right.appendChild(actions);
        row.append(toggleBtn, right);
        frag.appendChild(row);
      });
      list.appendChild(frag);
      list.querySelector('[data-edit-title]')?.focus();
    }

    // Mantiene el notch abierto mientras se está editando o escribiendo una tarea
    function isTaskBusy() {
      if (appState.activeTab !== 'tareas') return false;
      return appState.editingTaskId != null
        || document.getElementById('newTaskInput').value.trim() !== ''
        || !!document.activeElement?.closest('#tab-tareas input, #tab-tareas select');
    }

    function renderScheduleDayPicker() {
      const picker = document.getElementById('scheduleDayPicker');
      if (!picker) return;
      [...picker.children].forEach(child => { if (!child.classList.contains('track-slider')) child.remove(); });
      const sched = visibleSchedule();
      const today = getCurrentReferenceTime();
      DAY_KEYS.forEach(k => {
        const dateISO = sched.nextDate?.(today.dateISO, DAY_KEYS.indexOf(k) - DAY_KEYS.indexOf(today.dayKey));
        const total = LyraCore.schedule.getClassesForDay(sched, k, dateISO).length;
        const btn = createEl('button', 'seg-btn day-tab' + (k === appState.selectedScheduleDay ? ' active' : '') + (k === today.dayKey ? ' is-today' : ''), k);
        btn.type = 'button';
        btn.dataset.sday = k;
        btn.title = total ? `${DAY_FULL_NAMES[k]} · ${total} clase(s)` : `${DAY_FULL_NAMES[k]} · libre`;
        if (total) btn.appendChild(createEl('i', 'day-dot'));
        picker.appendChild(btn);
      });
    }

    function openManualClassForm(classObj = null, dayKey = null, index = null) {
      const box = document.getElementById('manualAddClassBox');
      appState.editingClassRef = (classObj && dayKey !== null && index !== null) ? { dayKey, index } : null;
      document.getElementById('manualClassCode').value = classObj ? (classObj.code || '') : '';
      document.getElementById('manualClassName').value = classObj ? (classObj.name || '') : '';
      document.getElementById('manualClassRoom').value = classObj ? (classObj.room || '') : '';
      document.getElementById('manualClassDay').value = dayKey || appState.selectedScheduleDay || getCurrentReferenceTime().dayKey;
      document.getElementById('manualClassStart').value = classObj ? (classObj.start || '14:00') : '14:00';
      document.getElementById('manualClassEnd').value = classObj ? (classObj.end || '16:00') : '16:00';
      document.getElementById('btnDeleteManualClass').classList.toggle('hidden', !appState.editingClassRef);
      box.classList.remove('hidden');
    }

    function renderScheduleContent() {
      const container = document.getElementById('scheduleContent');
      const schedule = visibleSchedule();
      const fileBadge = document.getElementById('activeScheduleFileBadge');
      if (fileBadge) fileBadge.textContent = schedule.sourceLabel || 'Horario Base ESAN';
      if (!container) return;
      if (appState.notchLevel === 2 && appState.activeTab === 'horario') requestAnimationFrame(() => applyL2Dims());
      container.replaceChildren();

      document.getElementById('scheduleDayPickerRow').classList.toggle('hidden', appState.scheduleView !== 'day');
      document.getElementById('scheduleMonthNavRow').classList.toggle('hidden', appState.scheduleView !== 'month');
      renderScheduleDayPicker();
      renderScheduleHero();

      const ref = getCurrentReferenceTime();
      const conflicts = LyraCore.schedule.detectScheduleConflicts(schedule, ref);
      lyraCatInteraction.setConflicts(conflicts.length);
      const dateFor = day => schedule.nextDate?.(ref.dateISO, DAY_KEYS.indexOf(day) - DAY_KEYS.indexOf(ref.dayKey));

      if (conflicts.length > 0 && appState.scheduleView !== 'month') {
        const warn = createEl('div', 'schedule-banner err', `Conflicto de horario: ${conflicts.length} traslape(s) detectado(s) (ej. ${conflicts[0].dayKey}: ${conflicts[0].a.name} y ${conflicts[0].b.name})`);
        warn.style.marginBottom = '8px';
        container.appendChild(warn);
      }

      if (appState.scheduleView === 'day') {
        const dayKey = appState.selectedScheduleDay || ref.dayKey;
        const isToday = dayKey === ref.dayKey;
        const parse = LyraCore.time.parseHHMMToMinutes;
        const list = LyraCore.schedule.getClassesForDay(schedule, dayKey, dateFor(dayKey));
        const gaps = isToday ? LyraCore.schedule.computeFreeGapsToday(visibleSchedule(), ref, 30) : [];
        const fmtDur = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

        if (list.length === 0) {
          const empty = createEl('div', 'sched-empty');
          empty.insertAdjacentHTML('beforeend', '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 15l2 2 4-4"/></svg>');
          empty.appendChild(createEl('div', '', `No hay clases programadas para ${DAY_FULL_NAMES[dayKey]}.`));
          let nextKey = null;
          const baseIdx = DAY_KEYS.indexOf(dayKey);
          for (let off = 1; off <= 7 && !nextKey; off++) {
            const key = DAY_KEYS[(baseIdx + off) % 7];
            if (LyraCore.schedule.getClassesForDay(schedule, key, dateFor(key)).length) nextKey = key;
          }
          if (nextKey) {
            const go = createEl('button', 'btn-ghost-chip', `Ir a ${DAY_FULL_NAMES[nextKey]} →`);
            go.type = 'button';
            go.addEventListener('click', () => { appState.selectedScheduleDay = nextKey; renderScheduleContent(); });
            empty.appendChild(go);
          }
          container.appendChild(empty);
          return;
        }

        const tl = createEl('div', 'tl');
        let order = 0;
        list.forEach((cls, idx) => {
          const sMin = parse(cls.start);
          const eMin = parse(cls.end);
          const row = createEl('div', 'tl-row');
          row.style.setProperty('--i', String(order++));
          if (isToday && sMin !== null && eMin !== null) {
            row.dataset.today = '1';
            row.dataset.s = String(sMin);
            row.dataset.e = String(eMin);
          }
          const time = createEl('div', 'tl-time', cls.start);
          time.appendChild(createEl('small', '', cls.end));
          const rail = createEl('div', 'tl-rail');
          rail.appendChild(createEl('span', 'tl-dot'));
          const card = createEl('div', 'tl-card');
          if (!schedule.readOnly) {
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
            card.title = 'Clic para editar o eliminar bloque';
            const open = () => openManualClassForm(cls, dayKey, idx);
            card.addEventListener('click', open);
            card.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
          }
          const main = createEl('div', 'tl-main');
          main.appendChild(createEl('div', 'tl-name', cls.name));
          const sub = createEl('div', 'tl-sub');
          for (const text of [cls.room, cls.code, sMin !== null && eMin !== null && eMin > sMin ? fmtDur(eMin - sMin) : '']) {
            if (text) sub.appendChild(createEl('span', '', text));
          }
          main.appendChild(sub);
          card.appendChild(main);
          if (isToday) card.appendChild(createEl('span', 'tl-badge'));
          card.appendChild(createEl('span', 'tl-fill'));
          row.append(time, rail, card);
          tl.appendChild(row);

          const nextStart = list[idx + 1] ? parse(list[idx + 1].start) : null;
          const gapAfter = gaps.find(g => g.startMin >= eMin && (!list[idx + 1] || g.endMin <= (nextStart || 9999)));
          if (gapAfter && gapAfter.minutes < 360) {
            const gap = createEl('div', 'tl-row tl-gap');
            gap.style.setProperty('--i', String(order++));
            const gapTime = createEl('div', 'tl-time', gapAfter.start);
            gapTime.appendChild(createEl('small', '', gapAfter.end));
            const gapRail = createEl('div', 'tl-rail');
            gapRail.appendChild(createEl('span', 'tl-dot'));
            const gapCard = createEl('div', 'tl-card');
            gapCard.appendChild(createEl('span', '', `Hueco libre · ${fmtDur(gapAfter.minutes)}`));
            const btnF = createEl('button', 'btn-add-suggestion', 'Focus 30m');
            btnF.type = 'button';
            btnF.addEventListener('click', ev => { ev.stopPropagation(); launchFocusWithPreset(Math.min(30, gapAfter.minutes), null); });
            gapCard.appendChild(btnF);
            gap.append(gapTime, gapRail, gapCard);
            tl.appendChild(gap);
          }
        });
        container.appendChild(tl);
        updateTimelineLive(ref);
      } else if (appState.scheduleView === 'week') {
        const conflictKeys = new Set();
        conflicts.forEach(c => {
          conflictKeys.add(`${c.dayKey}|${c.a.code}|${c.a.start}`);
          conflictKeys.add(`${c.dayKey}|${c.b.code}|${c.b.start}`);
        });

        const grid = createEl('div', 'week-grid');
        const weekStatus = LyraCore.schedule.computeNextClassStatus(schedule, ref);
        const marks = [];
        if (weekStatus.status === 'ongoing') marks.push({ dayKey: ref.dayKey, code: weekStatus.cls.code, start: weekStatus.cls.start, cls: 'is-now' });
        if (weekStatus.upcoming) marks.push({ dayKey: weekStatus.upcoming.dayKey, code: weekStatus.upcoming.code, start: weekStatus.upcoming.start, cls: 'is-next' });
        DAY_KEYS.forEach(dayKey => {
          const blocks = LyraCore.schedule.getClassesForDay(schedule, dayKey, dateFor(dayKey));
          const col = createEl('div', dayKey === ref.dayKey ? 'week-day-col is-today' : 'week-day-col');
          col.style.setProperty('--i', String(DAY_KEYS.indexOf(dayKey)));
          const head = createEl('div', 'week-day-head');
          head.append(createEl('span', '', dateFor(dayKey) ? dayKey + ' ' + dateFor(dayKey).slice(8) : dayKey), createEl('span', '', String(blocks.length)));
          col.appendChild(head);

          if (blocks.length === 0) {
            const freeEl = createEl('div', '', 'Libre');
            freeEl.style.cssText = 'font-size:10px;color:var(--text-dim);padding:6px 2px;';
            col.appendChild(freeEl);
          } else {
            blocks.forEach((b, idx) => {
              const isConf = conflictKeys.has(`${dayKey}|${b.code}|${b.start}`);
              const pill = createEl(schedule.readOnly ? 'div' : 'button', isConf ? 'week-block-pill conflict' : 'week-block-pill');
              pill.title = `${b.name} (${b.start}–${b.end})`;
              const mark = marks.find(m => m.dayKey === dayKey && m.code === b.code && m.start === b.start);
              if (mark) pill.classList.add(mark.cls);
              if (!schedule.readOnly) {
                pill.type = 'button';
                pill.addEventListener('click', () => openManualClassForm(b, dayKey, idx));
              }
              const bName = createEl('div', '', b.name);
              bName.style.cssText = 'font-size:10.5px;font-weight:500;color:var(--text-secondary);line-height:1.28;';
              const bTime = createEl('div', 'font-mono-tech', `${b.start}–${b.end}`);
              bTime.style.cssText = `font-size:9.5px;color:${isConf ? '#fda4af' : '#6ee7b7'};margin-top:2px;`;
              pill.append(bName, bTime);
              col.appendChild(pill);
            });
          }
          grid.appendChild(col);
        });
        container.appendChild(grid);
      } else {
        const cal = LyraCore.time.buildMonthCalendarMatrix(appState.calendarYear, appState.calendarMonth, schedule, appState.tasks, new Date(ref.year, ref.monthIndex, ref.dayOfMonth));
        document.getElementById('scheduleMonthLabel').textContent = cal.monthLabel;

        const wrap = createEl('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        const headRow = createEl('div', 'month-grid font-mono-tech');
        headRow.style.cssText = 'text-align:center;font-size:10px;color:var(--text-dim);';
        DAY_KEYS.forEach(h => headRow.appendChild(createEl('div', '', h)));

        const grid = createEl('div', 'month-grid');
        cal.cells.forEach(c => {
          if (!c.isCurrentMonth) {
            grid.appendChild(createEl('div', 'month-cell out'));
            return;
          }
          const isSel = c.dateISO === appState.selectedCalendarDateISO;
          const cell = createEl('button', `month-cell${c.isToday ? ' today' : ''}${isSel ? ' selected' : ''}`);
          cell.type = 'button';
          cell.addEventListener('click', () => { appState.selectedCalendarDateISO = c.dateISO; renderScheduleContent(); });

          const num = createEl('span', 'font-mono-tech', String(c.day));
          num.style.cssText = `font-size:11px;${c.isToday ? 'font-weight:700;color:#fff;' : 'color:var(--text-muted);'}`;
          const dots = createEl('div');
          dots.style.cssText = 'display:flex;gap:4px;margin-top:4px;';
          if (c.classesCount > 0) {
            const dCls = createEl('span', 'status-dot dot-emerald'); dCls.style.cssText = 'width:5px;height:5px;';
            dots.appendChild(dCls);
          }
          if (c.tasksDue.length > 0) {
            const dTsk = createEl('span', 'status-dot dot-rose'); dTsk.style.cssText = 'width:5px;height:5px;';
            dots.appendChild(dTsk);
          }
          cell.append(num, dots);
          grid.appendChild(cell);
        });
        wrap.append(headRow, grid);

        // Agenda del día seleccionado en Mes
        const selCell = cal.cells.find(c => c.dateISO === appState.selectedCalendarDateISO) || cal.cells.find(c => c.isToday) || cal.cells.find(c => c.isCurrentMonth);
        if (selCell) {
          const detail = createEl('div', 'form-box');
          const dayBlocks = LyraCore.schedule.getClassesForDay(schedule, selCell.weekdayKey, selCell.dateISO);
          const lbl = createEl('div', 'font-mono-tech', `${selCell.dateISO} (${DAY_FULL_NAMES[selCell.weekdayKey]}) · ${dayBlocks.length} clase(s) · ${selCell.tasksDue.length} entrega(s)`);
          lbl.style.cssText = 'font-size:10.5px;color:#bae6fd;';
          detail.appendChild(lbl);
          dayBlocks.forEach(b => detail.appendChild(createEl('div', '', `${b.start}–${b.end} · ${b.name}`)));
          selCell.tasksDue.forEach(t => detail.appendChild(createEl('div', '', `Entrega (${t.priority.toUpperCase()}): ${t.title}`)));
          wrap.appendChild(detail);
        }

        container.appendChild(wrap);
      }
    }

    // ---- Malla Curricular Interactiva ----
    function renderCurriculum() {
      if (window.LyraPreview?.renderCurriculum() || window.LyraDesktop?.showConnectedCurriculum()) return;
      const plan = appState.importedCurriculum;
      const demo = document.getElementById('demoCurriculum');
      const imported = document.getElementById('importedLyraCurriculum');
      const restore = document.getElementById('btnRestoreDemoCurriculum');
      const subtitle = document.getElementById('mallaNodeInsight');
      demo.classList.toggle('hidden', Boolean(plan));
      imported.classList.toggle('hidden', !plan);
      restore.classList.toggle('hidden', !plan);
      if (!plan) {
        imported.replaceChildren();
        subtitle.textContent = 'Plan de ejemplo · Ingeniería en Inteligencia Artificial';
        renderCurriculumGraph();
        return;
      }

      subtitle.textContent = 'Malla local · ' + plan.name;
      const cycles = Map.groupBy(plan.rows, course => Number(course.cycle));
      const total = plan.rows.reduce((sum, course) => sum + Number(course.credits), 0);
      document.getElementById('mallaProgressLabel').textContent = `${plan.rows.length} cursos · ${total.toLocaleString('es-PE')} cr`;
      imported.replaceChildren();
      for (const [cycle, courses] of [...cycles].sort(([a], [b]) => a - b)) {
        const group = createEl('details', 'malla-cycle');
        group.open = cycles.size === 1;
        const name = cycle === 0 ? 'Formación adicional' : `Ciclo ${cycle}`;
        const list = createEl('ul', 'malla-course-list');
        for (const course of courses) {
          const item = createEl('li', '', course.code ? `${course.code} · ${course.name}` : course.name);
          const requirement = course.requirements || 'Requisitos por verificar';
          item.append(createEl('span', 'malla-course-meta', `${course.credits} cr · ${requirement}`));
          list.append(item);
        }
        group.append(createEl('summary', '', `${name} · ${courses.length}`), list);
        imported.append(group);
      }
    }

    function renderCurriculumGraph() {
      const svg = document.getElementById('curriculumGraph');
      if (!svg) return;
      svg.replaceChildren();

      const state = LyraCore.curriculum.computeCurriculumState(DEFAULT_CURRICULUM, appState.curriculumStatuses);
      document.getElementById('mallaProgressLabel').textContent = `${state.approvedCredits}/${state.totalCredits} cr · ${state.progressPct}%`;
      document.getElementById('mallaProgressBarFill').style.width = `${state.progressPct}%`;
      document.querySelectorAll('#mallaFilterGroup .seg-btn').forEach(b => {
        const selected = b.dataset.mfilter === appState.curriculumFilter;
        b.classList.toggle('active', selected); b.setAttribute('aria-pressed', String(selected));
      });

      const NS = 'http://www.w3.org/2000/svg';
      const defs = document.createElementNS(NS, 'defs');
      const marker = document.createElementNS(NS, 'marker');
      marker.setAttribute('id', 'arrowNode');
      marker.setAttribute('viewBox', '0 0 10 10');
      marker.setAttribute('refX', '8');
      marker.setAttribute('refY', '5');
      marker.setAttribute('markerWidth', '5');
      marker.setAttribute('markerHeight', '5');
      marker.setAttribute('orient', 'auto-start-reverse');
      const mPath = document.createElementNS(NS, 'path');
      mPath.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
      mPath.setAttribute('fill', 'rgba(248,250,252,0.38)');
      marker.appendChild(mPath);
      defs.appendChild(marker);
      svg.appendChild(defs);

      const nodeMap = {};
      state.nodes.forEach(n => { nodeMap[n.code] = n; });

      // Dibujar aristas
      state.nodes.forEach(node => {
        node.prereqs.forEach(prCode => {
          const src = nodeMap[prCode];
          if (!src) return;
          const x1 = src.x + 114, y1 = src.y + 22;
          const x2 = node.x - 2, y2 = node.y + 22;
          const midX = (x1 + x2) * 0.5;
          const edge = document.createElementNS(NS, 'path');
          edge.setAttribute('d', `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`);
          const activeLink = appState.selectedCourseCode && (appState.selectedCourseCode === node.code || appState.selectedCourseCode === src.code);
          edge.setAttribute('stroke', activeLink ? 'var(--text-muted)' : 'var(--border-subtle)');
          edge.setAttribute('stroke-width', activeLink ? '2' : '1.3');
          if (node.effectiveStatus === 'locked') edge.setAttribute('stroke-dasharray', '3 3');
          edge.setAttribute('fill', 'none');
          edge.setAttribute('marker-end', 'url(#arrowNode)');
          svg.appendChild(edge);
        });
      });

      const statusPalette = {
        approved:    { tag: 'APROB', tagColor: '#6ee7b7' },
        in_progress: { tag: 'CURSO', tagColor: '#a5b4fc' },
        available:   { tag: 'DISP',  tagColor: '#7dd3fc' },
        locked:      { tag: 'BLOQ',  tagColor: '#71717a' }
      };

      state.nodes.forEach(node => {
        const pal = statusPalette[node.effectiveStatus] || statusPalette.locked;
        const dimmed = appState.curriculumFilter !== 'all' && node.effectiveStatus !== appState.curriculumFilter;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'malla-node');
        g.setAttribute('data-code', node.code);
        g.setAttribute('data-effective', node.effectiveStatus);
        g.setAttribute('transform', `translate(${node.x}, ${node.y})`);
        g.style.cursor = 'pointer';
        if (dimmed) g.style.opacity = '0.70';

        const rect = document.createElementNS(NS, 'rect');
        rect.setAttribute('width', '114');
        rect.setAttribute('height', '44');
        rect.setAttribute('rx', '9');
        rect.setAttribute('fill', 'var(--bg-card)');
        rect.setAttribute('stroke', 'var(--border-subtle)');
        rect.setAttribute('stroke-width', '1');
        if (appState.selectedCourseCode === node.code) rect.setAttribute('fill', 'var(--bg-card-hover)');
        if (node.effectiveStatus === 'locked') rect.setAttribute('stroke-dasharray', '4 3');

        const tCode = document.createElementNS(NS, 'text');
        tCode.setAttribute('x', '9'); tCode.setAttribute('y', '16');
        tCode.setAttribute('fill', 'var(--text-muted)');
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx','102'); dot.setAttribute('cy','13'); dot.setAttribute('r','3'); dot.setAttribute('fill', pal.tagColor);
        tCode.setAttribute('font-family', 'Cascadia Code, monospace');
        tCode.setAttribute('font-size', '8.2');
        tCode.textContent = `${node.code} · ${pal.tag}`;

        const tName = document.createElementNS(NS, 'text');
        tName.setAttribute('x', '9'); tName.setAttribute('y', '31');
        tName.setAttribute('fill', 'var(--text-secondary)');
        tName.setAttribute('font-family', 'Segoe UI, sans-serif');
        tName.setAttribute('font-size', '9.6');
        tName.setAttribute('font-weight', '600');
        tName.textContent = node.name.length > 16 ? node.name.slice(0, 15) + '…' : node.name;

        g.append(rect, dot, tCode, tName);
        g.setAttribute('aria-pressed', String(appState.selectedCourseCode === node.code));
        g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0');
        g.setAttribute('aria-label', node.name + ', ' + pal.tag);
        g.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            g.dispatchEvent(new Event('click'));
            svg.querySelector('[data-code="' + node.code + '"]')?.focus();
          }
        });
        g.addEventListener('mouseenter', () => {
          document.getElementById('mallaNodeInsight').textContent = `${node.code} · ${node.name} (${node.credits} cr · Ciclo ${node.cycle})`;
          appState.overrideGazeX = ((node.x + 57) / 710) * 1.4 - 0.7;
          appState.overrideGazeY = ((node.y + 22) / 245) * 1.0 - 0.5;
          wakeRenderLoop();
        });
        g.addEventListener('click', () => {
          appState.selectedCourseCode = node.code;
          renderCurriculumGraph();
          renderCurriculumInspector(node);
          if (node.prereqs.length) lyraCatInteraction.play('requisito');
        });
        svg.appendChild(g);
      });

      if (appState.selectedCourseCode && nodeMap[appState.selectedCourseCode]) {
        renderCurriculumInspector(nodeMap[appState.selectedCourseCode]);
      }
    }

    function renderCurriculumInspector(node) {
      const title = document.getElementById('mallaInspectorTitle');
      const meta = document.getElementById('mallaInspectorMeta');
      const actions = document.getElementById('mallaInspectorActions');
      if (!node || !title || !meta || !actions) return;

      title.textContent = `${node.code} · ${node.name} (${node.credits} créditos · Ciclo ${node.cycle})`;
      const nameOf = code => DEFAULT_CURRICULUM.find(course => course.code === code)?.name || code;
      const reqStr = node.prereqs.length ? `Requiere: ${node.prereqs.map(nameOf).join(', ')}` : 'Sin prerrequisitos';
      const unlStr = node.unlocks.length ? `Abre: ${node.unlocks.map(nameOf).join(', ')}` : 'Abre: ningún curso vinculado';
      const blkStr = node.blockedBy.length ? ` · Faltan: ${node.blockedBy.map(nameOf).join(', ')}` : '';
      meta.textContent = `${reqStr} · ${unlStr}${blkStr}`;
      actions.classList.remove('hidden');
    }

    // ---- Chat Study Advisor ----
    const AI_MOODS = {
      idle: 'Listo para ayudarte', typing: 'Te leo…', thinking: 'Pensando…', calm_wake: 'Aquí tienes',
      urgent: '¡Ojo con esto!', coffee: 'Mira tus ratos libres', reading: 'Revisando tus cursos',
      focus: 'Vamos a enfocarnos', celebrate: '¡Bien hecho!', cozy: 'Aquí estoy contigo',
      drowsy: 'Me dio sueñito…', startled: '¡Uy! Algo falló', offline: 'Sin conexión'
    };
    let aiPending = null;
    const AI_GREETING = '¿En qué te ayudo hoy?';
    // Declaradas como funciones porque el estado inicial las usa antes de llegar aquí.
    function newThreadId() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }

    function restoredThreads(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(t => t && typeof t.id === 'string' && Array.isArray(t.messages)
        && (t.mode === 'basic' || t.mode === 'local')).slice(0, 20);
    }

    function saveChatThread(mode, id, messages, turns = 0) {
      const first = messages.find(m => m.role === 'user');
      if (!first) return;
      appState.chatThreads = [{
        id, mode, turns, updatedAt: Date.now(), title: first.text.slice(0, 70), messages: messages.slice(-30)
      }, ...appState.chatThreads.filter(t => t.id !== id)].slice(0, 20);
      persistAppState();
    }

    // Conserva una conversación guardada por la versión anterior.
    function keepCurrentChat() {
      if (!appState.chatThreads.some(t => t.id === appState.chatThreadId))
        saveChatThread('basic', appState.chatThreadId, appState.chatHistory);
    }

    function activeThreadId() {
      return appState.chatThreadId;
    }

    function startNewChat() {
      endAiThinking();
      keepCurrentChat();
      showChatHistoryList(false);
      appState.chatThreadId = newThreadId();
      appState.chatHistory = [{ role: 'ai', text: AI_GREETING, actions: [] }];
      persistAppState();
      renderChatHistory();
    }

    function openChatThread(thread) {
      endAiThinking();
      keepCurrentChat();
      if (thread.mode === 'basic') {
        appState.chatHistory = thread.messages.slice();
        appState.chatThreadId = thread.id;
        persistAppState();
      }
      showChatHistoryList(false);
      renderChatHistory();
    }

    function deleteChatThread(id) {
      if (id === appState.chatThreadId) {
        appState.chatThreadId = newThreadId();
        appState.chatHistory = [{ role: 'ai', text: AI_GREETING, actions: [] }];
      }
      appState.chatThreads = appState.chatThreads.filter(t => t.id !== id);
      persistAppState();
      renderChatHistory();
      renderChatThreadList();
    }

    function chatDateLabel(time) {
      const date = new Date(time);
      const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86400000);
      if (days === 0) return `Hoy ${date.toLocaleTimeString(LyraLanguage.locale(), { hour: '2-digit', minute: '2-digit', hour12: false })}`;
      if (days === 1) return 'Ayer';
      return date.toLocaleDateString(LyraLanguage.locale(), { day: 'numeric', month: 'short' });
    }

    function renderChatThreadList() {
      const list = document.getElementById('aiHistoryList');
      list.replaceChildren();
      if (!appState.chatThreads.length) list.appendChild(createEl('p', 'ai-history-empty', 'Aún no tienes chats guardados.'));
      const modeNames = { local: 'Modelo local', personal: 'Mi clave API', system: 'Servicio de Lyra' };
      for (const thread of appState.chatThreads) {
        const row = createEl('div', 'ai-history-row');
        const open = createEl('button', 'ai-history-open');
        open.type = 'button';
        if (thread.id === activeThreadId()) open.setAttribute('aria-current', 'true');
        const meta = [chatDateLabel(thread.updatedAt), modeNames[thread.mode]].filter(Boolean).join(' · ');
        open.append(createEl('span', 'ai-history-title', thread.title), createEl('span', 'ai-history-meta', meta));
        open.addEventListener('click', () => openChatThread(thread));
        const remove = createEl('button', 'ai-history-delete'); remove.append(lyraGlyph('delete'));
        remove.type = 'button';
        remove.setAttribute('aria-label', `Borrar chat: ${thread.title}`);
        remove.addEventListener('click', () => {
          if (remove.dataset.confirm) return deleteChatThread(thread.id);
          remove.dataset.confirm = '1';
          remove.textContent = '¿Borrar?';
        });
        remove.addEventListener('blur', () => { delete remove.dataset.confirm; remove.replaceChildren(lyraGlyph('delete')); });
        row.append(open, remove);
        list.appendChild(row);
      }
    }

    function showChatHistoryList(open) {
      const panel = document.getElementById('tab-asistente');
      panel.classList.toggle('show-history', open);
      document.getElementById('btnChatHistory').setAttribute('aria-pressed', String(open));
      document.getElementById('aiHistory').hidden = !open;
      if (open) { keepCurrentChat(); renderChatThreadList(); }
    }

    // El gato reacciona según lo que se pidió y lo que se respondió.
    function aiReactionFor(prompt, answer = '') {
      const plain = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const q = plain(prompt);
      if (/cansad|estres|triste|abrumad|ansios|agotad|no puedo mas/.test(q)) return 'cozy';
      if (/dormir|sueno|siesta/.test(q)) return 'drowsy';
      if (/gracias|genial|excelente|termine|aprobe|lo logre|complete/.test(q)) return 'celebrate';
      if (/vencida|choque\(s\)|¡ojo/.test(String(answer).toLowerCase())) return 'urgent';
      if (/hueco|libre|descans|cafe|ventana/.test(q)) return 'coffee';
      if (/malla|curso|credito|horario|semana|carga|clase/.test(q)) return 'reading';
      if (/focus|enfo|concentr|estudi|prioriz|priorid|entrega|tarea/.test(q)) return 'focus';
      return 'calm_wake';
    }

    // Frases sueltas (saludo, gracias, cansancio) sin consulta académica.
    function aiSmallTalk(prompt) {
      const q = prompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (/tarea|entrega|prioriz|hueco|libre|malla|curso|horario|semana|carga|clase|focus|estudi|credito/.test(q)) return null;
      const reply = (text, actions = []) => ({ text, actions });
      if (/cansad|estres|triste|abrumad|ansios|agotad|no puedo mas/.test(q))
        return reply('Va, sin presión. Un bloque corto o una pausa también cuentan.',
          [{ type: 'start-focus', label: 'Solo 10 minutos', payload: { minutes: 10 } }]);
      if (/dormir|sueno|siesta/.test(q)) return reply('Descansar también es parte del plan. Mañana lo retomamos.');
      if (/gracias|genial|excelente|termine|aprobe|lo logre|complete/.test(q)) return reply('¡Bien! Aquí estoy para lo que sigue.');
      if (/^\W*(hola|buenas|buenos dias|hey|miau)\W*$/.test(q)) return reply('¡Hola! ¿Vemos tus pendientes, un hueco libre o tu malla?');
      return null;
    }

    function setAiMoodUI(stateName) {
      const panel = document.getElementById('tab-asistente');
      const text = document.getElementById('aiMoodText');
      if (!panel || !text) return;
      const mood = stateName === 'idle' && appState.isInputFocused ? 'typing' : (AI_MOODS[stateName] ? stateName : 'idle');
      panel.dataset.mood = mood;
      if (text.textContent !== AI_MOODS[mood]) text.textContent = AI_MOODS[mood];
    }

    function forceCatState(state, options = {}) {
      animMachine.lockUntil = 0;
      animMachine.queuedState = null;
      animMachine.onCompleteCallback = null;
      requestCatState(state, { forceOverrideSleep: true, ...options });
    }

    function beginAiThinking(prompt = null) {
      showChatHistoryList(false);
      aiPending = { prompt };
      lyraCatInteraction.refreshStatus();
      forceCatState('thinking', { lockMs: 180000 });
      renderChatHistory();
    }

    function endAiThinking(reaction) {
      if (!aiPending) return;
      aiPending = null;
      lyraCatInteraction.refreshStatus();
      renderChatHistory();
      if (reaction) forceCatState(reaction, { lockMs: 4200 });
      else forceCatState(resolveDefaultRestingState());
    }

    function renderChatHistory() {
      const box = document.getElementById('chatMessages');
      if (!box) return;
      box.replaceChildren();
      const messages = appState.chatHistory;
      messages.forEach(msg => appendChatMessageNode(box, msg.role, msg.text, msg.actions || []));
      if (!messages.length && !aiPending) appendChatMessageNode(box, 'ai', AI_GREETING);
      if (aiPending) {
        if (aiPending.prompt) appendChatMessageNode(box, 'user', aiPending.prompt);
        box.appendChild(createEl('div', 'ai-thinking ai-shimmer', 'Pensando…'));
        wakeRenderLoop();
      }
      box.scrollTop = box.scrollHeight;
    }

    function appendChatMessageNode(container, role, plainText, actions = []) {
      if (role === 'user') {
        const wrap = createEl('div', 'chat-msg-user-wrap');
        wrap.appendChild(createEl('div', 'chat-bubble-user', plainText));
        container.appendChild(wrap);
        return;
      }
      const wrap = createEl('div', 'chat-msg-ai-wrap');
      const bubble = createEl('div', 'chat-bubble-ai');
      bubble.appendChild(createEl('div', '', plainText));

      if (Array.isArray(actions) && actions.length > 0) {
        const row = createEl('div', 'chat-actions-row');
        actions.forEach(act => {
          const btn = createEl('button', 'btn-add-suggestion', act.label);
          btn.type = 'button';
          btn.dataset.advisorAct = act.type;
          btn.dataset.advisorPayload = JSON.stringify(act.payload || {});
          row.appendChild(btn);
        });
        bubble.appendChild(row);
      }
      wrap.appendChild(bubble);
      container.appendChild(wrap);
    }

    // =========================================================================
    // 8. MOD FOCUS PERSONALIZABLE + VINCULACIÓN CON TAREAS
    // =========================================================================
    function setFocusProactiveAlert(message, isSuper = false) {
      if (window.LyraQuickSettings?.isQuiet()) return;
      appState.focusAlertCalloutText = message;
      appState.focusAlertCalloutSuper = isSuper;
      const box = document.getElementById('focusProactiveAlertBox');
      const dot = document.getElementById('focusProactiveAlertDot');
      const txt = document.getElementById('focusProactiveAlertText');
      if (!box || !dot || !txt) return;
      if (!message || !appState.showCatComments) { box.classList.add('hidden'); return; }
      box.classList.remove('hidden', 'super');
      if (isSuper) box.classList.add('super');
      dot.className = `status-dot ${isSuper ? 'dot-lime' : 'dot-amber'}`;
      txt.textContent = message;
    }

    function updateCompactFocusProgress() {
      window.LyraDesktop?.focusUpdate();
      const track = document.getElementById('pillFocusTrack');
      const fill = document.getElementById('pillFocusFill');
      const { pomodoroRunning, focusPhaseRemainingSeconds: remaining, focusPhaseTotalSeconds: total } = appState;
      track.classList.toggle('hidden', !pomodoroRunning && remaining >= total);
      fill.classList.toggle('break', appState.focusPhase === 'break_mid');
      fill.style.width = (total > 0 ? Math.max(0, Math.min(100, remaining / total * 100)) : 0) + '%';
    }

    function updatePomodoroDisplay() {
      const { plan, remainingCycle } = LyraCore.focus.computeFocusDisplayState(appState);
      const formattedPhaseTime = formatTime(appState.focusPhaseRemainingSeconds);
      const formattedCycleRem = formatTime(remainingCycle);

      document.getElementById('pomodoroDisplay').textContent = formattedPhaseTime;
      document.getElementById('focusNavMini').textContent = formattedPhaseTime;
      document.getElementById('focusCycleRemainingChip').textContent = `Restante ciclo: ${formattedCycleRem}`;

      // Nivel 1 & Barra de tareas live progress
      const l1Btn = document.getElementById('btnLevel1QuickFocus');
      const l1Track = document.getElementById('level1FocusMiniTrack');
      const l1Fill = document.getElementById('level1FocusMiniProgress');
      const tbChip = document.getElementById('taskbarFocusChip');
      if (l1Btn) {
        l1Btn.classList.toggle('active-lime', appState.pomodoroRunning);
        l1Btn.replaceChildren(lyraGlyph(appState.pomodoroRunning ? 'pause' : 'play'), appState.pomodoroRunning ? formattedPhaseTime : 'Focus');
      }
      if (l1Track && l1Fill) {
        const showTrack = appState.pomodoroRunning || appState.focusPhaseRemainingSeconds < appState.focusPhaseTotalSeconds;
        l1Track.classList.toggle('hidden', !showTrack);
        const pct = appState.focusPhaseTotalSeconds > 0 ? Math.round(((appState.focusPhaseTotalSeconds - appState.focusPhaseRemainingSeconds) / appState.focusPhaseTotalSeconds) * 100) : 0;
        l1Fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      }
      if (tbChip) {
        tbChip.classList.toggle('hidden', !appState.pomodoroRunning);
        tbChip.replaceChildren(lyraGlyph(appState.focusPhase === 'break_mid' ? 'cup' : 'focus'), formattedPhaseTime);
      }

      document.querySelectorAll('#studyPresetsRow .focus-preset-chip').forEach(b => b.classList.toggle('active', Number(b.dataset.studyMin) === appState.focusStudyMinutes));
      const studyInput = document.getElementById('customStudyMinutesInput');
      if (studyInput && Number(studyInput.value) !== appState.focusStudyMinutes) studyInput.value = String(appState.focusStudyMinutes);

      const breakToggleBtn = document.getElementById('breakOptionalToggleBtn');
      const breakStateLabel = document.getElementById('breakOptionalStateLabel');
      const breakInput = document.getElementById('customBreakMinutesInput');
      if (breakToggleBtn) breakToggleBtn.classList.toggle('on', appState.focusBreakEnabled);
      if (breakStateLabel) {
        breakStateLabel.textContent = appState.focusBreakEnabled ? 'Opcional · ON' : 'Opcional · OFF';
        breakStateLabel.style.color = appState.focusBreakEnabled ? '#fde68a' : 'var(--text-dim)';
      }
      document.querySelectorAll('#breakPresetsRow .focus-preset-chip').forEach(b => {
        b.disabled = !appState.focusBreakEnabled;
        b.style.opacity = appState.focusBreakEnabled ? '1' : '0.4';
        b.classList.toggle('active', appState.focusBreakEnabled && Number(b.dataset.breakMin) === appState.focusBreakMinutes);
      });
      if (breakInput) {
        breakInput.disabled = !appState.focusBreakEnabled;
        if (Number(breakInput.value) !== appState.focusBreakMinutes) breakInput.value = String(appState.focusBreakMinutes);
      }

      const splitBadge = document.getElementById('studySplitBadge');
      const formulaText = document.getElementById('focusTotalFormulaText');
      const distHint = document.getElementById('focusDistributionHint');
      const slotPart1 = document.getElementById('segSlotPart1');
      const slotBreak = document.getElementById('segSlotBreak');
      const slotPart2 = document.getElementById('segSlotPart2');
      const fillPart1 = document.getElementById('segFillPart1');
      const fillBreak = document.getElementById('segFillBreak');
      const fillPart2 = document.getElementById('segFillPart2');
      const legPart1 = document.getElementById('legendPart1');
      const legBreak = document.getElementById('legendBreak');
      const legPart2 = document.getElementById('legendPart2');

      if (plan.hasBreak) {
        splitBadge.textContent = `${formatTime(plan.part1Sec)} + ${formatTime(plan.part2Sec)}`;
        formulaText.textContent = `Estudio (${appState.focusStudyMinutes} min) + Descanso (${appState.focusBreakMinutes} min) = Total: ${appState.focusStudyMinutes + appState.focusBreakMinutes} min`;
        distHint.textContent = `Uniforme: ${formatTime(plan.part1Sec)} estudio → ${formatTime(plan.breakSec)} café → ${formatTime(plan.part2Sec)} estudio`;
        slotPart1.style.flexGrow = String(Math.max(1, plan.part1Sec));
        slotBreak.classList.remove('hidden'); slotBreak.style.flexGrow = String(Math.max(1, plan.breakSec));
        slotPart2.classList.remove('hidden'); slotPart2.style.flexGrow = String(Math.max(1, plan.part2Sec));

        const p1Prog = appState.focusPhase === 'study_part1' ? ((plan.part1Sec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.part1Sec)) * 100 : 100;
        const brkProg = appState.focusPhase === 'study_part1' ? 0 : (appState.focusPhase === 'break_mid' ? ((plan.breakSec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.breakSec)) * 100 : 100);
        const p2Prog = appState.focusPhase === 'study_part2' ? ((plan.part2Sec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.part2Sec)) * 100 : 0;

        fillPart1.style.width = `${Math.max(0, Math.min(100, p1Prog))}%`;
        fillBreak.style.width = `${Math.max(0, Math.min(100, brkProg))}%`;
        fillPart2.style.width = `${Math.max(0, Math.min(100, p2Prog))}%`;
        legPart1.textContent = `1ª mitad: ${formatTime(plan.part1Sec)}`;
        legBreak.classList.remove('hidden'); legBreak.textContent = `Descanso: ${formatTime(plan.breakSec)}`;
        legPart2.classList.remove('hidden'); legPart2.textContent = `2ª mitad: ${formatTime(plan.part2Sec)}`;
      } else {
        splitBadge.textContent = 'Continuo';
        formulaText.textContent = `Estudio continuo (${appState.focusStudyMinutes} min) · Sin descanso`;
        distHint.textContent = `Bloque uniforme continuo de ${formatTime(plan.studyTotalSec)}`;
        slotPart1.style.flexGrow = '1';
        slotBreak.classList.add('hidden'); slotPart2.classList.add('hidden');
        const singleProg = ((plan.studyTotalSec - appState.focusPhaseRemainingSeconds) / Math.max(1, plan.studyTotalSec)) * 100;
        fillPart1.style.width = `${Math.max(0, Math.min(100, singleProg))}%`;
        legPart1.textContent = `Estudio continuo: ${formatTime(plan.studyTotalSec)}`;
        legBreak.classList.add('hidden'); legPart2.classList.add('hidden');
      }

      const phasePill = document.getElementById('focusActivePhasePill');
      const phaseDot = document.getElementById('focusActivePhaseDot');
      const phaseLabel = document.getElementById('focusActivePhaseLabel');
      const skipBreakBtn = document.getElementById('pomodoroSkipBreakBtn');
      phasePill.classList.remove('study', 'coffee');
      if (appState.focusPhase === 'break_mid') {
        phasePill.classList.add('coffee'); phaseDot.className = 'status-dot dot-amber';
        phaseLabel.textContent = 'Fase 2/3 · Descanso libre (Mitad)'; skipBreakBtn.classList.remove('hidden');
      } else if (appState.focusPhase === 'study_part1') {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Fase 1/3 · Estudio (1ª mitad)'; skipBreakBtn.classList.add('hidden');
      } else if (appState.focusPhase === 'study_part2') {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Fase 3/3 · Estudio (2ª mitad)'; skipBreakBtn.classList.add('hidden');
      } else {
        phasePill.classList.add('study'); phaseDot.className = 'status-dot dot-lime';
        phaseLabel.textContent = 'Bloque único · Estudio continuo'; skipBreakBtn.classList.add('hidden');
      }

      const dailyPct = Math.min(100, Math.round((appState.dailyStudiedMinutes / Math.max(1, appState.dailyGoalMinutes)) * 100));
      document.getElementById('dailyStudyProgressText').textContent = `Hoy: ${appState.dailyStudiedMinutes}/${appState.dailyGoalMinutes}m`;
      document.getElementById('dailyStudyProgressFill').style.width = `${dailyPct}%`;
      document.querySelectorAll('#dailyGoalPresetsGroup .seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.goalMin) === appState.dailyGoalMinutes));

      const soundButton = document.getElementById('focusSoundToggleBtn');
      soundButton.setAttribute('aria-label', 'Sonido de Focus');
      soundButton.setAttribute('aria-pressed', String(appState.focusSoundEnabled));
      const soundIcon = appState.focusSoundEnabled ? 'sound' : 'mute';
      if (soundButton.dataset.icon !== soundIcon) {
        soundButton.dataset.icon = soundIcon;
        soundButton.replaceChildren(lyraGlyph(soundIcon));
      }
      document.getElementById('focusSpeedActiveChip').classList.toggle('hidden', appState.focusSpeedMultiplier === 1);
      document.getElementById('focusSpeed1xBtn').classList.toggle('active', appState.focusSpeedMultiplier === 1);
      document.getElementById('focusSpeed30xBtn').classList.toggle('active', appState.focusSpeedMultiplier === 30);

      const histEl = document.getElementById('focusHistoryList');
      const today = appState.focusHistory.filter(item => item.date === appState.focusDay);
      histEl.textContent = today.length > 0
        ? `Sesiones hoy (${appState.completedSessions}): ${today.slice(0, 3).map(h => `${h.minutes}m${h.taskTitle ? ` (${String(h.taskTitle).slice(0, 14)})` : ''}`).join(' · ')}`
        : 'Aún no has completado una sesión hoy.';

      updateCompactFocusProgress();
      applyStateVisualBadges(animMachine.currentState);
      window.dispatchEvent(new Event('lyra:demo-focus-updated'));
    }

    function resetFocusCycleToStart(keepPaused = true) {
      appState.focusFinished = false;
      if (keepPaused) stopPomodoroTimer({ terminal: true });
      const plan = LyraCore.focus.getFocusPlanBreakdown(appState.focusStudyMinutes, appState.focusBreakEnabled, appState.focusBreakMinutes);
      appState.focusPhase = plan.hasBreak ? 'study_part1' : 'study_single';
      appState.focusPhaseTotalSeconds = plan.part1Sec;
      appState.focusPhaseRemainingSeconds = plan.part1Sec;
      appState.focusAlertSentForPhase = false;
      appState.focusResetConfirmArmed = false;
      document.getElementById('pomodoroResetBtn').textContent = 'Reiniciar';
      setFocusProactiveAlert('');
      document.getElementById('pomodoroToggleBtn').textContent = appState.pomodoroRunning ? 'Pausar' : 'Iniciar';
      updatePomodoroDisplay();
    }

    function applyCustomFocusConfig({ studyMinutes, breakEnabled, breakMinutes }) {
      if (typeof studyMinutes === 'number' && Number.isFinite(studyMinutes)) appState.focusStudyMinutes = Math.max(1, Math.min(180, Math.round(studyMinutes)));
      if (typeof breakEnabled === 'boolean') appState.focusBreakEnabled = breakEnabled;
      if (typeof breakMinutes === 'number' && Number.isFinite(breakMinutes)) appState.focusBreakMinutes = Math.max(1, Math.min(60, Math.round(breakMinutes)));
      persistAppState();
      resetFocusCycleToStart(true);
      if (appState.activeTab === 'focus') requestCatState('focus', { forceOverrideSleep: true });
    }

    function stopPomodoroTimer({ terminal = false } = {}) {
      const wasRunning = appState.pomodoroRunning;
      if (appState.pomodoroInterval) { clearInterval(appState.pomodoroInterval); appState.pomodoroInterval = null; }
      appState.pomodoroRunning = false;
      if (terminal || wasRunning) lyraCatInteraction.setPaused(!terminal);
      if (wasRunning && !terminal) lyraCatInteraction.play('pausa');
      updatePomodoroDisplay();
    }

    function triggerProactiveFocusPhaseCheck() {
      const D = appState.focusPhaseTotalSeconds;
      const rem = appState.focusPhaseRemainingSeconds;
      if (rem <= 0) return;
      const warnThreshold = D >= 180 ? 60 : Math.max(6, Math.floor(D * 0.25));
      if (!appState.focusAlertSentForPhase && rem <= warnThreshold) {
        appState.focusAlertSentForPhase = true;
        if (appState.focusPhase === 'study_part1') {
          setFocusProactiveAlert(`¡Se acerca tu descanso de mitad! (${formatTime(rem)})`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('El descanso de mitad empieza pronto', false, { title: 'Prepárate', icon: 'cup' });
          requestCatState('urgent', { lockMs: 2200, forceOverrideSleep: true, customCaption: '¡Ya casi toca descanso! ', nextAfterLock: 'focus' });
        } else if (appState.focusPhase === 'break_mid') {
          setFocusProactiveAlert(`¡El descanso termina pronto! Vuelve el estudio en ${formatTime(rem)}`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Ya casi reinicia la 2ª mitad', false, { title: 'Prepárate', icon: 'notas' });
          requestCatState('urgent', { lockMs: 2100, forceOverrideSleep: true, customCaption: '¡Vuelve el estudio pronto!', nextAfterLock: 'coffee' });
        } else {
          setFocusProactiveAlert(`¡Recta final! Ya casi completas tus ${appState.focusStudyMinutes} min`, false);
          if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Último esfuerzo, ya casi terminas', false, { title: 'Recta final', icon: 'focus' });
          requestCatState('urgent', { lockMs: 2300, forceOverrideSleep: true, customCaption: '¡Recta final! ', nextAfterLock: 'focus' });
        }
      }
    }

    function advanceFocusPhaseOrComplete() {
      const plan = LyraCore.focus.getFocusPlanBreakdown(appState.focusStudyMinutes, appState.focusBreakEnabled, appState.focusBreakMinutes);
      appState.focusAlertSentForPhase = false;

      if (appState.focusPhase === 'study_part1' && plan.hasBreak) {
        appState.focusPhase = 'break_mid';
        appState.focusPhaseTotalSeconds = plan.breakSec;
        appState.focusPhaseRemainingSeconds = plan.breakSec;
        playFocusChime('phase');
        setFocusProactiveAlert(`Mitad alcanzada · Disfruta ${appState.focusBreakMinutes} min de descanso`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`Descanso libre de ${appState.focusBreakMinutes} min`, false, { title: 'Mitad alcanzada', icon: 'cup' });
        requestCatState('coffee', { forceOverrideSleep: true, customCaption: 'Mitad alcanzada · Descanso ' });
        window.LyraDesktop?.phaseAlert('Hora de descansar');
        updatePomodoroDisplay();
        return;
      }
      if (appState.focusPhase === 'break_mid') {
        appState.focusPhase = 'study_part2';
        appState.focusPhaseTotalSeconds = plan.part2Sec;
        appState.focusPhaseRemainingSeconds = plan.part2Sec;
        playFocusChime('phase');
        setFocusProactiveAlert(`¡Descanso terminado! Comienza la 2ª mitad (${formatTime(plan.part2Sec)})`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback('Empieza la 2ª mitad de estudio', false, { title: 'Vuelta al estudio', icon: 'focus' });
        requestCatState('urgent', { lockMs: 1900, forceOverrideSleep: true, customCaption: '¡Empieza 2ª mitad!', nextAfterLock: 'focus' });
        window.LyraDesktop?.phaseAlert('Hora de continuar');
        updatePomodoroDisplay();
        return;
      }

      stopPomodoroTimer({ terminal: true });
      document.getElementById('pomodoroToggleBtn').textContent = 'Iniciar';
      playFocusChime('complete');

      const now = new Date();
      refreshFocusDay(now);
      const studiedNow = appState.focusStudyMinutes;
      appState.completedSessions += 1;
      appState.focusFinished = true;
      appState.dailyStudiedMinutes += studiedNow;

      let targetTask = appState.focusTargetTaskId ? appState.tasks.find(t => t.id === appState.focusTargetTaskId) : null;
      if (targetTask) targetTask.focusMinutesSpent = (targetTask.focusMinutesSpent || 0) + studiedNow;
      appState.focusHistory.unshift({
        minutes: studiedNow, taskTitle: targetTask?.title || '', date: appState.focusDay,
        at: LyraCore.time.minutesToHHMM(now.getHours() * 60 + now.getMinutes())
      });

      appState.focusPhase = plan.hasBreak ? 'study_part1' : 'study_single';
      appState.focusPhaseTotalSeconds = plan.part1Sec;
      appState.focusPhaseRemainingSeconds = plan.part1Sec;
      persistAppState();
      renderTasks();

      lyraCatInteraction.play('medalla', { hold: 260, priority: 2 });
      window.LyraDesktop?.phaseAlert('Sesión completada');
      const isOver25 = studiedNow > 25;
      const doneAction = (targetTask && !targetTask.done) ? {
        actionLabel: 'Marcar hecha',
        onAction: () => { targetTask.done = true; persistAppState(); renderTasks(); hideNotchFeedback(); lyraCatInteraction.play('tacha'); }
      } : {};

      if (isOver25) {
        setFocusProactiveAlert(`¡Meta de 25 minutos cumplida! (${studiedNow}m) · Cat_v2 está saltando de emoción`, true);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`${studiedNow} min acumulados hoy`, false, { title: '¡Meta +25 min lograda!', icon: 'check', ...doneAction });
        requestCatState('celebrate', { lockMs: 4200, forceOverrideSleep: true, superCelebrate: true, customCaption: `¡Meta de 25 minutos lograda! (${studiedNow}m) `, nextAfterLock: resolveDefaultRestingState() });
      } else {
        setFocusProactiveAlert(`¡Sesión de ${studiedNow} min completada!`, false);
        if (!window.LyraQuickSettings?.isQuiet()) showNotchFeedback(`${studiedNow} min completados`, false, { title: 'Bloque completado', icon: 'asistente', ...doneAction });
        requestCatState('celebrate', { lockMs: 2200, forceOverrideSleep: true, superCelebrate: false, customCaption: `¡Bloque de ${studiedNow}m completado! `, nextAfterLock: resolveDefaultRestingState() });
      }
      updatePomodoroDisplay();
    }

    function startPomodoroTimer() {
      if (appState.pomodoroRunning) return;
      clearSleepBridgeTimers();
      appState.pomodoroRunning = true;
      appState.focusFinished = false;
      lyraCatInteraction.setPaused(false);
      document.getElementById('pomodoroToggleBtn').textContent = 'Pausar';
      if (appState.focusPhase === 'break_mid') {
        setFocusProactiveAlert('Descanso activo en la mitad de tu sesión', false);
        requestCatState('coffee', { forceOverrideSleep: true });
      } else {
        setFocusProactiveAlert(appState.focusPhase === 'study_part1' ? 'Enfoque activo · 1ª mitad' : (appState.focusPhase === 'study_part2' ? 'Enfoque activo · 2ª mitad' : 'Enfoque continuo activo'), false);
        requestCatState('focus', { forceOverrideSleep: true });
      }
      updatePomodoroDisplay();

      appState.pomodoroInterval = setInterval(() => {
        const step = appState.focusSpeedMultiplier;
        for (let i = 0; i < step; i++) {
          if (!appState.pomodoroRunning) break;
          if (appState.focusPhaseRemainingSeconds > 1) {
            appState.focusPhaseRemainingSeconds -= 1;
            triggerProactiveFocusPhaseCheck();
          } else {
            appState.focusPhaseRemainingSeconds = 0;
            advanceFocusPhaseOrComplete();
            break;
          }
        }
        updatePomodoroDisplay();
      }, 1000);
    }

    function launchFocusWithPreset(minutes, taskId = null) {
      if (taskId) appState.focusTargetTaskId = Number(taskId);
      setNotchLevel(2);
      switchTab('focus');
      applyCustomFocusConfig({ studyMinutes: minutes });
      startPomodoroTimer();
    }
