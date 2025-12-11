(() => {
  const STATES = {
    IDLE: "idle",
    FINGER_WALKING: "finger_walking",
    CARESSING: "caressing",
    BITING: "biting",
    ESCAPED: "escaped",
    DEAD: "dead",
  };

  const LEVELS = {
    1: {
      id: 1,
      name: "Loro gruñón",
      damagePerSecond: 5,
      strongBiteChance: 0,
      strongBiteMultiplier: 1,
    },
    2: {
      id: 2,
      name: "Mordisco sorpresa",
      damagePerSecond: 5,
      strongBiteChance: 0.4, // 40% de probabilidad de mordisco fuerte
      strongBiteMultiplier: 2, // hace el doble de daño
    },
    3: { id: 3, name: "Próximamente", locked: true },
    4: { id: 4, name: "Próximamente", locked: true },
    5: { id: 5, name: "Próximamente", locked: true },
  };

  const MAX_LIFE = 50;
  const SHAKE_TARGET = 40; // cantidad de "sacudidas" para escapar
  const SHAKE_DECAY_PER_TICK = 2;
  const SHAKE_TICK_MS = 120;

  let state = STATES.IDLE;
  let life = MAX_LIFE;
  let biteInterval = null;
  let shakeInterval = null;
  let shakeScore = 0;
  let currentLevelId = 1;
  let currentLevel = LEVELS[currentLevelId];

  const parrotEl = document.getElementById("parrot");
  const fingerEl = document.getElementById("finger");
  const overlayEl = document.getElementById("overlay-message");
  const gameAreaEl = document.getElementById("game-area");
  const lifeBarEl = document.getElementById("life-bar");
  const lifeTextEl = document.getElementById("life-text");
  const shakeContainerEl = document.getElementById("shake-meter-container");
  const shakeBarEl = document.getElementById("shake-bar");
  const btnUp = document.getElementById("btn-up");
  const btnDown = document.getElementById("btn-down");
  const levelLabelEl = document.getElementById("current-level-label");
  const levelButtons = Array.from(document.querySelectorAll(".level-btn"));

  // Crear sub-elementos del loro (pico y ala) en JS para mantener HTML limpio
  const beak = document.createElement("div");
  beak.className = "beak";
  parrotEl.appendChild(beak);

  const wing = document.createElement("div");
  wing.className = "wing";
  parrotEl.appendChild(wing);

  const brow = document.createElement("div");
  brow.className = "brow brow-right";
  parrotEl.appendChild(brow);

  const sleepBubble = document.createElement("div");
  sleepBubble.className = "sleep-bubble";
  parrotEl.appendChild(sleepBubble);

  function setLevel(levelId) {
    const lvl = LEVELS[levelId];
    if (!lvl || lvl.locked) return;
    currentLevelId = levelId;
    currentLevel = lvl;
    updateLevelUI();
    resetGame();
  }

  function updateLevelUI() {
    if (levelLabelEl) {
      levelLabelEl.textContent = `${currentLevel.id} · ${currentLevel.name}`;
    }
    levelButtons.forEach((btn) => {
      const btnLevel = Number(btn.dataset.level);
      btn.classList.toggle("active", btnLevel === currentLevelId);
    });
  }

  function resetGame() {
    state = STATES.IDLE;
    life = MAX_LIFE;
    shakeScore = 0;
    clearInterval(biteInterval);
    clearInterval(shakeInterval);
    biteInterval = null;
    shakeInterval = null;

    parrotEl.className = "sleeping";
    fingerEl.className = "";
    fingerEl.style.bottom = "-180px";

    overlayEl.classList.add("hidden");
    shakeContainerEl.classList.add("hidden");

    updateLifeUI();
    updateShakeUI();
  }

  function triggerStrongBiteFX() {
    parrotEl.classList.add("bite-strong");
    gameAreaEl.classList.add("hit");
    setTimeout(() => {
      parrotEl.classList.remove("bite-strong");
      gameAreaEl.classList.remove("hit");
    }, 150);
  }

  function updateLifeUI() {
    const pct = Math.max(0, (life / MAX_LIFE) * 100);
    lifeBarEl.style.width = pct + "%";

    if (pct > 60) {
      lifeBarEl.style.background = "linear-gradient(90deg,#22c55e,#84cc16)";
    } else if (pct > 30) {
      lifeBarEl.style.background = "linear-gradient(90deg,#facc15,#f97316)";
    } else {
      lifeBarEl.style.background = "linear-gradient(90deg,#ef4444,#b91c1c)";
    }

    lifeTextEl.textContent = `${life} / ${MAX_LIFE}`;
  }

  function updateShakeUI() {
    const pct = Math.min(100, (shakeScore / SHAKE_TARGET) * 100);
    shakeBarEl.style.width = pct + "%";
  }

  function startFingerWalk() {
    if (state !== STATES.IDLE) return;

    state = STATES.FINGER_WALKING;
    parrotEl.className = "sleeping";
    fingerEl.classList.add("walk-in");

    // Cuando termina la animación de subir el dedo, empieza la caricia
    const onAnimationEnd = () => {
      fingerEl.removeEventListener("animationend", onAnimationEnd);
      fingerEl.classList.remove("walk-in");
      startCaress();
    };

    fingerEl.addEventListener("animationend", onAnimationEnd);
  }

  function startCaress() {
    if (state !== STATES.FINGER_WALKING) return;

    state = STATES.CARESSING;
    parrotEl.className = "caressed";
    fingerEl.classList.add("caressing");

    // Después de un rato de caricia, el loro se enoja
    setTimeout(() => {
      startBite();
    }, 1800);
  }

  function startBite() {
    if (state !== STATES.CARESSING) return;

    state = STATES.BITING;
    parrotEl.className = "angry";
    fingerEl.classList.remove("caressing");
    fingerEl.classList.add("shaking");

    shakeContainerEl.classList.remove("hidden");
    shakeScore = 0;
    updateShakeUI();

    // Daño por segundo
    biteInterval = setInterval(() => {
      if (state !== STATES.BITING) return;

      let damage = currentLevel.damagePerSecond ?? 5;
      let isStrong = false;

      if (currentLevel.strongBiteChance && Math.random() < currentLevel.strongBiteChance) {
        const mult = currentLevel.strongBiteMultiplier || 2;
        damage = Math.round(damage * mult);
        isStrong = true;
      }

      life -= damage;
      if (life < 0) life = 0;
      updateLifeUI();

      if (isStrong) {
        triggerStrongBiteFX();
      }

      if (life <= 0) {
        onPlayerDead();
      }
    }, 1000);

    // Decaimiento del "shake" para obligar a seguir sacudiendo
    shakeInterval = setInterval(() => {
      if (state !== STATES.BITING) return;
      shakeScore = Math.max(0, shakeScore - SHAKE_DECAY_PER_TICK);
      updateShakeUI();
    }, SHAKE_TICK_MS);
  }

  function registerShake() {
    if (state !== STATES.BITING) return;

    shakeScore += 3;
    updateShakeUI();

    if (shakeScore >= SHAKE_TARGET) {
      onEscaped();
    }
  }

  function onEscaped() {
    state = STATES.ESCAPED;
    clearInterval(biteInterval);
    clearInterval(shakeInterval);
    biteInterval = null;
    shakeInterval = null;

    parrotEl.className = "sleeping";
    fingerEl.classList.remove("shaking");

    showOverlay(
      "¡Te safaste!",
      "El loro gruñón se calmó… por ahora.",
      "Toca o haz clic para jugar otra vez."
    );
  }

  function onPlayerDead() {
    state = STATES.DEAD;
    clearInterval(biteInterval);
    clearInterval(shakeInterval);
    biteInterval = null;
    shakeInterval = null;

    fingerEl.classList.remove("shaking");
    parrotEl.className = "angry";

    showOverlay(
      "¡Perdiste!",
      "El loro no soltó tu dedo y te quedaste sin vida.",
      "Toca o haz clic para intentarlo de nuevo."
    );
  }

  function showOverlay(title, text, hint) {
    overlayEl.innerHTML = `
      <h2>${title}</h2>
      <p>${text}</p>
      <span>${hint}</span>
    `;
    overlayEl.classList.remove("hidden");
  }

  // Controles de teclado
  function handleKeyDown(e) {
    const key = e.key.toLowerCase();

    if (["1", "2", "3", "4", "5"].includes(key) && state === STATES.IDLE) {
      setLevel(Number(key));
      return;
    }

    if (state === STATES.IDLE) {
      // Empezar juego con cualquier tecla
      startFingerWalk();
      return;
    }

    if (["arrowup", "w", "arrowdown", "s"].includes(key)) {
      registerShake();
    }
  }

  // Controles táctiles / mouse
  function handleTapStartGame() {
    if ([STATES.IDLE].includes(state)) {
      startFingerWalk();
    } else if ([STATES.ESCAPED, STATES.DEAD].includes(state)) {
      resetGame();
      // pequeño delay visual antes de iniciar de nuevo
      setTimeout(() => startFingerWalk(), 150);
    }
  }

  function handleShakeButton() {
    if (state === STATES.IDLE) {
      startFingerWalk();
    } else {
      registerShake();
    }
  }

  document.addEventListener("keydown", handleKeyDown);
  document.getElementById("game-area").addEventListener("click", handleTapStartGame);
  overlayEl.addEventListener("click", handleTapStartGame);

  // Soporte táctil básico
  document.getElementById("game-area").addEventListener("touchstart", (e) => {
    e.preventDefault();
    handleTapStartGame();
  });

  btnUp.addEventListener("click", handleShakeButton);
  btnDown.addEventListener("click", handleShakeButton);
  btnUp.addEventListener("touchstart", (e) => {
    e.preventDefault();
    handleShakeButton();
  });
  btnDown.addEventListener("touchstart", (e) => {
    e.preventDefault();
    handleShakeButton();
  });

  // Eventos de selección de nivel
  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const lvl = Number(btn.dataset.level);
      setLevel(lvl);
    });
  });

  // Iniciar estado inicial
  resetGame();
  updateLevelUI();
})();


