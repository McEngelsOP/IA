    // =========================================================================
    // 5. GEOMETRÍA Y RENDER DE CAT_V2 (FIEL A 1.jpg - 7.jpg)
    // =========================================================================
    window.addEventListener('resize', () => {
      if (!window.LyraTauriBridge.isTauri && appState.notchLevel === 2) syncNotchSizeClasses();
      if (document.getElementById('catTopButton')) wakeRenderLoop();
    });

    const animMachine = { currentState: 'idle', lockUntil: 0, queuedState: null, onCompleteCallback: null };
    const renderLoopController = { rafId: null, isPaused: false, lastFrameTime: performance.now() };
    const stateMetadata = {
      idle:      { label: 'Observando tu entorno',    dot: 'dot-white' },
      thinking:  { label: 'Analizando ideas...',      dot: 'dot-sky' },
      dizzy:     { label: '¡Me mareo con tanto giro!', dot: 'dot-sky' },
      cozy:      { label: 'Modo esponjoso y tibio ~', dot: 'dot-amber' },
      drowsy:    { label: 'Bostezando de sueño ~',    dot: 'dot-indigo' },
      sleep:     { label: 'Tomando su siesta',        dot: 'dot-indigo' },
      startled:  { label: '¡Miau! ¡Qué susto!',       dot: 'dot-rose' },
      mischief:  { label: '¿Por qué me despiertas?',  dot: 'dot-amber' },
      calm_wake: { label: 'Despertando tranquilo ~',  dot: 'dot-emerald' },
      focus:     { label: 'Enfoque profundo',         dot: 'dot-lime' },
      coffee:    { label: 'Descanso con café ',     dot: 'dot-amber' },
      celebrate: { label: '¡Excelente logro!',        dot: 'dot-lime' },
      urgent:    { label: '¡Atención académica!',     dot: 'dot-amber' },
      reading:   { label: 'Escaneando horario...',    dot: 'dot-emerald' },
      offline:   { label: 'Modo sin conexión',        dot: 'dot-zinc' }
    };

    function wakeRenderLoop() {
      const ecoBadge = document.getElementById('ecoSleepBadge');
      if (ecoBadge) ecoBadge.classList.add('hidden');
      if (renderLoopController.isPaused || renderLoopController.rafId === null) {
        renderLoopController.isPaused = false;
        renderLoopController.lastFrameTime = performance.now();
        renderLoopController.rafId = requestAnimationFrame(animationTick);
      }
    }

    function pauseRenderLoopInDeepSleep() {
      if (renderLoopController.rafId !== null) { cancelAnimationFrame(renderLoopController.rafId); renderLoopController.rafId = null; }
      renderLoopController.isPaused = true;
      const ecoBadge = document.getElementById('ecoSleepBadge');
      if (ecoBadge) ecoBadge.classList.remove('hidden');
    }

    function applyStateVisualBadges(stateName) {
      const meta = stateMetadata[stateName] || stateMetadata.idle;
      const caption = appState.isPettingCat ? 'Ronroneando feliz...' : (appState.customStatusOverride || meta.label);
      const classStatus = LyraCore.schedule.computeNextClassStatus(visibleSchedule(), getCurrentReferenceTime());
      const isBreakPhase = appState.focusPhase === 'break_mid';
      const pillText = appState.isSessionLocked
        ? 'Sesión bloqueada'
        : appState.pomodoroRunning
          ? `${isBreakPhase ? 'Café' : 'Focus'} · ${formatTime(appState.focusPhaseRemainingSeconds)}`
          : (appState.showCatComments && (stateName === 'sleep' || stateName === 'drowsy'))
            ? meta.label
            : classStatus.pillShort;

      document.getElementById('labelLevel0').textContent = pillText;
      document.getElementById('titleLevel1').textContent = appState.showCatComments ? caption : 'Lyra';
      const statusRow = document.getElementById('sidebarStatusRow');
      if (statusRow) statusRow.classList.toggle('hidden', !appState.showCatComments);
      document.getElementById('statusLevel2').textContent = caption;
      setAiMoodUI(stateName);
      lyraCatInteraction.refreshStatus();
    }

    function requestCatState(nextState, options = {}) {
      const { lockMs = 0, nextAfterLock = null, onComplete = null, forceOverrideSleep = false, customCaption = '', superCelebrate = false } = options;
      const now = performance.now();
      wakeRenderLoop();

      v2Spring.superCelebrateTarget = (nextState === 'celebrate' && superCelebrate) ? 1.0 : 0.0;
      if (customCaption) appState.customStatusOverride = customCaption;

      if (now < animMachine.lockUntil) {
        animMachine.queuedState = nextState;
        if (onComplete) animMachine.onCompleteCallback = onComplete;
        return;
      }
      if (!customCaption) appState.customStatusOverride = '';
      animMachine.currentState = nextState;
      animMachine.queuedState = nextAfterLock;
      animMachine.onCompleteCallback = onComplete;
      animMachine.lockUntil = lockMs > 0 ? now + lockMs : 0;

      if (nextState === 'sleep') {
        if (!appState.sleepStartedAt) appState.sleepStartedAt = Date.now();
      } else if (forceOverrideSleep || nextState !== 'drowsy') {
        appState.sleepStartedAt = null;
      }
      applyStateVisualBadges(nextState);
    }

    function tickAnimationLockQueue(now) {
      if (animMachine.lockUntil > 0 && now >= animMachine.lockUntil) {
        animMachine.lockUntil = 0;
        appState.customStatusOverride = '';
        v2Spring.superCelebrateTarget = 0.0;
        const cb = animMachine.onCompleteCallback;
        const queued = animMachine.queuedState;
        animMachine.onCompleteCallback = null;
        animMachine.queuedState = null;
        if (cb) cb();
        else if (queued) requestCatState(queued);
        else requestCatState(resolveDefaultRestingState());
      }
    }

    function resolveDefaultRestingState() {
      if (appState.isSessionLocked) return 'sleep';
      if (appState.isDraggingOverWindow || appState.isDraggingOverNotch) return 'reading';
      if (appState.isOffline) return 'offline';
      if (appState.isInputFocused) return appState.activeTab === 'asistente' ? 'idle' : 'thinking';
      if (appState.pomodoroRunning) return appState.focusPhase === 'break_mid' ? 'coffee' : 'focus';
      if (appState.activeTab === 'focus') return appState.focusPhase === 'break_mid' ? 'coffee' : 'focus';
      return 'idle';
    }

    const catMotionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const catMotionReduced = () => appState.reducedMotion || catMotionPreference?.matches;

    const v2Spring = {
      time: 0, mouseX: 0, mouseY: 0, lookX: 0, lookY: 0, lookVelX: 0, lookVelY: 0,
      headTilt: -0.09, squashX: 1.0, squashY: 1.0, offsetY: 0,
      earPerk: 0.0, earNotchOpen: 1.0, fangsAmount: 1.0, whiskersAmount: 1.0,
      spiralAmount: 0.0, dizzyAmount: 0.0, cozyAmount: 0.0, drowsyAmount: 0.0,
      sleepAmount: 0.0, splatterAmount: 0.0, mischiefAmount: 0.0, calmWakeAmount: 0.0,
      focusAmount: 0.0, coffeeAmount: 0.0, celebrateAmount: 0.0, superCelebrate: 0.0,
      superCelebrateTarget: 0.0, urgentAmount: 0.0, readingAmount: 0.0, offlineAmount: 0.0,
      purrAmount: 0.0, sipBlend: 0.0, blinkTimer: 0, isBlinking: false
    };

    window.addEventListener('pointermove', event => lyraCatPlacement.setPointer(event), { passive: true });
    document.addEventListener('pointerout', event => { if (!event.relatedTarget) lyraCatPlacement.setPointer(null); });
    window.addEventListener('blur', () => lyraCatPlacement.setPointer(null));

    function getCatV2PoseTargets(stateName) {
      const base = {
        headTilt: -0.09, squashX: 1.0, squashY: 1.0, offsetY: 0,
        earPerk: 0.0, earNotchOpen: 1.0, fangsAmount: 1.0, whiskersAmount: 1.0,
        spiralAmount: 0, dizzyAmount: 0, cozyAmount: 0, drowsyAmount: 0,
        sleepAmount: 0, splatterAmount: 0, mischiefAmount: 0, calmWakeAmount: 0,
        focusAmount: 0, coffeeAmount: 0, celebrateAmount: 0, urgentAmount: 0,
        readingAmount: 0, offlineAmount: 0
      };
      switch (stateName) {
        case 'thinking':  return { ...base, headTilt: -0.14, squashX: 0.985, squashY: 1.025, offsetY: -1, spiralAmount: 1 };
        case 'dizzy':     return { ...base, headTilt: -0.06, squashX: 1.02, squashY: 0.98, offsetY: -0.5, dizzyAmount: 1 };
        case 'cozy':      return { ...base, headTilt: 0.02, squashX: 1.12, squashY: 0.94, offsetY: 1.5, earPerk: -0.18, fangsAmount: 0.0, whiskersAmount: 0.0, cozyAmount: 1 };
        case 'drowsy':    return { ...base, headTilt: 0.05, squashX: 0.95, squashY: 1.06, offsetY: 1, earPerk: -0.14, drowsyAmount: 1 };
        case 'sleep':     return { ...base, headTilt: 0.10, squashX: 1.11, squashY: 0.89, offsetY: 2.5, earPerk: -0.20, sleepAmount: 1 };
        case 'startled':  return { ...base, headTilt: 0.05, squashX: 0.96, squashY: 1.16, offsetY: -3.0, earPerk: 0.24, whiskersAmount: 0.68, fangsAmount: 0.1, splatterAmount: 1 };
        case 'mischief':  return { ...base, headTilt: -0.13, squashX: 1.04, squashY: 0.97, offsetY: 1, fangsAmount: 1.16, mischiefAmount: 1 };
        case 'calm_wake': return { ...base, headTilt: 0.07, squashX: 0.93, squashY: 1.08, offsetY: -1.5, earPerk: 0.16, calmWakeAmount: 1 };
        case 'focus':     return { ...base, headTilt: -0.02, squashX: 1.0, squashY: 1.0, offsetY: 0, earPerk: 0.08, focusAmount: 1 };
        case 'coffee':    return { ...base, headTilt: -0.05, squashX: 1.015, squashY: 0.99, offsetY: -1.5, earPerk: 0.03, coffeeAmount: 1 };
        case 'celebrate': return { ...base, headTilt: -0.06, squashX: 0.96, squashY: 1.06, offsetY: -3.5, earPerk: 0.28, celebrateAmount: 1 };
        case 'urgent':    return { ...base, headTilt: -0.08, squashX: 0.97, squashY: 1.04, offsetY: -1.5, earPerk: 0.22, whiskersAmount: 1.16, urgentAmount: 1 };
        case 'reading':   return { ...base, headTilt: 0.04, squashX: 1.01, squashY: 0.99, offsetY: -2.0, earPerk: 0.12, readingAmount: 1 };
        case 'offline':   return { ...base, headTilt: 0.11, squashX: 1.03, squashY: 0.96, offsetY: 2, earPerk: -0.28, offlineAmount: 1 };
        default:          return base;
      }
    }

    function stepUnderdampedSpring(current, velocity, target, omega, zeta, dt) {
      const f = 1 + 2 * dt * zeta * omega;
      const oo = omega * omega;
      const hoo = dt * oo;
      const hhoo = dt * hoo;
      const detInv = 1 / (f + hhoo);
      return [(f * current + dt * velocity + hhoo * target) * detInv, (velocity + hoo * (target - current)) * detInv];
    }

    function stepV2Physics(dt) {
      v2Spring.time += dt;
      const target = getCatV2PoseTargets(animMachine.currentState);
      if (catMotionReduced()) {
        Object.assign(v2Spring, target);
        v2Spring.superCelebrate = v2Spring.superCelebrateTarget;
        v2Spring.lookX = appState.overrideGazeX !== null ? appState.overrideGazeX : v2Spring.mouseX * 0.4;
        v2Spring.lookY = appState.overrideGazeY !== null ? appState.overrideGazeY : v2Spring.mouseY * 0.4;
        v2Spring.sipBlend = v2Spring.coffeeAmount * 0.35;
        v2Spring.purrAmount = appState.isPettingCat ? 1 : 0;
        return;
      }

      const lambda = animMachine.currentState === 'startled' ? 8.2 : 3.4;
      const alpha = 1 - Math.exp(-lambda * dt);
      for (const k of Object.keys(target)) v2Spring[k] += (target[k] - v2Spring[k]) * alpha;

      v2Spring.superCelebrate += (v2Spring.superCelebrateTarget - v2Spring.superCelebrate) * (1 - Math.exp(-4.5 * dt));
      const purrTarget = (appState.isPettingCat && animMachine.currentState !== 'sleep' && animMachine.currentState !== 'startled') ? 1 : 0;
      v2Spring.purrAmount += (purrTarget - v2Spring.purrAmount) * (1 - Math.exp(-4.2 * dt));
      const sipWave = Math.sin(v2Spring.time * 1.85);
      const sipTarget = v2Spring.coffeeAmount * Math.max(0, Math.min(1, (sipWave - 0.15) * 2.0));
      v2Spring.sipBlend += (sipTarget - v2Spring.sipBlend) * (1 - Math.exp(-4.5 * dt));

      const targetLookX = appState.overrideGazeX !== null ? appState.overrideGazeX : v2Spring.mouseX;
      const targetLookY = appState.overrideGazeY !== null ? appState.overrideGazeY : v2Spring.mouseY;
      [v2Spring.lookX, v2Spring.lookVelX] = stepUnderdampedSpring(v2Spring.lookX, v2Spring.lookVelX, targetLookX, 7.0, 0.88, dt);
      [v2Spring.lookY, v2Spring.lookVelY] = stepUnderdampedSpring(v2Spring.lookY, v2Spring.lookVelY, targetLookY, 7.0, 0.88, dt);

      const canBlink = v2Spring.sleepAmount < 0.3 && v2Spring.drowsyAmount < 0.3 && v2Spring.spiralAmount < 0.3
        && v2Spring.dizzyAmount < 0.3 && v2Spring.cozyAmount < 0.3 && v2Spring.splatterAmount < 0.3
        && v2Spring.celebrateAmount < 0.3 && v2Spring.readingAmount < 0.3 && v2Spring.purrAmount < 0.4 && v2Spring.sipBlend < 0.35;

      if (canBlink) {
        v2Spring.blinkTimer += dt;
        if (v2Spring.blinkTimer > 4.1) {
          v2Spring.isBlinking = true;
          if (v2Spring.blinkTimer > 4.26) { v2Spring.isBlinking = false; v2Spring.blinkTimer = 0; }
        }
      } else {
        v2Spring.isBlinking = false; v2Spring.blinkTimer = 0;
      }
    }

    function getOrCreateCanvas(containerId, cssW, cssH) {
      const el = document.getElementById(containerId);
      if (!el) return null;
      let canvas = el.querySelector('canvas');
      if (!canvas) { canvas = document.createElement('canvas'); canvas.style.display = 'block'; el.prepend(canvas); }
      const cssWpx = `${cssW}px`, cssHpx = `${cssH}px`;
      if (canvas.style.width !== cssWpx) canvas.style.width = cssWpx;
      if (canvas.style.height !== cssHpx) canvas.style.height = cssHpx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: cssW, h: cssH };
    }

    function traceRoundedRect(ctx, x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      ctx.beginPath();
      ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }

    function drawCatV2(ctx, w, h, options = {}) {
      const t = v2Spring.time;
      const fillPrimary = '#fafafa';
      const fillCutout = '#09090b';
      const motionScale = catMotionReduced() ? 0 : 1;

      ctx.clearRect(0, 0, w, h);

      const trackingWeight = (1 - v2Spring.sleepAmount) * (1 - v2Spring.drowsyAmount)
        * (1 - v2Spring.readingAmount) * (1 - v2Spring.splatterAmount * 0.7) * (1 - v2Spring.sipBlend * 0.75);
      const scale = Math.min(w / 86, h / 74) * (options.scaleMult || 1);
      const superBoost = v2Spring.superCelebrate;

      const hopFreq = 7.8 + superBoost * 3.4;
      const hopPhase = Math.abs(Math.sin(t * hopFreq));
      const celebrateHop = v2Spring.celebrateAmount > 0.04 ? -hopPhase * (3.8 + superBoost * 7.2) * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateDanceX = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? Math.sin(t * 6.2) * 3.8 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateSpinTilt = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? Math.sin(t * 11.5) * 0.34 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const celebrateSquashBonus = (v2Spring.celebrateAmount > 0.04 && superBoost > 0.1) ? (hopPhase - 0.45) * 0.16 * superBoost * v2Spring.celebrateAmount * motionScale : 0;
      const dizzySway = v2Spring.dizzyAmount > 0.05 ? Math.sin(t * 9.0) * 0.16 * v2Spring.dizzyAmount * motionScale : 0;

      const urgentTremorX = v2Spring.urgentAmount > 0.04 ? Math.sin(t * 28) * 0.85 * v2Spring.urgentAmount * motionScale : 0;
      const purrVibY = v2Spring.purrAmount > 0.04 ? Math.sin(t * 22) * 0.45 * v2Spring.purrAmount * motionScale : 0;
      const floatY = Math.sin(t * 2.2) * 1.15 * (1 - v2Spring.sleepAmount * 0.65) * motionScale;

      const dynamicHeadTilt = v2Spring.headTilt + v2Spring.lookX * (options.reactive ? .19 : .065) * trackingWeight + celebrateSpinTilt + dizzySway;
      const faceParallaxX = v2Spring.lookX * 2.35 * trackingWeight;
      const faceParallaxY = v2Spring.lookY * 1.55 * trackingWeight;
      const earParallaxX = -v2Spring.lookX * 1.45 * trackingWeight;

      ctx.save();
      ctx.translate(
        w * 0.5 + (urgentTremorX + celebrateDanceX) * scale + v2Spring.lookX * 0.9 * trackingWeight * scale,
        h * 0.54 + (v2Spring.offsetY + floatY + celebrateHop + purrVibY) * scale * 0.5 + v2Spring.lookY * 0.58 * trackingWeight * scale
      );
      ctx.scale(scale, scale);

      // Chispas de celebración o purr
      if ((v2Spring.celebrateAmount > 0.08 || v2Spring.purrAmount > 0.3) && motionScale > 0) {
        const ca = Math.max(v2Spring.celebrateAmount, v2Spring.purrAmount * 0.55);
        const burstCount = superBoost > 0.25 ? 8 : 4;
        ctx.save();
        for (let i = 0; i < burstCount; i++) {
          const cycle = ((t * (1.2 + superBoost * 0.6)) + i / burstCount) % 1;
          const angle = (i / burstCount) * Math.PI * 2 + t * 1.4;
          const dist = 19 + cycle * (13 + superBoost * 9);
          const sx = Math.cos(angle) * dist;
          const sy = Math.sin(angle) * dist - cycle * 4;
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * ca * (0.55 + superBoost * 0.45);
          ctx.fillStyle = v2Spring.purrAmount > 0.4 && v2Spring.celebrateAmount < 0.2 ? '#fda4af' : (i % 2 === 0 ? '#fafafa' : '#a3e635');
          const sparkR = (1.5 + superBoost * 1.3) * (1 - cycle * 0.35);
          ctx.beginPath();
          for (let p = 0; p < 8; p++) {
            const a = (p * Math.PI) / 4 + t * 3;
            const r = p % 2 === 0 ? sparkR * 1.55 : sparkR * 0.55;
            const px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r;
            if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      // Halo Focus
      if (v2Spring.focusAmount > 0.02 && !options.reactive) {
        const fa = v2Spring.focusAmount;
        const pulse = (t * 0.52) % 1;
        ctx.save();
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.4;
        ctx.globalAlpha = (1 - pulse) * 0.34 * fa * motionScale;
        ctx.beginPath(); ctx.arc(0, 1, 22 + pulse * 13, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.22 * fa;
        ctx.beginPath(); ctx.arc(0, 1, 24.5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Destellos separados de la silueta para marcar el sobresalto.
      if (v2Spring.splatterAmount > 0.02) {
        const amount = v2Spring.splatterAmount;
        const pulse = Math.sin(t * 9) * 1.1 * motionScale;
        ctx.save();
        ctx.globalAlpha = amount * .83;
        ctx.strokeStyle = fillPrimary;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * (24 + pulse), -13);
          ctx.lineTo(side * (28 + pulse), -17);
          ctx.moveTo(side * (27 + pulse), -7);
          ctx.lineTo(side * (31 + pulse), -8);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Estado cozy (5.jpg / 6.jpg): alitas/patitas laterales esponjosas + ondas de vapor arriba
      if (v2Spring.cozyAmount > 0.06) {
        const cz = v2Spring.cozyAmount;
        const wingFlap = Math.sin(t * 3.5) * 1.4 * motionScale;
        ctx.save();
        ctx.globalAlpha = cz;
        ctx.fillStyle = fillPrimary;
        // Alita izquierda y derecha
        ctx.beginPath(); ctx.ellipse(-24, -1 + wingFlap, 6.2, 4.2, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(24, -1 - wingFlap, 6.2, 4.2, 0.35, 0, Math.PI * 2); ctx.fill();
        if (!options.compact && motionScale > 0) {
          ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          for (let s = -1; s <= 1; s++) {
            const sx = s * 5.2;
            const wave = Math.sin(t * 3.2 + s) * 1.3;
            ctx.beginPath();
            ctx.moveTo(sx, -24);
            ctx.quadraticCurveTo(sx + wave, -28, sx - wave, -32);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Cuerpo / cabeza
      ctx.save();
      ctx.rotate(dynamicHeadTilt);
      ctx.scale(v2Spring.squashX - celebrateSquashBonus, v2Spring.squashY + celebrateSquashBonus);

      ctx.fillStyle = fillPrimary;
      ctx.beginPath();
      ctx.ellipse(0, 1, 20.5, 17.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const earWiggle = superBoost > 0.1 ? Math.sin(t * 18) * 1.6 * superBoost * motionScale : 0;
      const earLift = v2Spring.earPerk * 4.5 + v2Spring.purrAmount * 1.2 + earWiggle - (options.reactive ? v2Spring.lookY * 1.9 * trackingWeight : 0);
      const droop = options.face?.droop || 0;
      const leftTip = -10.5 - v2Spring.earPerk * 1.5 + earParallaxX - droop * 5;
      const rightTip = 15 + v2Spring.earPerk * 1.5 + earParallaxX * .7 + droop * 4.5;
      const tipY = -24.5 - earLift + droop * 3.5;
      ctx.beginPath();
      ctx.moveTo(-17, -6);
      ctx.quadraticCurveTo(-15, -17, leftTip - 1.5, tipY + 1);
      ctx.quadraticCurveTo(leftTip - .5, tipY - .7, leftTip + 1, tipY + .5);
      ctx.quadraticCurveTo(leftTip + 5, tipY + 4, -1, -13);
      ctx.closePath(); ctx.fill();

      ctx.beginPath();
      ctx.moveTo(2, -13);
      ctx.quadraticCurveTo(rightTip - 6, tipY + 3, rightTip - 1, tipY + .4);
      ctx.quadraticCurveTo(rightTip + .5, tipY - .7, rightTip + 1.3, tipY + 1);
      ctx.quadraticCurveTo(rightTip + 3, -17, 18, -4);
      ctx.closePath(); ctx.fill();

      if (v2Spring.earNotchOpen > 0.06 && v2Spring.cozyAmount < 0.7) {
        const notchShift = earParallaxX * .55 + droop * 2.5;
        ctx.save();
        ctx.fillStyle = fillCutout;
        ctx.beginPath();
        ctx.moveTo(5.5 + notchShift * .45, -12.5 + droop * 1.3);
        ctx.lineTo(rightTip - 1.5, tipY + 5);
        ctx.lineTo(15.2 + notchShift, -7.2 + droop * 1.3);
        ctx.lineTo(12.2 + notchShift, -9.2 + droop * 1.3);
        ctx.lineTo(13.6 + notchShift, -11.2 + droop * 1.3);
        ctx.lineTo(10.8 + notchShift, -12 + droop * 1.3);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      if (v2Spring.fangsAmount > 0.05) {
        const length = 4 * v2Spring.fangsAmount;
        const offset = faceParallaxX * .55;
        ctx.fillStyle = fillPrimary;
        for (const side of [-1, 1]) {
          const x = side * 7.8 + offset;
          ctx.beginPath();
          ctx.moveTo(x - 2.4, 15.5);
          ctx.lineTo(x + 2.4, 15.5);
          ctx.quadraticCurveTo(x + 1.1, 17.5 + length * .65, x, 17.1 + length);
          ctx.quadraticCurveTo(x - 1.1, 17.5 + length * .65, x - 2.4, 15.5);
          ctx.fill();
        }
      }

      // Bigotes (1.jpg)
      if (v2Spring.whiskersAmount > 0.05) {
        const wl = 8.5 * v2Spring.whiskersAmount;
        const wx = faceParallaxX * 0.35, wy = faceParallaxY * 0.35;
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 2.1; ctx.lineCap = 'butt';
        [
          [-18 + wx, -2 + wy, -18 - wl + wx * 1.2, -5.5 + wy * 1.2],
          [-19 + wx,  3 + wy, -19 - wl + wx * 1.2,  3.0 + wy * 1.2],
          [-17 + wx,  8 + wy, -17 - wl + wx * 1.2, 11.5 + wy * 1.2],
          [ 18 + wx, -2 + wy,  18 + wl + wx * 1.2, -5.5 + wy * 1.2],
          [ 19 + wx,  3 + wy,  19 + wl + wx * 1.2,  3.0 + wy * 1.2],
          [ 17 + wx,  8 + wy,  17 + wl + wx * 1.2, 11.5 + wy * 1.2]
        ].forEach(([x1, y1, x2, y2]) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
      }

      // Burbujas de pensamiento (2.jpg) en estado thinking
      if (!options.compact && v2Spring.spiralAmount > 0.35) {
        const ba = v2Spring.spiralAmount;
        ctx.save();
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.4; ctx.globalAlpha = ba * 0.9;
        const bob = Math.sin(t * 3.0) * 1.2 * motionScale;
        ctx.beginPath(); ctx.arc(-26, -15 + bob, 4.4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(-21, -21 + bob * 0.7, 2.0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(-18, -15 + bob * 0.5, 1.3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Ojos
      const scanOffsetX = v2Spring.readingAmount > 0.15 ? Math.sin(t * 4.8) * 3.4 * v2Spring.readingAmount * motionScale : 0;
      const gazeX = (v2Spring.lookX * (options.reactive ? 5.85 : 3.25) * trackingWeight) + scanOffsetX;
      const gazeY = (v2Spring.lookY * (options.reactive ? 4.45 : 2.25) * trackingWeight) + (v2Spring.readingAmount * 2.4);

      [
        { x: -7.5 + gazeX, y: 1.2 + gazeY, side: -1 },
        { x:  6.8 + gazeX, y: 1.2 + gazeY, side:  1 }
      ].forEach((eye) => {
        if (options.face) { lyraCatInteraction.face.eye(ctx, eye, options.face, fillCutout); return; }
        const spiralLevel = Math.max(v2Spring.spiralAmount, v2Spring.dizzyAmount);
        if (spiralLevel > 0.45) {
          const sr = (v2Spring.dizzyAmount > 0.45 ? 6.1 : 5.4) * spiralLevel;
          ctx.save();
          ctx.translate(eye.x, eye.y);
          ctx.rotate(t * (v2Spring.dizzyAmount > 0.45 ? 7.0 : 4.6) * eye.side * motionScale);
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
          ctx.beginPath();
          for (let a = 0; a < Math.PI * 4.4; a += 0.25) {
            const rad = (a / (Math.PI * 4.4)) * sr;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
          // Gotita bajo el ojo derecho en thinking (2.jpg)
          if (eye.side === 1 && v2Spring.spiralAmount > 0.45 && v2Spring.dizzyAmount < 0.3) {
            ctx.save();
            ctx.fillStyle = fillCutout;
            ctx.beginPath(); ctx.arc(eye.x + 3.4, eye.y + 4.8, 1.6, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          return;
        }

        if (v2Spring.cozyAmount > 0.45) {
          // Ojos ovalados limpios + mejillas (u u) estilo 6.jpg
          ctx.fillStyle = fillCutout;
          ctx.beginPath(); ctx.ellipse(eye.x, eye.y - 0.5, 3.2, 4.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#71717a'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(eye.x - 3.6, eye.y + 7.2);
          ctx.quadraticCurveTo(eye.x - 1.5, eye.y + 10.2, eye.x + 0.8, eye.y + 7.2);
          ctx.stroke();
          return;
        }

        if (v2Spring.drowsyAmount > 0.45) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath();
          if (eye.side === -1) { ctx.moveTo(eye.x - 3.2, eye.y - 2.6); ctx.lineTo(eye.x + 2.2, eye.y); ctx.lineTo(eye.x - 3.2, eye.y + 2.6); }
          else { ctx.moveTo(eye.x + 3.2, eye.y - 2.6); ctx.lineTo(eye.x - 2.2, eye.y); ctx.lineTo(eye.x + 3.2, eye.y + 2.6); }
          ctx.stroke();
          return;
        }

        if (v2Spring.celebrateAmount > 0.45) {
          const starPulse = 1 + (superBoost > 0.1 ? Math.sin(t * 14) * 0.18 * superBoost * motionScale : 0);
          const rOuter = (5.6 + superBoost * 0.9) * v2Spring.celebrateAmount * starPulse;
          const rInner = 1.7 * v2Spring.celebrateAmount;
          ctx.save(); ctx.translate(eye.x, eye.y);
          if (superBoost > 0.1) ctx.rotate(Math.sin(t * 6) * 0.25 * motionScale);
          ctx.fillStyle = fillCutout; ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4, rad = i % 2 === 0 ? rOuter : rInner;
            const sx = Math.cos(ang) * rad, sy = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
          return;
        }

        const happyArcBlend = Math.max(v2Spring.sipBlend, v2Spring.calmWakeAmount, v2Spring.purrAmount);
        if (happyArcBlend > 0.55) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 3.6, eye.y + 1.2);
          ctx.quadraticCurveTo(eye.x, eye.y - 3.2, eye.x + 3.6, eye.y + 1.2);
          ctx.stroke();
          return;
        }

        if (v2Spring.splatterAmount > 0.45) {
          const r = eye.side === -1 ? 4.6 : 2.6;
          ctx.fillStyle = fillCutout;
          ctx.beginPath(); ctx.arc(eye.x - 0.8, eye.y - 2.6, r, 0, Math.PI * 2); ctx.fill();
          return;
        }

        if (v2Spring.sleepAmount > 0.55 || v2Spring.isBlinking) {
          ctx.strokeStyle = fillCutout; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 3.6, eye.y);
          ctx.quadraticCurveTo(eye.x, eye.y + 3.0, eye.x + 3.6, eye.y);
          ctx.stroke();
          return;
        }

        const openness = Math.max(0.18, 1 - happyArcBlend * 1.1 - v2Spring.sleepAmount * 1.1);
        const rxEye = (eye.side === -1 ? 4.1 : 4.6) + v2Spring.urgentAmount * 0.65;
        const ryBase = (4.8 - v2Spring.mischiefAmount * 0.5 - v2Spring.offlineAmount * 0.9) + v2Spring.urgentAmount * 0.65;
        const ryEye = Math.max(1.2, ryBase * openness);

        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(eye.x, eye.y, rxEye, ryEye, 0, 0, Math.PI * 2); ctx.fill();

        // Ceño inclinado marcado (3.jpg) para mischief
        if (v2Spring.mischiefAmount > 0.08) {
          ctx.save();
          ctx.fillStyle = fillPrimary;
          const drop = v2Spring.mischiefAmount * 5.2;
          ctx.beginPath();
          if (eye.side === -1) {
            ctx.moveTo(eye.x - rxEye - 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye + drop + 2.0);
            ctx.lineTo(eye.x - rxEye - 1.5, eye.y - ryEye + drop - 3.2);
          } else {
            ctx.moveTo(eye.x - rxEye - 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye - 1.5);
            ctx.lineTo(eye.x + rxEye + 1.5, eye.y - ryEye + drop - 3.2);
            ctx.lineTo(eye.x - rxEye - 1.5, eye.y - ryEye + drop + 2.0);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
        }

        if (v2Spring.offlineAmount > 0.45 && eye.side === 1) {
          ctx.save(); ctx.strokeStyle = fillPrimary; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(eye.x - 4.2, eye.y + 4.2); ctx.lineTo(eye.x + 4.2, eye.y - 4.2); ctx.stroke();
          ctx.restore();
        }
      });

      // Boquita "o" sorprendida en startled (7.jpg)
      if (v2Spring.splatterAmount > 0.45) {
        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(0, 9.3, 2.6 * v2Spring.splatterAmount, 3.15 * v2Spring.splatterAmount, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Boca feliz en super-celebración
      if (v2Spring.celebrateAmount > 0.4 && superBoost > 0.25) {
        ctx.save(); ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.arc(0, 8.8, 3.6 * v2Spring.celebrateAmount * superBoost, 0, Math.PI); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // Bostezo drowsy
      if (v2Spring.drowsyAmount > 0.25) {
        const da = v2Spring.drowsyAmount;
        ctx.save(); ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(-0.5, 9.5, 3.6 * da, 4.4 * da, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (options.face) lyraCatInteraction.face.mouth(ctx, options.face, fillCutout, fillPrimary);
      ctx.restore();

      // Taza de café (coffee)
      if (v2Spring.coffeeAmount > 0.02) {
        const ca = v2Spring.coffeeAmount;
        const slideOffset = (1 - ca) * 10.5;
        const sipLift = v2Spring.sipBlend * 3.4;
        ctx.save();
        ctx.globalAlpha = Math.min(1, ca * 1.15);
        ctx.translate(options.cupTilt ? 1.6 : 0, 16.5 + slideOffset - sipLift - (options.cupTilt || 0) * 7.4);
        ctx.rotate(-(options.cupTilt || 0) * .31);
        ctx.scale(0.82 + ca * 0.24, 0.82 + ca * 0.24);
        ctx.strokeStyle = fillPrimary; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(8.5, 0.5, 3.3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        ctx.fillStyle = fillPrimary; ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.6;
        traceRoundedRect(ctx, -8.5, -4.5, 17, 11.5, 3.2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fillCutout;
        ctx.beginPath(); ctx.ellipse(0, -3.2, 6.2, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Documento en reading
      if (v2Spring.readingAmount > 0.04) {
        const ra = v2Spring.readingAmount;
        ctx.save(); ctx.globalAlpha = ra; ctx.translate(0, 18.5 + (1 - ra) * 5);
        ctx.fillStyle = fillPrimary; ctx.strokeStyle = fillCutout; ctx.lineWidth = 1.3;
        if (options.bookTurn === undefined) {
          traceRoundedRect(ctx, -12.5, -3.8, 25, 8, 2.2); ctx.fill(); ctx.stroke();
        } else {
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-18, -5); ctx.quadraticCurveTo(-8, -8, 0, -3);
          ctx.quadraticCurveTo(8, -8, 18, -5); ctx.lineTo(18, 7);
          ctx.quadraticCurveTo(7, 5, 0, 10); ctx.quadraticCurveTo(-8, 6, -18, 7);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -3); ctx.lineTo(0, 9);
          for (const side of [-1, 1]) {
            ctx.moveTo(side * 4, -.2); ctx.quadraticCurveTo(side * 9, -2.4, side * 14, -1.6);
            ctx.moveTo(side * 4, 3.3); ctx.quadraticCurveTo(side * 9, 1.2, side * 13, 2);
          }
          ctx.stroke();
          const turn = options.bookTurn;
          if (turn > 0 && turn < 1) {
            const reach = 16 * Math.cos(Math.PI * turn);
            const lift = 8 * Math.sin(Math.PI * turn);
            ctx.fillStyle = fillPrimary;
            ctx.beginPath();
            ctx.moveTo(0, -3); ctx.quadraticCurveTo(reach * .46, -4 - lift, reach, -5 - lift);
            ctx.lineTo(reach, 6 - lift); ctx.quadraticCurveTo(reach * .5, 5 - lift, 0, 9);
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Zzz en sleep
      if (!options.compact && v2Spring.sleepAmount > 0.25 && motionScale > 0) {
        const zPhase = (t * 0.52) % 1;
        ctx.save(); ctx.fillStyle = fillPrimary;
        ctx.globalAlpha = Math.sin(zPhase * Math.PI) * v2Spring.sleepAmount * 0.9;
        ctx.font = '700 9px "Cascadia Code", monospace';
        ctx.fillText('z', 18 + zPhase * 5, -14 - zPhase * 10);
        ctx.restore();
      }

      ctx.restore();
    }

    const lyraCatInteraction = (() => {
      const plate = { ink: '#101923', well: '#141f2a', white: '#fafafa', paper: '#e9e9dd', fold: '#cbd1c4', dark: '#192634', sky: '#8acbe9', mint: '#a9e3cd', red: '#ff7777', gold: '#f8cb72' };
      const calm = { show: 0, tool: 0, mark: 0, lift: 0, perch: 0, tilt: -0.09, x: 0, y: 0, eye: 1, asym: 0, grin: 0, fang: 0, smile: 0, compress: 0, whiskers: 1 };

      function fullPoses(scene) {
        let latest = calm;
        const poses = scene.frames.map(frame => {
          latest = { ...latest, ...frame.pose };
          return { t: frame.t, pose: latest };
        });
        const final = poses.at(-1);
        const release = final.t + scene.linger;
        return [{ t: 0, pose: calm }, ...poses, { t: release, pose: final.pose }, { t: release + 390, pose: calm }];
      }

      // Monotone cubic interpolation keeps momentum through successive poses
      // and comes to rest at peaks such as a completed pencil stroke.
      function poseAt(frames, ms) {
        const i = frames.findIndex(frame => frame.t > ms);
        if (i === -1) return frames.at(-1).pose;
        if (!i) return frames[0].pose;
        const left = frames[i - 1], right = frames[i];
        const span = right.t - left.t;
        const u = (ms - left.t) / span;
        const u2 = u * u, u3 = u2 * u;
        const before = frames[i - 2], after = frames[i + 1];
        const tangent = (a, b) => a * b > 0 ? 2 * a * b / (a + b) : 0;
        const pose = {};
        for (const key of Object.keys(calm)) {
          const a = left.pose[key], b = right.pose[key];
          const slope = (b - a) / span;
          const start = before ? tangent((a - before.pose[key]) / (left.t - before.t), slope) : 0;
          const end = after ? tangent(slope, (after.pose[key] - b) / (after.t - right.t)) : 0;
          pose[key] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * span * start
            + (-2 * u3 + 3 * u2) * b + (u3 - u2) * span * end;
        }
        return pose;
      }

      function shape(ctx, coords, fill, outline, width = 1.6) {
        ctx.beginPath();
        coords.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
        if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = width; ctx.stroke(); }
      }

      function ellipse(ctx, x, y, w, h, fill, outline, lineWidth = 1.6) {
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = lineWidth; ctx.stroke(); }
      }

      const motionFace = {
        eye(ctx, eye, pose, dark) {
          const { x, y, side } = eye;
          const blink = side === -1 ? pose.asym : 0;
          const smile = pose.smile;
          const width = 4.15 + (side === 1 ? pose.asym * 1.35 : 0);
          const height = Math.max(.85, 4.85 * pose.eye * (1 - blink * .88));
          const edge = y + smile * 1.1;
          const crown = edge - (1 - smile) * height * 1.30 - smile * 5.8;
          const base = edge + (1 - smile) * height * 1.30 - smile * 3.1;
          ctx.save();
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.moveTo(x - width, edge);
          ctx.bezierCurveTo(x - width, crown, x + width, crown, x + width, edge);
          ctx.bezierCurveTo(x + width, base, x - width, base, x - width, edge);
          ctx.fill();
          const brow = Math.max(0, Math.min(.7, pose.perch * .44 + pose.asym * .26)) * (1 - smile);
          if (brow > .04) {
            const browY = edge - height - 2.2;
            ctx.globalAlpha = brow;
            ctx.strokeStyle = dark;
            ctx.lineWidth = 1.25;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x - 2.7, browY);
            ctx.quadraticCurveTo(x, browY - 2 - side * pose.asym, x + 2.7, browY);
            ctx.stroke();
          }
          ctx.restore();
        },
        mouth(ctx, pose, dark, white) {
          if (pose.pant > .02) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, pose.pant * 2.8);
            ellipse(ctx, 0, 9.1, 1.2 + pose.pant * 2.5, 1.3 + pose.pant * 2.45, dark);
            ctx.restore();
            return;
          }
          if (pose.grin < .015) return;
          const width = 3.7 + 4.0 * pose.grin, depth = .7 + 5.5 * pose.grin;
          ctx.save();
          ctx.globalAlpha = Math.min(1, pose.grin * 4);
          ctx.beginPath();
          ctx.moveTo(-width, 7.4);
          ctx.quadraticCurveTo(0, 10.8, width, 7.4);
          ctx.bezierCurveTo(width - .6, 9.4 + depth, -width + .6, 9.4 + depth, -width, 7.4);
          ctx.closePath();
          ctx.fillStyle = dark; ctx.fill();
          if (pose.fang > .015) {
            ctx.clip();
            for (const side of [-1, 1]) {
              const x = side * width * .56;
              ctx.beginPath();
              ctx.moveTo(x - 1.35, 7.8);
              ctx.lineTo(x + 1.35, 7.8);
              ctx.quadraticCurveTo(x + side * .32, 9 + pose.fang * 3.3, x - side * .15, 9.1 + pose.fang * 3.75);
              ctx.closePath();
              ctx.fillStyle = white;
              ctx.fill();
            }
          }
          ctx.restore();
        }
      };

      function stroke(ctx, line, fill, width = 1.8) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        shape(ctx, line, null, fill, width);
      }

      function box(ctx, x, y, w, h, radius, fill, border) {
        traceRoundedRect(ctx, x, y, w, h, radius);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.stroke(); }
      }

      function paw(ctx, x, y, side = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(side * .2);
        ellipse(ctx, 0, 0, 8, 5.6, plate.white, plate.dark, 1.25);
        stroke(ctx, [[-2, -3], [-.9, -1.4]], '#778793', .95);
        stroke(ctx, [[1, -3.3], [2.05, -1.8]], '#778793', .95);
        ctx.restore();
      }

      function traces(ctx, x, y, radius, fill) {
        for (const angle of [-2.2, -.92, .02]) {
          stroke(ctx, [[x + Math.cos(angle) * radius, y + Math.sin(angle) * radius],
            [x + Math.cos(angle) * (radius + 7), y + Math.sin(angle) * (radius + 7)]], fill, 2.05);
        }
      }

      function sheet(ctx, x, y, folded) {
        ctx.save();
        ctx.translate(x, y);
        const w = 67, h = 46, corner = 10;
        shape(ctx, [[0, 0], [w - corner, 0], [w, corner], [w, h], [0, h]], plate.paper, plate.dark);
        shape(ctx, [[w - corner, 0], [w - corner, corner], [w, corner]], plate.fold, plate.dark, 1);
        if (folded) {
          box(ctx, 7, 12, 8, 8, 1, null, '#526470');
          stroke(ctx, [[20, 16], [52, 16]], '#526470');
          stroke(ctx, [[20, 25], [45, 25]], '#92a397');
        } else {
          for (const row of [15, 26, 36]) stroke(ctx, [[9, row], [55, row]], '#b5c3b5', 1.1);
        }
        ctx.restore();
      }

      function pencil(ctx, x, y, rotation) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        shape(ctx, [[0, 0], [9, -3], [9, 3]], plate.paper, plate.dark, 1.1);
        shape(ctx, [[0, 0], [3, -1], [3, 1]], plate.dark);
        box(ctx, 8, -3, 40, 6, 1.6, plate.gold, plate.dark);
        box(ctx, 42, -3, 6, 6, 1.3, '#ef9d9c', plate.dark);
        stroke(ctx, [[11, -1], [40, -1]], '#fff0ae', .8);
        paw(ctx, 34, 1.2);
        ctx.restore();
      }

      function paperAction(ctx, pose, cross) {
        const offset = (1 - pose.show) * 21;
        ctx.save();
        ctx.translate(169 + offset, 71 + offset / 3);
        ctx.rotate((1 - pose.show) * .21 - .075);
        sheet(ctx, 0, 0, cross);
        const length = pose.mark;
        const first = Math.min(1, length / .43);
        const second = Math.max(0, (length - .62) / .38);
        const travel = Math.max(0, Math.min(1, (length - .43) / .19));
        const lineY = (row, at) => row + Math.sin(at * 26) * 1.3;
        let x = 9 + 49 * length, y = 34 - 22 * length;
        if (!cross) {
          if (length <= .43) { x = 10 + 42 * first; y = lineY(15, first); }
          else if (length < .62) { x = 52 - 42 * travel; y = lineY(15, 1) * (1 - travel) + 26 * travel - Math.sin(Math.PI * travel) * 9; }
          else { x = 10 + 42 * second; y = lineY(26, second); }
        }
        if (length > .01) {
          if (cross) {
            stroke(ctx, [[9, 34], [x, y]], '#284e43', 3);
            if (length > .9) stroke(ctx, [[8, 16], [10.5, 18.5], [14.5, 13.7]], '#284e43', 1.7);
          } else {
            for (const [amount, row] of [[first, 15], [second, 26]]) {
              if (!amount) continue;
              const count = Math.max(1, Math.floor(24 * amount));
              const points = Array.from({ length: count + 1 }, (_, i) => [10 + 42 * amount * i / count, lineY(row, i * amount / count)]);
              stroke(ctx, points, '#35516a', 2.2);
            }
          }
        }
        paw(ctx, 1, 36, -1);
        if (pose.tool > .01) {
          ctx.globalAlpha *= pose.tool;
          pencil(ctx, x + (1 - pose.tool) * 17, y - (1 - pose.tool) * 10, -0.9 + .22 * (1 - pose.tool));
        }
        ctx.restore();
      }

      function medallion(ctx, p) {
        const x = 208, y = 104 - p.tool * 42;
        ctx.save(); ctx.translate(x, y); ctx.rotate((1 - p.tool) * .25);
        shape(ctx, [[-17, -31], [-3, -29], [6, -7], [-4, 1]], '#84aedb', plate.dark);
        shape(ctx, [[2, -28], [16, -30], [10, -5], [3, 2]], '#b1ccd8', plate.dark);
        ellipse(ctx, 0, 3, 16, 16, plate.gold, plate.dark, 2.1);
        ellipse(ctx, 0, 3, 12, 12, null, '#ad743a', 1.4);
        for (const [x2, y2] of [[-5, 0], [-1.5, -2.1], [2.5, -1.9], [6, .3]]) ellipse(ctx, x2, y2, 1.5, 1.7, '#70481d');
        ellipse(ctx, .5, 5.3, 4.2, 3.05, '#70481d');
        paw(ctx, -17, -27);
        ctx.globalAlpha *= p.mark;
        traces(ctx, 0, 0, 22, plate.gold);
        ctx.restore();
      }

      function magnifier(ctx, p) {
        const x = 203 - 55 * p.tool, y = 81 - 6 * p.tool;
        stroke(ctx, [[x + 9, y + 10], [x + 29, y + 30]], plate.sky, 6);
        ctx.save(); ctx.globalAlpha *= .19;
        ellipse(ctx, x, y, 21, 21, plate.sky);
        ctx.restore();
        ellipse(ctx, x, y, 21, 21, null, plate.sky, 4);
        stroke(ctx, [[x - 12, y - 4], [x - 9, y - 10], [x - 4, y - 13]], '#e7f7fc', 2);
        paw(ctx, x + 27, y + 24);
      }

      function notebook(ctx, p) {
        const x = 205, y = 94, width = 8 + p.tool * 23;
        shape(ctx, [[x - width - 3, y - 17], [x, y - 11], [x + width + 3, y - 18], [x + width + 3, y + 16],
          [x, y + 22], [x - width - 3, y + 17]], '#8cb1d6', plate.dark);
        shape(ctx, [[x - width, y - 21], [x, y - 14], [x + width, y - 22], [x + width, y + 12],
          [x, y + 18], [x - width, y + 13]], plate.paper, plate.dark);
        stroke(ctx, [[x, y - 14], [x, y + 18]], '#617f8e', 1.1);
        for (const offset of [-7, 0, 6]) {
          stroke(ctx, [[x - width + 5, y + offset - 3], [x - 4, y + offset + 1]], '#93a9ab', 1.1);
          stroke(ctx, [[x + 4, y + offset + 1], [x + width - 5, y + offset - 3]], '#93a9ab', 1.1);
        }
        if (p.mark > .02) {
          const fold = Math.sin(Math.PI * Math.min(.999, p.mark * .85));
          shape(ctx, [[x, y + 14], [x + width * (1 - 1.3 * p.mark), y + 10 - fold * 12],
            [x + width * (1 - 1.3 * p.mark), y - 19 - fold * 17], [x, y - 12]], '#fff7e1', '#9db1ba', 1.1);
        }
        paw(ctx, x - width - 1, y + 11, -1);
        paw(ctx, x + width + 1, y + 11);
      }

      function soundArcs(ctx, p) {
        ctx.save();
        for (const r of [11, 21, 31]) {
          ctx.beginPath();
          ctx.strokeStyle = plate.sky; ctx.lineWidth = 2.6;
          ctx.globalAlpha = p.show * Math.max(0, Math.min(1, p.tool * 2 - r * .013 + .2));
          ctx.arc(170, 66, r, -.65, .66);
          ctx.stroke();
        }
        ctx.restore();
      }

      function schedule(ctx, p) {
        const x = 167, y = 91, move = p.tool;
        box(ctx, x - 3, y - 24, 78, 54, 8, '#273843', '#527181');
        box(ctx, x + 6, y - 15 + move * 5, 39, 14, 3, plate.sky);
        box(ctx, x + 31 - move * 4, y + 6 - move * 13, 35, 14, 3, p.mark > .15 ? plate.red : plate.gold);
        if (p.mark > .03) {
          ctx.save(); ctx.globalAlpha *= p.mark;
          traces(ctx, x + 70, y - 19, 7, plate.red);
          ctx.restore();
        }
      }

      function folder(ctx, p) {
        const x = 179 + (1 - p.tool) * 44, y = 92 - (1 - p.tool) * 23;
        shape(ctx, [[x, y - 11], [x + 20, y - 11], [x + 26, y - 4], [x + 65, y - 4],
          [x + 65, y + 27], [x, y + 27]], '#8bb89e', plate.dark);
        if (p.mark > .03) sheet(ctx, x + 11, y - 21 - p.mark * 15, false);
        shape(ctx, [[x, y + 27], [x + 65, y + 27], [x + 70, y + 6],
          [x + 6, y + 6]], plate.mint, plate.dark);
        paw(ctx, x - 2, y + 14, -1);
        paw(ctx, x + 63, y + 14);
      }

      function restoreNote(ctx, p) {
        const x = 181 + (1 - p.tool) * 24, y = 83 + (1 - p.tool) * 7;
        sheet(ctx, x, y, true);
        paw(ctx, x + 3, y + 10, -1);
        ctx.save(); ctx.globalAlpha *= p.mark;
        ctx.strokeStyle = plate.sky; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 67, y - 5);
        ctx.bezierCurveTo(x + 58, y - 30, x + 25, y - 29, x + 10, y - 14);
        ctx.stroke();
        shape(ctx, [[x + 7, y - 10], [x + 10, y - 22], [x + 19, y - 12]], plate.sky);
        ctx.restore();
      }

      function pauseMark(ctx, p) {
        const x = 163 + p.tool * 8, y = 103;
        ellipse(ctx, x, y, 17, 17, '#283545', '#617487');
        box(ctx, x - 6, y - 7, 4, 14, 2, plate.paper);
        box(ctx, x + 2, y - 7, 4, 14, 2, plate.paper);
      }

      function requirementPath(ctx, p) {
        const x = 172, y = 100;
        stroke(ctx, [[x, y], [x + 30 * p.tool, y], [x + 30 * p.tool, y - 24 * p.tool], [x + 60 * p.tool, y - 24 * p.tool]], plate.sky, 2);
        ellipse(ctx, x, y, 7, 7, '#50677a', plate.sky, 2);
        const selected = p.mark > .07;
        ellipse(ctx, x + 61, y - 24, selected ? 10 : 6, selected ? 10 : 6, selected ? plate.mint : '#354a5a', plate.mint, 2);
        if (selected) stroke(ctx, [[x + 57, y - 24], [x + 60, y - 21], [x + 66, y - 27]], '#214031', 1.8);
      }

      const props = {
        write: (ctx, pose) => paperAction(ctx, pose, false), cross: (ctx, pose) => paperAction(ctx, pose, true),
        medal: medallion, lens: magnifier, book: notebook, audio: soundArcs, schedule, folder,
        undo: restoreNote, pause: pauseMark, path: requirementPath
      };

      const propBounds = {
        write: [213, 79, 111, 105], cross: [213, 79, 111, 105], medal: [208, 68, 63, 119],
        lens: [189, 80, 108, 82], book: [205, 91, 91, 77], audio: [192, 66, 24, 45],
        schedule: [204, 85, 96, 72], folder: [217, 86, 96, 104], undo: [216, 97, 109, 82],
        pause: [167, 103, 47, 40], path: [204, 87, 85, 44]
      };

      function drawProp(surface, reaction, compact) {
        const { ctx, w, h } = surface;
        const { clip, pose } = reaction;
        const [x, y, width, height] = propBounds[clip.prop];
        const scale = compact ? Math.min(w * .36 / width, h * .26 / height)
          : Math.min(w * .46 / width, h * .88 / height);
        ctx.save();
        ctx.translate(w * (compact ? .68 : .735), h * (compact ? (clip.prop === 'audio' ? .46 : .76) : .51));
        ctx.scale(scale, scale);
        ctx.translate(-x, -y);
        ctx.globalAlpha = pose.show;
        props[clip.prop](ctx, pose);
        ctx.restore();
      }
      const clips = new Map([
  {"id":"escribe","title":"Escribe contigo","prop":"write","event":"Primera entrada de texto en Notas rápidas.","note":"La hoja muestra trazos abstractos. El lápiz reacciona al inicio de la escritura y el último gesto se completa al guardar.","linger":650,"frames":[
    {"t":145,"label":"Mira abajo","pose":{"y":0.6,"tilt":0.13,"eye":0.88}},
    {"t":410,"label":"Desliza la hoja","pose":{"show":0.72,"lift":7,"perch":0.25,"y":0.8,"tilt":0.16}},
    {"t":745,"label":"Saca el lápiz","pose":{"show":1,"tool":1,"y":0.75,"eye":0.66,"tilt":0.14}},
    {"t":1810,"label":"Escribe dos trazos","pose":{"mark":1,"y":0.9,"eye":0.54,"tilt":0.23,"compress":0.1}},
    {"t":2360,"label":"Deja el lápiz","pose":{"tool":0.17,"tilt":0.03,"smile":0.92,"y":0.4,"grin":0.25,"show":0.88,"eye":0.83,"compress":0.015}}
  ]},
  {"id":"tacha","title":"Tacha una tarea","prop":"cross","event":"Una tarea cambia a completada.","note":"El trazo aparece bajo la punta del lápiz. El gesto de deshacer muestra la ficha restaurada.","linger":750,"frames":[
    {"t":145,"label":"Localiza la tarea","pose":{"x":0.85,"tilt":0.12}},
    {"t":425,"label":"Extrae la ficha","pose":{"show":1,"x":0.95,"y":0.18,"perch":0.6}},
    {"t":705,"label":"Apunta la punta","pose":{"tool":1,"eye":0.54,"x":0.85,"y":0.2}},
    {"t":1360,"label":"Traza el tachón","pose":{"mark":1,"tilt":0.15,"compress":0.12,"grin":0.1}},
    {"t":1860,"label":"Sonríe y retira","pose":{"show":0.69,"tool":0.09,"tilt":-0.06,"smile":0.96,"grin":0.32}}
  ]},
  {"id":"medalla","title":"Presenta la medalla","prop":"medal","event":"Se registra una meta de Focus completada.","note":"Una sola entrega por meta registrada. El gesto de orgullo aparece en la cara y la medalla queda visible al final del clip.","linger":840,"frames":[
    {"t":180,"label":"Se recoge","pose":{"compress":0.26,"tilt":0.18,"y":0.5,"eye":0.65}},
    {"t":525,"label":"Saca la cinta","pose":{"show":0.58,"lift":6,"perch":0.7,"x":0.7}},
    {"t":1000,"label":"Eleva la medalla","pose":{"show":1,"tool":1,"lift":11,"compress":-0.16,"eye":1.26,"x":0.27,"y":0.15}},
    {"t":1530,"label":"Brilla y sonríe","pose":{"tool":0.88,"mark":1,"grin":1,"fang":0.88,"smile":1,"tilt":-0.11,"x":0,"y":0,"compress":0.015,"eye":0.94}},
    {"t":2290,"label":"Sostiene la pose","pose":{"tool":0.84,"lift":2,"mark":0.15,"fang":0.75,"grin":0.87,"smile":0.97}}
  ]},
  {"id":"colmillos","title":"Sonrisa con colmillos","prop":"none","event":"Caricia deliberada o reacción opcional al abrir el menú de Cat_v2.","note":"Los dos colmillos se revelan desde una boca oscura, con la proporción de la cara actual. El guiño final recorta la exageración.","linger":690,"frames":[
    {"t":140,"label":"Entrecierra ojos","pose":{"eye":0.58,"asym":0.26,"tilt":-0.19}},
    {"t":510,"label":"Abre la sonrisa","pose":{"grin":0.64,"eye":0.79,"tilt":-0.1,"smile":0.52,"compress":0.06}},
    {"t":990,"label":"Asoman colmillos","pose":{"fang":1,"grin":1,"perch":0.36,"smile":0.93,"compress":-0.06,"asym":0}},
    {"t":1860,"label":"Guiña y recoge","pose":{"asym":0.72,"fang":0.35,"grin":0.48,"tilt":0.13,"smile":0.18}}
  ]},
  {"id":"curioso","title":"Modo curioso","prop":"lens","event":"Se abre voluntariamente una pista o un detalle contextual.","note":"La asimetría del ojo se vincula con la lupa. En la píldora basta la ceja, la oreja y el tamaño desigual de los ojos.","linger":570,"frames":[
    {"t":160,"label":"Alza una oreja","pose":{"tilt":-0.21,"eye":1.1,"perch":0.62}},
    {"t":560,"label":"Acerca una lupa","pose":{"show":1,"tool":0.42,"asym":0.37,"x":0.77,"tilt":0.16}},
    {"t":1220,"label":"Abre un ojo","pose":{"tool":1,"eye":1.28,"asym":0.34,"compress":-0.1,"y":-0.2,"mark":1,"tilt":0.2}},
    {"t":2050,"label":"Aparta la lupa","pose":{"tool":0.24,"show":0.26,"tilt":-0.05,"eye":0.97,"mark":0,"asym":0.08,"x":0.27}}
  ]},
  {"id":"lee","title":"Lee esta vista","prop":"book","event":"El estudiante solicita un resumen del panel visible de Lyra.","note":"Pasa una página y entrega el resumen en el panel. La inspección se limita al contexto visible de Lyra.","linger":650,"frames":[
    {"t":145,"label":"Busca la vista","pose":{"x":-0.6,"eye":1.05}},
    {"t":455,"label":"Abre el cuaderno","pose":{"show":1,"tool":0.22,"y":0.84,"tilt":0.18}},
    {"t":1010,"label":"Recorre las líneas","pose":{"tool":1,"x":0.43,"eye":0.54,"y":1,"compress":0.09}},
    {"t":1640,"label":"Pasa la página","pose":{"mark":1,"x":-0.4,"perch":0.44,"compress":0.14}},
    {"t":2240,"label":"Levanta la mirada","pose":{"y":-0.34,"eye":1.06,"smile":0.94,"tool":0.86,"grin":0.24,"compress":0,"show":0.87}}
  ]},
  {"id":"escucha","title":"Orienta la oreja","prop":"audio","event":"El Asistente confirma el inicio de una captura de voz solicitada.","note":"Los arcos aparecen al comenzar la captura. En espera se sostiene una pose quieta y se retira la señal cuando termina el micrófono.","linger":700,"frames":[
    {"t":120,"label":"Gira hacia la voz","pose":{"x":0.7,"tilt":0.17,"perch":0.36}},
    {"t":340,"label":"Estira la oreja","pose":{"show":1,"tool":0.36,"tilt":0.23,"perch":0.89,"compress":-0.14}},
    {"t":735,"label":"Sostiene la escucha","pose":{"tool":0.9,"eye":0.7,"mark":1,"x":0.85,"perch":0.87}},
    {"t":1390,"label":"Baja la oreja","pose":{"show":0.65,"tool":0.52,"perch":0.1,"tilt":0.02,"mark":0,"eye":0.93,"x":0.38}}
  ]},
  {"id":"cruce","title":"Detecta el cruce","prop":"schedule","event":"El Horario confirma que dos clases se superponen.","note":"Los bloques se empalman una vez. La pose final señala el cruce y el estado rojo permanece mientras se requiera atención.","linger":780,"frames":[
    {"t":150,"label":"Mira dos bloques","pose":{"show":0.9,"tool":0,"x":0.69,"tilt":0.12}},
    {"t":530,"label":"Los ve acercarse","pose":{"show":1,"tool":0.46,"eye":1.19,"perch":0.42}},
    {"t":1195,"label":"Marca el cruce","pose":{"tool":1,"mark":1,"eye":1.2,"perch":0.92,"grin":0,"compress":-0.17}},
    {"t":1920,"label":"Señala el conflicto","pose":{"eye":0.84,"x":0.83,"tilt":0.14,"mark":0.98,"grin":0,"perch":0.41}}
  ]},
  {"id":"atrapa","title":"Atrapa un archivo","prop":"folder","event":"Se acepta un archivo compatible en la zona de importación.","note":"Atraparlo confirma la recepción. La lectura del archivo conserva su indicador propio hasta que realmente termine.","linger":680,"frames":[
    {"t":135,"label":"Ve acercarse el archivo","pose":{"x":1,"eye":1.2,"show":0.4,"tool":0,"perch":0.5}},
    {"t":455,"label":"Abre las patitas","pose":{"show":1,"tool":0.44,"compress":-0.16,"eye":1.32,"lift":6}},
    {"t":780,"label":"Atrapa la carpeta","pose":{"tool":0.95,"compress":0.18,"tilt":0.18,"eye":0.63,"y":0.38}},
    {"t":1420,"label":"Levanta la tapa","pose":{"mark":1,"compress":0.05,"y":0.75,"eye":0.76}},
    {"t":2020,"label":"Queda revisando","pose":{"tool":0.75,"eye":0.98,"y":0.4,"tilt":0.08,"smile":0.57,"grin":0.28}}
  ]},
  {"id":"deshace","title":"Deshace con la pata","prop":"undo","event":"La acción Deshacer restaura correctamente una nota o tarea.","note":"La patita arrastra la ficha en reversa. El resultado se confirma después de restaurar el elemento.","linger":700,"frames":[
    {"t":145,"label":"Mira el hueco","pose":{"show":0.38,"tool":0.12,"x":0.83,"tilt":0.16}},
    {"t":510,"label":"Engancha la ficha","pose":{"show":1,"tool":0.3,"x":1,"perch":0.4,"eye":0.77}},
    {"t":1160,"label":"Tira hacia atrás","pose":{"tool":1,"mark":1,"tilt":-0.28,"compress":0.2,"asym":0.23}},
    {"t":1810,"label":"Libera y sonríe","pose":{"mark":1,"tool":0.88,"tilt":-0.02,"smile":0.94,"compress":0,"show":0.84,"asym":0.04,"grin":0.23}}
  ]},
  {"id":"pausa","title":"Se estira al pausar","prop":"pause","event":"Una sesión de Focus que estaba en curso se pone en pausa.","note":"El cuerpo se comprime, se alarga y vuelve a una pose con ojos abiertos. Se reproduce una vez por pausa efectiva.","linger":770,"frames":[
    {"t":160,"label":"Frena y se encoge","pose":{"compress":0.28,"eye":0.53,"tilt":0.13}},
    {"t":720,"label":"Se alarga","pose":{"compress":-0.22,"perch":0.75,"lift":8,"smile":0.75,"show":0.5}},
    {"t":1310,"label":"Relaja los bigotes","pose":{"compress":0.085,"whiskers":0.67,"smile":0.94,"show":1,"lift":-2}},
    {"t":1980,"label":"Queda en pausa","pose":{"compress":0.02,"eye":0.78,"smile":0.18,"tilt":0.02,"show":0.85}}
  ]},
  {"id":"requisito","title":"Ilumina el requisito","prop":"path","event":"El estudiante abre los prerrequisitos visibles de un curso.","note":"Dos nodos y un vínculo forman una miniatura del recorrido. La Malla conserva el detalle del requisito real.","linger":760,"frames":[
    {"t":150,"label":"Ubica el curso","pose":{"show":0.54,"x":0.4,"tilt":0.12}},
    {"t":570,"label":"Sigue la línea","pose":{"show":1,"tool":0.46,"x":0.81,"y":0.4,"eye":0.7}},
    {"t":1240,"label":"Enciende el nodo","pose":{"tool":1,"mark":1,"perch":0.54,"eye":1.22,"compress":-0.12}},
    {"t":1950,"label":"Sostiene la pista","pose":{"mark":1,"eye":0.92,"tilt":0.07,"y":0.18,"smile":0.45,"grin":0.24}}
  ]}
].map(scene => [scene.id, { ...scene, frames: fullPoses(scene) }]));
      const significantPose = { escribe: 3, tacha: 3, medalla: 3, colmillos: 2, curioso: 2, lee: 3, escucha: 2, cruce: 2, atrapa: 3, deshace: 2, pausa: 1, requisito: 2 };
      const listeningTime = clips.get('escucha').frames[significantPose.escucha + 1].t;
      const operations = new Map();
      const pending = [];
      let active = null, voiceActive = false, noticeError = false, conflicts = 0, paused = false, composing = false;

      const find = id => document.getElementById(id);
      function refreshStatus() {
        let kind = 'normal', label = 'Listo';
        if (appState.isSessionLocked) label = 'Sesión bloqueada';
        else if (noticeError || (appState.activeTab === 'horario' && conflicts)) {
          kind = 'attention'; label = conflicts && appState.activeTab === 'horario' ? 'Conflicto de horario' : 'Requiere atención';
        } else if (appState.pomodoroRunning && appState.focusPhase !== 'break_mid') {
          kind = 'focus'; label = 'Focus en curso';
        } else if (operations.size || aiPending || voiceActive) {
          kind = 'busy'; label = [...operations.values()].at(-1) || (aiPending ? 'Pensando' : 'Escuchando');
        } else if (appState.pomodoroRunning) label = 'Descanso';
        else if (paused) label = 'En pausa';
        else if (animMachine.currentState === 'sleep' || animMachine.currentState === 'drowsy') label = 'En reposo';
        const live = find('lyraActivityText');
        if (!live || (live.dataset.label === label && live.dataset.activity === kind)) return;
        live.dataset.activity = kind;
        live.dataset.label = label;
        live.textContent = label;
        for (const id of ['dotLevel0', 'dotLevel1', 'dotLevel2', 'dotLevel2Top']) {
          const dot = find(id);
          dot.dataset.activity = kind;
          dot.title = label;
        }
        const top = find('catTopButton');
        top.title = `Cat_v2 · ${label}`;
      }

      function startOperation(label) {
        const token = Symbol();
        operations.set(token, label);
        refreshStatus();
        return () => { operations.delete(token); refreshStatus(); };
      }

      function finishClip() {
        active = null;
        delete find('catTopButton').dataset.catScene;
      }

      function settle() {
        pending.length = 0;
        finishClip();
        lyraCatAmbient.stop();
      }

      function begin(entry, now) {
        active = { ...entry, started: now };
        find('catTopButton').dataset.catScene = entry.clip.id;
      }

      function play(id, { hold = 0, priority = 1 } = {}) {
        const clip = clips.get(id);
        if (!clip || document.hidden || appState.isSessionLocked || document.documentElement.classList.contains('notch-powered-off')) return false;
        const entry = { clip, hold, priority };
        if (active || pending.length || lyraCatAmbient.isPlaying()) {
          const duplicate = pending.findIndex(item => item.clip.id === id);
          if (duplicate !== -1) pending.splice(duplicate, 1, entry);
          else pending.push(entry);
        } else begin(entry, performance.now());
        wakeRenderLoop();
        renderActiveCatCanvas();
        return true;
      }

      // The product clip reuses Cat_v2's paths without changing the persistent face physics.
      function withFace(callback) {
        const original = { ...v2Spring };
        try { callback(); } finally { Object.assign(v2Spring, original); }
      }

      function getReaction(now) {
        if (appState.isSessionLocked || document.hidden || document.documentElement.classList.contains('notch-powered-off')) {
          if (active || pending.length) settle();
          return null;
        }
        const elapsed = entry => {
          const age = now - entry.started;
          return voiceActive && entry.clip.id === 'escucha' ? Math.min(age, listeningTime) : age;
        };
        if (active && elapsed(active) >= active.clip.frames.at(-1).t + active.hold) finishClip();
        if (!active && pending.length && !lyraCatAmbient.isPlaying()) {
          const highest = Math.max(...pending.map(entry => entry.priority));
          const index = pending.findIndex(entry => entry.priority === highest);
          begin(pending.splice(index, 1)[0], now);
        }
        if (!active) return null;
        const lastPose = active.clip.frames.at(-2).t;
        const age = elapsed(active);
        const timeline = age > lastPose ? Math.max(lastPose, age - active.hold) : age;
        const reduce = catMotionReduced();
        return { clip: active.clip, pose: reduce ? active.clip.frames[significantPose[active.clip.id] + 1].pose : poseAt(active.clip.frames, timeline) };
      }

      function drawFace(surface, options, reaction) {
        if (!surface) return;
        if (!reaction) { drawCatV2(surface.ctx, surface.w, surface.h, options); return; }
        const { pose } = reaction;
        withFace(() => {
          Object.assign(v2Spring, getCatV2PoseTargets('idle'), {
            headTilt: pose.tilt, earPerk: pose.perch, lookX: pose.x * .7 + v2Spring.lookX * .45, lookY: pose.y * .7 + v2Spring.lookY * .45, offsetY: -pose.lift * .74,
            squashX: 1 + pose.compress * .76, squashY: 1 - pose.compress * .83,
            whiskersAmount: pose.whiskers, fangsAmount: 1 - .88 * pose.grin, time: 0, isBlinking: false
          });
          drawCatV2(surface.ctx, surface.w, surface.h, { ...options, face: pose });
        });
      }

      function drawAmbient(surface, options, gesture) {
        const { ctx, w, h } = surface;
        const { kind, elapsed, amount } = gesture;
        const sip = kind === 'coffee'
          ? Math.max(ambientPulse(elapsed, 700, 2220), ambientPulse(elapsed, 2410, 4070)) * amount : 0;
        const reading = kind === 'book' ? amount : 0;
        const stretch = kind === 'stretch' ? ambientPulse(elapsed, 270, 2480) * amount : 0;
        const curious = kind === 'curious' ? ambientPulse(elapsed, 260, 3090) * amount : 0;
        const wink = kind === 'wink' ? ambientPulse(elapsed, 640, 2670) * amount : 0;
        const turn = Math.max(0, Math.min(1, (elapsed - 2240) / 980));
        withFace(() => {
          v2Spring.lookX *= 1 - (reading * .66 + sip * .82);
          v2Spring.lookY = v2Spring.lookY * (1 - amount * .8) + reading * .5 + sip * .36;
          v2Spring.headTilt += reading * .09 + sip * .15 - stretch * .15 + curious * .28 - wink * .13;
          v2Spring.lookX += curious * .58;
          v2Spring.squashX *= 1 + reading * .03 + sip * .06 - stretch * .13;
          v2Spring.squashY *= 1 - reading * .02 - sip * .045 + stretch * .16;
          v2Spring.offsetY -= stretch * 3.5;
          v2Spring.earPerk += stretch * .55 + curious * .62 - sip * .2;
          v2Spring.coffeeAmount = kind === 'coffee' ? Math.max(v2Spring.coffeeAmount, amount) : v2Spring.coffeeAmount * (1 - amount);
          v2Spring.sipBlend = v2Spring.sipBlend * (1 - amount) + sip * .9;
          v2Spring.readingAmount = reading;
          const face = {
            eye: 1 - reading * .38 - sip * .28 + curious * .21, asym: wink * .95 + curious * .22,
            smile: Math.max(sip * .92, stretch * .96, wink * .24), perch: stretch * .23 + curious * .57,
            grin: Math.max(stretch * .15, wink * .70), fang: wink * .64
          };
          drawCatV2(ctx, w, h, { ...options, face, cupTilt: sip, bookTurn: turn });
        });
      }

      function readView() {
        if (appState.isSessionLocked) return;
        const current = getCurrentReferenceTime();
        const summaries = {
          tareas: () => {
            const visible = LyraCore.tasks.filterAndSortTasks(appState.tasks, { filter: appState.taskFilter, search: appState.taskSearch, sortBy: appState.taskSort, refCtx: current });
            return `Tareas muestra ${visible.length} ${visible.length === 1 ? 'tarea' : 'tareas'} en el filtro actual.`;
          },
          notas: () => {
            const length = document.querySelectorAll('#tab-notas .nt-note').length;
            return `En Notas rápidas ${length === 1 ? 'hay 1 nota guardada' : 'hay ' + length + ' notas guardadas'} en la lista actual.`;
          },
          focus: () => `${find('lyraActivityText').textContent}. Quedan ${formatTime(appState.focusPhaseRemainingSeconds)} en el tramo actual.`,
          horario: () => `La vista de Horario es ${ { day: 'día', week: 'semana', month: 'mes' }[appState.scheduleView] || 'día' }. ${conflicts ? `Cruces detectados: ${conflicts}.` : 'Puedes consultar tus bloques de clase.'}`,
          malla: () => 'Estás en la Malla curricular. Elige un curso para ver sus requisitos.',
          asistente: () => 'Estás en el Asistente de Lyra. Puedes escribir o dictar una consulta.',
          ajustes: () => 'Estás en Ajustes. Puedes cambiar la apariencia y el comportamiento del notch.',
          herramienta: () => {
            const tool = document.querySelector('.level2-topbar [data-tool][aria-pressed="true"]');
            return tool ? `Estás en ${tool.getAttribute('aria-label') || tool.title}.` : 'Estás en una herramienta de Lyra.';
          },
          hoy: () => {
            const count = appState.tasks.filter(task => !task.done).length;
            return `Estás en Inicio. Tienes ${count} ${count === 1 ? 'tarea pendiente' : 'tareas pendientes'}.`;
          }
        };
        play('lee', { priority: 2, hold: 180 });
        showNotchFeedback(summaries[appState.activeTab]?.() || 'Estás en el panel de Lyra.', false, { title: 'Esta vista', icon: 'asistente' });
      }

      return {
        play, settle, refreshStatus, startOperation, getReaction, drawFace, drawAmbient, drawProp, face: motionFace, readView,
        isPlaying: () => Boolean(active || pending.length),
        setNoticeError(on) { noticeError = on; refreshStatus(); },
        setConflicts(count) { conflicts = count; refreshStatus(); },
        setPaused(on) { paused = on; refreshStatus(); },
        setVoice(on) {
          if (voiceActive === on) return;
          voiceActive = on;
          if (on) play('escucha', { priority: 2 });
          else if (active?.clip.id === 'escucha') active.started = Math.max(active.started, performance.now() - listeningTime);
          refreshStatus();
        },
        noteInput(hasText) {
          if (!hasText) { composing = false; return; }
          if (!composing && play('escribe')) composing = true;
        },
        noteSaved() {
          composing = false;
          if (active?.clip.id === 'escribe' || pending.some(entry => entry.clip.id === 'escribe')) return;
          play('escribe', { hold: 180 });
        }
      };
    })();

    const lyraCatPlacement = (() => {
      const find = id => document.getElementById(id);
      const hostIds = { home: 'catHomeSlot', assistant: 'aiCatHeader', toolbar: 'catToolbarSlot', pill: 'catCanvasMiniSlot', hover: 'catCanvasHoverSlot', drop: 'catCanvasDropSlot', notice: 'catCanvasNoticeSlot' };
      const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
      let pointer;


      function position(node, mode) {
        const rect = node?.getBoundingClientRect();
        if (!rect?.width || !rect.height) return null;
        const center = mode === 'toolbar' ? .34 : .5;
        return { x: rect.left + rect.width * center, y: rect.top + rect.height * .51, width: rect.width, height: rect.height, center };
      }

      function destination() {
        if (appState.notchLevel < 2 && (appState.isDraggingOverWindow || appState.isDraggingOverNotch)) return 'drop';
        if (appState.notchLevel < 2 && find('lyraNotch')?.hasAttribute?.('data-cat-performing')
          && find('notchNotice')?.classList.contains('is-visible')) return 'notice';
        if (appState.notchLevel === 0) return 'pill';
        if (appState.notchLevel === 1) return 'hover';
        if (appState.activeTab === 'hoy') return 'home';
        if (appState.activeTab === 'asistente') return 'assistant';
        return 'toolbar';
      }

      function place() {
        const button = find('catTopButton');
        const mode = destination();
        const host = find(hostIds[mode]);
        if (!button || !host) return null;
        if (button.parentElement !== host) {
          const focused = document.activeElement === button;
          host.append(button);
          if (focused) button.focus({ preventScroll: true });
        }
        button.dataset.catPosition = mode;
        return { button, mode, host, anchor: position(button, mode) };
      }

      function updateGaze(placement) {
        const p = placement?.anchor;
        if (!pointer || !p || appState.isSessionLocked || animMachine.currentState === 'sleep') {
          v2Spring.mouseX = 0;
          v2Spring.mouseY = 0;
          return;
        }
        const dx = pointer.x - p.x, dy = pointer.y - p.y;
        const distance = Math.max(43, Math.hypot(dx, dy) * .82);
        v2Spring.mouseX = clamp(dx / distance, -1, 1);
        v2Spring.mouseY = clamp(dy / distance, -1, 1);
      }

      function setPointer(event) {
        if (event?.pointerType === 'touch') return;
        pointer = event ? { x: event.clientX, y: event.clientY } : null;
        if (animMachine.currentState !== 'sleep') wakeRenderLoop();
      }

      function openMenu(button) {
        const menu = find('catContextMenu');
        const panel = find('viewLevel2').getBoundingClientRect();
        const anchor = button.getBoundingClientRect();
        const below = anchor.bottom - panel.top + 4;
        const above = anchor.top - panel.top - 4;
        const openBelow = panel.height - below >= Math.min(220, above);
        const maxHeight = Math.max(0, (openBelow ? panel.height - below : above) - 6);
        menu.style.maxHeight = `${maxHeight}px`;
        menu.style.top = openBelow ? `${below}px` : 'auto';
        menu.style.bottom = openBelow ? 'auto' : `${panel.height - above}px`;
        menu.classList.remove('hidden');
        const width = menu.offsetWidth;
        menu.style.left = `${clamp(anchor.left - panel.left, 6, Math.max(6, panel.width - width - 6))}px`;
        menu.scrollTop = 0;
        button.setAttribute('aria-expanded', 'true');
        menu.querySelector('button')?.focus({ preventScroll: true });
      }

      return { place, updateGaze, setPointer, openMenu };
    })();

    function ambientPulse(elapsed, start, end) {
      const phase = Math.min(1, Math.max(0, (elapsed - start) / (end - start)));
      return Math.sin(Math.PI * phase) ** 2;
    }

    const lyraCatAmbient = (() => {
      const duration = { coffee: 4950, book: 5220, stretch: 3020, curious: 3520, wink: 3180 };
      const everyday = ['coffee', 'curious', 'book', 'wink', 'stretch'];
      const studying = ['book', 'stretch', 'book'];
      const resting = ['coffee', 'stretch'];
      let context, nextAt, startAt, kind, cursor = 0;

      function gestureAt(now, layout, reaction) {
        if (appState.isSessionLocked || document.hidden || document.documentElement.classList.contains('notch-powered-off')) {
          kind = null;
          nextAt = undefined;
          return null;
        }
        const focus = appState.activeTab === 'focus';
        const breakTime = appState.pomodoroRunning && appState.focusPhase === 'break_mid';
        const key = focus ? (breakTime ? 'break' : appState.pomodoroRunning ? 'study' : 'focus') : appState.activeTab;
        const newContext = key !== context;
        const editing = appState.isInputFocused || document.activeElement?.matches?.(
          'textarea, input:not([type=button], [type=checkbox], [type=range], [type=radio]), [contenteditable=true]');
        const blocked = !layout?.anchor || reaction || document.hidden || appState.notchLevel !== 2
          || editing || appState.isSessionLocked || appState.isDraggingOverWindow
          || appState.isDraggingOverNotch || appState.commandPaletteOpen || !['idle', 'focus', 'coffee'].includes(animMachine.currentState);
        if (newContext && focus) cursor = 0;
        context = key;
        if (!kind) {
          if (newContext || blocked || nextAt === undefined) nextAt = now + (focus ? 600 : 1450);
          if (blocked || now < nextAt) return null;
          const order = focus ? (breakTime ? resting : studying) : everyday;
          kind = order[cursor++ % order.length];
          startAt = now;
        }
        if (!kind) return null;
        const elapsed = now - startAt;
        const total = duration[kind];
        if (elapsed >= total) {
          nextAt = now + (focus ? 6500 : 5400);
          kind = null;
          return null;
        }
        const ramp = Math.min(1, elapsed / 480, (total - elapsed) / 550);
        const amount = ramp * ramp * (3 - 2 * ramp);
        return { kind, elapsed: catMotionReduced() ? 1120 : elapsed, amount: catMotionReduced() ? 1 : amount };
      }
      gestureAt.isPlaying = () => Boolean(kind);
      gestureAt.stop = () => { kind = null; nextAt = undefined; };
      return gestureAt;
    })();

    function renderActiveCatCanvas(now = performance.now(), dt = 0) {
      const reaction = lyraCatInteraction.getReaction(now);
      let layout = lyraCatPlacement.place();
      const ambient = lyraCatAmbient(now, layout, reaction);
      const notch = document.getElementById('lyraNotch');
      const performing = Boolean(reaction || ambient);
      if (notch?.hasAttribute?.('data-cat-performing') !== performing) {
        notch?.toggleAttribute('data-cat-performing', performing);
        layout = lyraCatPlacement.place();
      }
      lyraCatPlacement.updateGaze(layout);
      if (dt > 0) stepV2Physics(dt);
      const cat = document.getElementById('catTopButton');
      if (ambient?.amount) cat.dataset.catGesture = ambient.kind;
      else if (cat) delete cat.dataset.catGesture;
      if (!layout?.anchor) return;

      const { button, mode, host } = layout;
      const width = host.clientWidth || 36, height = host.clientHeight || 36;
      const surface = getOrCreateCanvas('catTopButton', width, height);
      if (!surface) return;
      const { ctx, w, h } = surface;
      ctx.clearRect(0, 0, w, h);
      const prop = reaction?.clip.prop;
      const hasProp = Boolean(prop && prop !== 'none');
      const split = mode === 'toolbar' || (hasProp && w >= 55);
      button.toggleAttribute('data-cat-prop', hasProp && reaction.pose.show > .025);
      const faceWidth = split ? Math.min(w, mode === 'toolbar' ? 45 : w * .62) : w;
      const face = { ctx, w: faceWidth, h };
      const options = { compact: true, scaleMult: mode === 'assistant' ? 1.06 : 1.04, reactive: true };
      ctx.save();
      if (split) ctx.translate(w * .34 - faceWidth * .5, 0);
      if (ambient) lyraCatInteraction.drawAmbient(face, options, ambient);
      else lyraCatInteraction.drawFace(face, options, reaction);
      ctx.restore();
      if (hasProp) lyraCatInteraction.drawProp(surface, reaction, !split);
    }

    function animationTick(now) {
      const dt = Math.min(0.06, (now - renderLoopController.lastFrameTime) / 1000);
      renderLoopController.lastFrameTime = now;
      tickAnimationLockQueue(now);
      renderActiveCatCanvas(now, dt);

      if ((window.LyraDesktop?.canRest() || window.LyraPreview?.canRest()) && animMachine.lockUntil === 0 && !lyraCatInteraction.isPlaying() && !lyraCatAmbient.isPlaying()) {
        pauseRenderLoopInDeepSleep();
        return;
      }
      const asleepMs = appState.sleepStartedAt ? (Date.now() - appState.sleepStartedAt) : 0;
      const shouldStopLoop = animMachine.currentState === 'sleep' && v2Spring.sleepAmount > 0.96
        && asleepMs > 4500 && animMachine.lockUntil === 0 && !appState.pomodoroRunning && !appState.isDraggingOverWindow && !lyraCatInteraction.isPlaying() && !lyraCatAmbient.isPlaying();
      if (shouldStopLoop) { pauseRenderLoopInDeepSleep(); return; }
      renderLoopController.rafId = requestAnimationFrame(animationTick);
    }
