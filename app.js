(() => {
  // ============================================================
  // 0. THEME MANAGEMENT (light / dark with localStorage)
  // ============================================================
  const THEME_KEY = 'velo_theme';
  function getInitialTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const sun = document.getElementById('icon-sun');
    const moon = document.getElementById('icon-moon');
    if (sun && moon) {
      sun.classList.toggle('hidden', theme === 'dark');
      moon.classList.toggle('hidden', theme !== 'dark');
    }
    try { localStorage.setItem(THEME_KEY, theme); } catch {}
  }

  applyTheme(getInitialTheme());

  // ============================================================
  // 1. CITY GRAPH DATA (Ciudad Central)
  // ============================================================
  const WORLD_W = 1000;
  const WORLD_H = 680;

  const X_COORDS = [90, 230, 370, 505, 645, 785, 915];
  const Y_COORDS = [95, 225, 345, 470, 590];

  const STREET_NAMES_V = [
    'Av. Oeste',
    'Calle Roble',
    'Av. Libertad',
    'Blvd. Central',
    'Calle Mirador',
    'Av. Este',
    'Anillo Periférico'
  ];
  const STREET_NAMES_H = [
    'Av. del Norte',
    'Calle Comercio',
    'Av. Reforma',
    'Calle del Río',
    'Av. Sur'
  ];

  const nodes = [];
  const nodeMap = new Map();
  const adj = new Map();

  function nodeId(c, r) { return `n_${c}_${r}`; }

  for (let r = 0; r < Y_COORDS.length; r++) {
    for (let c = 0; c < X_COORDS.length; c++) {
      const id = nodeId(c, r);
      const n = { id, c, r, x: X_COORDS[c], y: Y_COORDS[r], label: null };
      nodes.push(n);
      nodeMap.set(id, n);
      adj.set(id, []);
    }
  }

  function addEdge(a, b, weightMult = 1) {
    const na = nodeMap.get(a);
    const nb = nodeMap.get(b);
    if (!na || !nb) return;
    const dist = Math.hypot(na.x - nb.x, na.y - nb.y) * weightMult;
    adj.get(a).push({ to: b, w: dist });
    adj.get(b).push({ to: a, w: dist });
  }

  for (let r = 0; r < Y_COORDS.length; r++) {
    for (let c = 0; c < X_COORDS.length - 1; c++) {
      const isMain = r === 0 || r === 2 || r === 4;
      addEdge(nodeId(c, r), nodeId(c + 1, r), isMain ? 0.92 : 1.0);
    }
  }

  const bridgeCols = new Set([0, 1, 3, 5, 6]);
  for (let c = 0; c < X_COORDS.length; c++) {
    for (let r = 0; r < Y_COORDS.length - 1; r++) {
      if (r === 2 && !bridgeCols.has(c)) continue;
      const isMain = c === 2 || c === 3 || c === 5;
      addEdge(nodeId(c, r), nodeId(c, r + 1), isMain ? 0.92 : 1.0);
    }
  }

  const LANDMARKS = [
    { id: 'n_3_2', name: 'Plaza Mayor', short: 'Plaza Mayor' },
    { id: 'n_6_0', name: 'Aeropuerto Intl.', short: 'Aeropuerto' },
    { id: 'n_1_2', name: 'Estación Central', short: 'Estación Central' },
    { id: 'n_3_0', name: 'Parque Norte', short: 'Parque Norte' },
    { id: 'n_4_1', name: 'Distrito Tech', short: 'Distrito Tech' },
    { id: 'n_2_3', name: 'Mirador del Río', short: 'Mirador del Río' },
    { id: 'n_1_4', name: 'Hospital del Sur', short: 'Hospital Sur' },
    { id: 'n_5_3', name: 'Centro Comercial Sol', short: 'Mall Sol' },
    { id: 'n_0_1', name: 'Terminal Oeste', short: 'Terminal Oeste' },
    { id: 'n_5_4', name: 'Universidad Central', short: 'Universidad' },
    { id: 'n_2_0', name: 'Museo de Arte', short: 'Museo' },
    { id: 'n_6_4', name: 'Estadio Olímpico', short: 'Estadio' },
  ];

  const LANDMARK_BY_ID = new Map(LANDMARKS.map(l => [l.id, l]));

  function getNodeDisplayName(id) {
    const lm = LANDMARK_BY_ID.get(id);
    if (lm) return lm.name;
    const n = nodeMap.get(id);
    if (!n) return 'Ubicación';
    return `${STREET_NAMES_H[n.r]} y ${STREET_NAMES_V[n.c]}`;
  }

  function nearestNode(wx, wy) {
    let best = nodes[0];
    let bestD = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x - wx, n.y - wy);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function findRoute(startId, endId) {
    if (!startId || !endId || startId === endId) return [startId];
    const dist = new Map();
    const prev = new Map();
    const visited = new Set();
    const q = [{ id: startId, d: 0 }];
    dist.set(startId, 0);

    while (q.length) {
      q.sort((a, b) => a.d - b.d);
      const cur = q.shift();
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);
      if (cur.id === endId) break;
      for (const edge of adj.get(cur.id) || []) {
        const nd = cur.d + edge.w;
        if (nd < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, nd);
          prev.set(edge.to, cur.id);
          q.push({ id: edge.to, d: nd });
        }
      }
    }
    const path = [];
    let curr = endId;
    while (curr) {
      path.unshift(curr);
      if (curr === startId) break;
      curr = prev.get(curr);
    }
    return path[0] === startId ? path : [startId, endId];
  }

  function pathPixelLength(path) {
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const a = nodeMap.get(path[i]);
      const b = nodeMap.get(path[i + 1]);
      if (a && b) total += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return total;
  }

  const KM_PER_PX = 1.15 / 100;
  const BASE_SPEED_KMH = 38;

  function routeMetrics(path) {
    const px = pathPixelLength(path);
    const km = Math.max(0.6, px * KM_PER_PX);
    const minutes = Math.max(3, Math.round((km / BASE_SPEED_KMH) * 60 + 1.5));
    return { px, km, minutes };
  }

  // ============================================================
  // 2. VEHICLES, DRIVERS & PRICING
  // ============================================================
  const RIDE_CLASSES = [
    { id: 'velo_x', name: 'Velo X', desc: 'Viajes cotidianos accesibles', seats: 4, base: 2.50, perKm: 1.05, perMin: 0.18, etaBonus: 0 },
    { id: 'comfort', name: 'Velo Comfort', desc: 'Sedanes recientes con más espacio', seats: 4, base: 3.80, perKm: 1.38, perMin: 0.24, etaBonus: 1 },
    { id: 'xl', name: 'Velo XL', desc: 'Camionetas para grupos o equipaje', seats: 6, base: 5.20, perKm: 1.75, perMin: 0.30, etaBonus: 2 }
  ];

  const DRIVER_PROFILES = [
    { id: 'd1', name: 'Carlos Mendoza', rating: 4.94, plate: 'VLO-482', car: 'Toyota Corolla Gris', initials: 'CM' },
    { id: 'd2', name: 'Lucía Fernández', rating: 4.97, plate: 'MTR-915', car: 'Honda Civic Blanco', initials: 'LF' },
    { id: 'd3', name: 'Mateo Herrera', rating: 4.89, plate: 'CTY-307', car: 'Hyundai Tucson Azul', initials: 'MH' },
    { id: 'd4', name: 'Sofía Paredes', rating: 4.95, plate: 'URB-724', car: 'Kia Niro Negro', initials: 'SP' },
    { id: 'd5', name: 'Andrés Vega', rating: 4.91, plate: 'VLO-619', car: 'Mazda 3 Plata', initials: 'AV' }
  ];

  const PASSENGER_NAMES = ['Valeria Soto', 'Diego Morales', 'Camila Rojas', 'Nicolás Díaz', 'Elena Castro'];
  const STORAGE_KEY = 'velo_public_v1';

  function calcFare(cls, km, minutes, surge = 1.0) {
    const raw = (cls.base + km * cls.perKm + minutes * cls.perMin) * surge;
    return {
      base: cls.base,
      distCost: km * cls.perKm,
      timeCost: minutes * cls.perMin,
      surge,
      total: Math.round(raw * 100) / 100
    };
  }

  function formatMoney(v) {
    return '$' + Number(v || 0).toFixed(2);
  }

  function todayLabel() {
    const d = new Date();
    const date = d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `${date} · ${time}`;
  }

  const DEFAULT_HISTORY = [
    {
      id: 'h_seed_1',
      role: 'passenger',
      date: 'Hoy · 09:15',
      pickupId: 'n_1_2',
      dropoffId: 'n_4_1',
      rideClass: 'Velo X',
      km: 5.4,
      fare: 10.60,
      tip: 1.00,
      rating: 5,
      status: 'Completado',
      counterparty: 'Lucía Fernández'
    },
    {
      id: 'h_seed_2',
      role: 'driver',
      date: 'Hoy · 10:42',
      pickupId: 'n_6_0',
      dropoffId: 'n_3_2',
      rideClass: 'Velo Comfort',
      km: 8.9,
      fare: 19.80,
      tip: 2.00,
      rating: 5,
      status: 'Completado',
      counterparty: 'Valeria Soto'
    }
  ];

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        history: state.history,
        driverEarnings: state.driverEarnings,
        driverTripsToday: state.driverTripsToday,
        walletBalance: state.walletBalance
      }));
    } catch {}
  }

  // ============================================================
  // 3. STATE
  // ============================================================
  const persisted = loadPersisted();

  const state = {
    activeTab: 'passenger',
    simSpeed: 1,
    pinMode: 'dropoff',
    surge: 1.1,
    pickupId: 'n_3_2',
    dropoffId: 'n_6_0',
    selectedClassId: 'velo_x',
    paymentMethod: 'card',
    walletBalance: persisted?.walletBalance ?? 48.00,
    tripPhase: 'idle',
    activeTrip: null,
    chatOpen: false,
    chatMessages: [],
    ratingDraft: 5,
    tipDraft: 1,
    driverOnline: true,
    driverEarnings: persisted?.driverEarnings ?? 34.50,
    driverTripsToday: persisted?.driverTripsToday ?? 3,
    pendingRequests: [],
    driverAutoReqTimer: 0,
    history: Array.isArray(persisted?.history) ? persisted.history : [...DEFAULT_HISTORY],
    cars: [],
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    panStartX: 0,
    panStartY: 0,
    searchElapsed: 0,
    arrivedElapsed: 0
  };

  ['n_2_1', 'n_4_2', 'n_1_3', 'n_5_1', 'n_3_3'].forEach((nid, i) => {
    const prof = DRIVER_PROFILES[i % DRIVER_PROFILES.length];
    const neighbors = adj.get(nid) || [];
    const target = neighbors[i % neighbors.length]?.to || nid;
    const nA = nodeMap.get(nid);
    const nB = nodeMap.get(target);
    state.cars.push({
      id: prof.id,
      profile: prof,
      fromId: nid,
      toId: target,
      progress: (i * 0.23) % 0.9,
      x: nA.x,
      y: nA.y,
      angle: Math.atan2(nB.y - nA.y, nB.x - nA.x),
      speed: 36 + (i % 3) * 8,
      isAssigned: false
    });
  });

  // ============================================================
  // 4. DOM HELPERS & TOASTS
  // ============================================================
  const canvas = document.getElementById('city-map');
  const ctx = canvas.getContext('2d');
  const mapContainer = document.getElementById('map-container');
  const panelPassenger = document.getElementById('panel-passenger');
  const panelDriver = document.getElementById('panel-driver');
  const viewLive = document.getElementById('view-live');
  const viewHistory = document.getElementById('view-history');
  const historyList = document.getElementById('history-list');

  function showToast(msg, tone = 'info') {
    const box = document.getElementById('toast-container');
    const el = document.createElement('div');
    const color = tone === 'success' ? 'var(--success)' : tone === 'error' ? 'var(--error)' : tone === 'warning' ? 'var(--warning)' : 'var(--accent)';
    el.className = 'toast anim-slide';
    el.innerHTML = `<span class="status-dot" style="background:${color}"></span><span>${msg}</span>`;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function getPalette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (!dark) {
      return {
        light: true,
        land: '#f1f3f6',
        block: '#e4e8ee',
        blockBorder: '#d8dee6',
        park: '#d3ebd5',
        parkBorder: '#b6ddb9',
        water: '#bfdcf5',
        waterEdge: '#9ac2e6',
        roadCase: '#cfd6df',
        roadFill: '#ffffff',
        roadMainFill: '#fffdf7',
        roadCenter: '#e0e5ec',
        label: '#475569',
        landmarkText: '#0f172a',
        landmarkHalo: 'rgba(255,255,255,0.92)',
        carBody: '#111827',
        carWindshield: '#93c5fd',
        primary: '#2563eb',
        success: '#15803d',
        error: '#dc2626',
        cardBg: '#ffffff'
      };
    }
    return {
      light: false,
      land: '#111620',
      block: '#19202d',
      blockBorder: '#232c3d',
      park: '#152922',
      parkBorder: '#1f3d32',
      water: '#10253b',
      waterEdge: '#1a3859',
      roadCase: '#090c12',
      roadFill: '#293243',
      roadMainFill: '#333f54',
      roadCenter: '#415069',
      label: '#94a3b8',
      landmarkText: '#f1f5f9',
      landmarkHalo: 'rgba(17,22,32,0.92)',
      carBody: '#e2e8f0',
      carWindshield: '#1e3a5f',
      primary: '#3b82f6',
      success: '#22c55e',
      error: '#ef4444',
      cardBg: '#121721'
    };
  }

  // ============================================================
  // 5. MAP TRANSFORMS & RENDERING
  // ============================================================
  let viewW = 800;
  let viewH = 500;
  let baseScale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function computeViewTransform() {
    const rect = mapContainer.getBoundingClientRect();
    viewW = Math.max(280, rect.width);
    viewH = Math.max(280, rect.height);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = 20;
    baseScale = Math.min((viewW - pad * 2) / WORLD_W, (viewH - pad * 2) / WORLD_H);
    if (viewW < 640) baseScale = Math.max(baseScale, viewW / (WORLD_W * 0.96));
    const s = baseScale * state.zoom;
    offsetX = (viewW - WORLD_W * s) / 2 + state.panX;
    offsetY = (viewH - WORLD_H * s) / 2 + state.panY;
  }

  function screenToWorld(sx, sy) {
    const s = baseScale * state.zoom;
    return { x: (sx - offsetX) / s, y: (sy - offsetY) / s };
  }

  const PARKS = [
    { x: 400, y: 120, w: 80, h: 80, r: 10 },
    { x: 530, y: 120, w: 90, h: 80, r: 10 },
    { x: 118, y: 252, w: 88, h: 72, r: 12 },
    { x: 672, y: 496, w: 88, h: 72, r: 10 },
  ];

  function drawRoundedRect(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawPinBadge(x, y, text, accent, p) {
    const s = baseScale * state.zoom;
    const fSize = Math.max(12, Math.min(13, 12 / s));
    ctx.save();
    ctx.font = `700 ${fSize}px system-ui, -apple-system, sans-serif`;
    const w = ctx.measureText(text).width + 14;
    const h = fSize + 9;
    ctx.fillStyle = p.cardBg;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    drawRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.landmarkText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawMap(timeSec) {
    const p = getPalette();
    const s = baseScale * state.zoom;

    ctx.fillStyle = p.land;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(s, s);

    // Blocks
    for (let r = 0; r < Y_COORDS.length - 1; r++) {
      for (let c = 0; c < X_COORDS.length - 1; c++) {
        if (r === 2) continue;
        const x = X_COORDS[c] + 18;
        const y = Y_COORDS[r] + 18;
        const w = X_COORDS[c + 1] - X_COORDS[c] - 36;
        const h = Y_COORDS[r + 1] - Y_COORDS[r] - 36;
        ctx.fillStyle = p.block;
        ctx.strokeStyle = p.blockBorder;
        ctx.lineWidth = 1.2 / s;
        drawRoundedRect(x, y, w, h, 8);
        ctx.fill();
        ctx.stroke();

        if (!(r === 0 && (c === 2 || c === 3))) {
          ctx.fillStyle = p.light ? 'rgba(148,163,184,0.16)' : 'rgba(255,255,255,0.03)';
          drawRoundedRect(x + 8, y + 8, w * 0.42, h * 0.45, 4);
          ctx.fill();
          drawRoundedRect(x + w * 0.54, y + h * 0.35, w * 0.36, h * 0.52, 4);
          ctx.fill();
        }
      }
    }

    // Parks
    for (const pk of PARKS) {
      ctx.fillStyle = p.park;
      ctx.strokeStyle = p.parkBorder;
      ctx.lineWidth = 1.5 / s;
      drawRoundedRect(pk.x, pk.y, pk.w, pk.h, pk.r);
      ctx.fill();
      ctx.stroke();
    }

    // River
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-160, 412);
    ctx.bezierCurveTo(180, 382, 340, 434, 520, 404);
    ctx.bezierCurveTo(700, 376, 860, 432, 1180, 398);
    ctx.lineWidth = 52;
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.waterEdge;
    ctx.stroke();
    ctx.lineWidth = 44;
    ctx.strokeStyle = p.water;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = p.light ? '#3b73a5' : '#6ca6d9';
    ctx.font = `italic 600 ${Math.max(12, 12 / s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Río Central', 440, 412);
    ctx.restore();

    // Roads
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawEdges = (lineWidth, strokeStyle, mainOnly = false) => {
      ctx.beginPath();
      for (const n of nodes) {
        for (const edge of adj.get(n.id) || []) {
          if (n.id > edge.to) continue;
          const nb = nodeMap.get(edge.to);
          const isMain = (n.r === nb.r && (n.r === 0 || n.r === 2 || n.r === 4)) ||
                         (n.c === nb.c && (n.c === 2 || n.c === 3 || n.c === 5));
          if (mainOnly && !isMain) continue;
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(nb.x, nb.y);
        }
      }
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = strokeStyle;
      ctx.stroke();
    };

    drawEdges(20, p.roadCase);
    drawEdges(15, p.roadFill);
    drawEdges(17, p.roadMainFill, true);

    ctx.save();
    ctx.setLineDash([8, 10]);
    drawEdges(1.5, p.roadCenter, true);
    ctx.restore();

    if (s > 0.58) {
      ctx.font = `500 ${Math.min(13, Math.max(12, 11 / s))}px system-ui, sans-serif`;
      ctx.fillStyle = p.label;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      [0, 2, 4].forEach(r => ctx.fillText(STREET_NAMES_H[r], 435, Y_COORDS[r] - 18));
    }

    const drawPath = (path, color, width, dashed = false) => {
      if (!path || path.length < 2) return;
      ctx.save();
      ctx.beginPath();
      path.forEach((id, i) => {
        const n = nodeMap.get(id);
        if (!n) return;
        if (i === 0) ctx.moveTo(n.x, n.y);
        else ctx.lineTo(n.x, n.y);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (dashed) ctx.setLineDash([10, 10]);
      ctx.strokeStyle = p.light ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.88)';
      ctx.lineWidth = width + 4;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };

    if (state.activeTrip) {
      const trip = state.activeTrip;
      if (state.tripPhase === 'en_route') {
        drawPath(trip.tripPath, p.label, 5, true);
        drawPath(trip.approachPath, p.primary, 6, false);
      } else if (state.tripPhase === 'arrived' || state.tripPhase === 'in_trip') {
        drawPath(trip.tripPath, p.primary, 7, false);
      } else if (state.tripPhase === 'searching') {
        drawPath(trip.tripPath, p.primary, 6, true);
      }
    } else if (state.activeTab === 'passenger' && state.pickupId !== state.dropoffId) {
      drawPath(findRoute(state.pickupId, state.dropoffId), p.primary, 6, false);
    }

    if (state.tripPhase === 'searching' && state.activeTrip) {
      const pk = nodeMap.get(state.activeTrip.pickupId);
      if (pk) {
        for (let k = 0; k < 2; k++) {
          const ph = (timeSec * 0.75 + k * 0.5) % 1;
          ctx.beginPath();
          ctx.arc(pk.x, pk.y, 18 + ph * 115, 0, Math.PI * 2);
          ctx.fillStyle = p.primary;
          ctx.globalAlpha = (1 - ph) * 0.16;
          ctx.fill();
          ctx.strokeStyle = p.primary;
          ctx.lineWidth = 2;
          ctx.globalAlpha = (1 - ph) * 0.55;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    // Landmarks
    for (const lm of LANDMARKS) {
      const n = nodeMap.get(lm.id);
      if (!n) continue;
      const sel = (state.activeTrip ? state.activeTrip.pickupId : state.pickupId) === lm.id ||
                  (state.activeTrip ? state.activeTrip.dropoffId : state.dropoffId) === lm.id;
      ctx.beginPath();
      ctx.arc(n.x, n.y, sel ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = p.cardBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.label;
      ctx.stroke();

      if (!sel) {
        const ty = n.y + (n.r === 4 ? -17 : 18);
        ctx.font = `600 ${Math.max(12, Math.min(13, 12 / s))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(lm.short).width;
        ctx.fillStyle = p.landmarkHalo;
        drawRoundedRect(n.x - tw / 2 - 5, ty - 8.5, tw + 10, 17, 5);
        ctx.fill();
        ctx.fillStyle = p.landmarkText;
        ctx.fillText(lm.short, n.x, ty);
      }
    }

    // Cars
    for (const car of state.cars) {
      const isAssigned = state.activeTrip && state.activeTrip.carId === car.id &&
        ['en_route', 'arrived', 'in_trip'].includes(state.tripPhase);
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);

      if (isAssigned) {
        ctx.beginPath();
        ctx.arc(0, 0, 17 + Math.sin(timeSec * 5) * 2, 0, Math.PI * 2);
        ctx.fillStyle = p.primary;
        ctx.globalAlpha = 0.24;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      drawRoundedRect(-11, -4.5, 24, 13, 4);
      ctx.fill();

      ctx.fillStyle = isAssigned ? p.primary : p.carBody;
      drawRoundedRect(-12, -6.5, 24, 13, 4);
      ctx.fill();

      ctx.fillStyle = p.carWindshield;
      drawRoundedRect(1, -4.5, 6.5, 9, 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(10.5, -4.5, 2, 2.5);
      ctx.fillRect(10.5, 2, 2, 2.5);
      ctx.restore();
    }

    // Pins
    const activePickup = state.activeTrip ? state.activeTrip.pickupId : state.pickupId;
    const activeDropoff = state.activeTrip ? state.activeTrip.dropoffId : state.dropoffId;

    const pk = nodeMap.get(activePickup);
    if (pk) {
      const pulse = (Math.sin(timeSec * 3.8) + 1) / 2;
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 13 + pulse * 5, 0, Math.PI * 2);
      ctx.fillStyle = p.success;
      ctx.globalAlpha = 0.2 - pulse * 0.12;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = p.success;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      drawPinBadge(pk.x, pk.y - 26, 'Origen', p.success, p);
    }

    if (activeDropoff && activeDropoff !== activePickup) {
      const dp = nodeMap.get(activeDropoff);
      if (dp) {
        ctx.beginPath();
        ctx.rect(dp.x - 8.5, dp.y - 8.5, 17, 17);
        ctx.fillStyle = p.error;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.beginPath();
        ctx.rect(dp.x - 2.8, dp.y - 2.8, 5.6, 5.6);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        drawPinBadge(dp.x, dp.y - 26, 'Destino', p.error, p);
      }
    }

    ctx.restore();
  }

  // ============================================================
  // 6. SIMULATION LOOP
  // ============================================================
  let lastTs = performance.now();
  let uiAccum = 0;

  function advanceCarOnPath(car, path, dt, speedPxPerSec) {
    if (!path || path.length < 2) return true;
    if (car.routeIdx === undefined) car.routeIdx = 0;
    let remain = dt * speedPxPerSec;

    while (remain > 0 && car.routeIdx < path.length - 1) {
      const a = nodeMap.get(path[car.routeIdx]);
      const b = nodeMap.get(path[car.routeIdx + 1]);
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const leftInSeg = segLen * (1 - car.routeSegT);
      if (remain < leftInSeg) {
        car.routeSegT += remain / segLen;
        remain = 0;
      } else {
        remain -= leftInSeg;
        car.routeIdx++;
        car.routeSegT = 0;
      }
    }

    if (car.routeIdx >= path.length - 1) {
      const last = nodeMap.get(path[path.length - 1]);
      car.x = last.x;
      car.y = last.y;
      car.fromId = last.id;
      return true;
    }
    const a = nodeMap.get(path[car.routeIdx]);
    const b = nodeMap.get(path[car.routeIdx + 1]);
    car.x = a.x + (b.x - a.x) * car.routeSegT;
    car.y = a.y + (b.y - a.y) * car.routeSegT;
    car.angle = Math.atan2(b.y - a.y, b.x - a.x);
    return false;
  }

  function computeTripProgress(car, path) {
    if (!path || path.length < 2) return 1;
    const total = pathPixelLength(path);
    if (total <= 0) return 1;
    let done = 0;
    const idx = Math.min(car.routeIdx || 0, path.length - 1);
    for (let i = 0; i < idx; i++) {
      const a = nodeMap.get(path[i]);
      const b = nodeMap.get(path[i + 1]);
      done += Math.hypot(b.x - a.x, b.y - a.y);
    }
    if (idx < path.length - 1) {
      const a = nodeMap.get(path[idx]);
      const b = nodeMap.get(path[idx + 1]);
      done += Math.hypot(b.x - a.x, b.y - a.y) * (car.routeSegT || 0);
    }
    return Math.max(0, Math.min(1, done / total));
  }

  function tick(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const dt = rawDt * state.simSpeed;

    for (const car of state.cars) {
      if (car.isAssigned) continue;
      const a = nodeMap.get(car.fromId);
      const b = nodeMap.get(car.toId);
      if (!a || !b) continue;
      const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      car.progress += (car.speed * dt) / len;
      if (car.progress >= 1) {
        car.progress = 0;
        const prev = car.fromId;
        car.fromId = car.toId;
        const options = (adj.get(car.fromId) || []).map(e => e.to).filter(id => id !== prev);
        const fallback = (adj.get(car.fromId) || []).map(e => e.to);
        const pool = options.length ? options : fallback;
        car.toId = pool[Math.floor(Math.random() * pool.length)] || car.fromId;
      }
      const na = nodeMap.get(car.fromId);
      const nb = nodeMap.get(car.toId);
      car.x = na.x + (nb.x - na.x) * car.progress;
      car.y = na.y + (nb.y - na.y) * car.progress;
      car.angle = Math.atan2(nb.y - na.y, nb.x - na.x);
    }

    if (state.tripPhase === 'searching' && state.activeTrip) {
      state.searchElapsed += dt;
      if (state.activeTab === 'passenger' && !state.activeTrip.isDriverAccepted && state.searchElapsed >= 2.6) {
        assignNearestCarAndStart(false);
      }
    } else if (state.tripPhase === 'en_route' && state.activeTrip) {
      const car = state.cars.find(c => c.id === state.activeTrip.carId);
      if (car) {
        const done = advanceCarOnPath(car, state.activeTrip.approachPath, dt, 86);
        state.activeTrip.progress = computeTripProgress(car, state.activeTrip.approachPath);
        if (done) {
          state.tripPhase = 'arrived';
          state.arrivedElapsed = 0;
          state.activeTrip.progress = 1;
          showToast('Tu conductor ha llegado al punto de origen.', 'success');
          renderPanels();
        }
      }
    } else if (state.tripPhase === 'arrived' && state.activeTrip) {
      state.arrivedElapsed += dt;
      if (state.activeTab === 'passenger' && state.arrivedElapsed >= 3.8) {
        beginInTrip();
      }
    } else if (state.tripPhase === 'in_trip' && state.activeTrip) {
      const car = state.cars.find(c => c.id === state.activeTrip.carId);
      if (car) {
        const done = advanceCarOnPath(car, state.activeTrip.tripPath, dt, 78);
        state.activeTrip.progress = computeTripProgress(car, state.activeTrip.tripPath);
        if (done) completeActiveTrip();
      }
    }

    if (state.driverOnline && state.tripPhase === 'idle' && state.pendingRequests.length < 2) {
      state.driverAutoReqTimer += rawDt;
      if (state.driverAutoReqTimer >= (state.activeTab === 'driver' ? 5 : 18)) {
        state.driverAutoReqTimer = 0;
        spawnSimulatedDriverRequest();
      }
    }

    let reqChanged = false;
    state.pendingRequests = state.pendingRequests.filter(req => {
      if (req.fromPassenger) return true;
      req.ttl -= rawDt;
      if (req.ttl <= 0) { reqChanged = true; return false; }
      return true;
    });

    uiAccum += rawDt;
    if (uiAccum >= 0.22) {
      uiAccum = 0;
      updateMapOverlay();
      updateLiveProgressBars();
      if (reqChanged && state.activeTab === 'driver') renderDriverPanel();
      updateHeaderBadges();
    }

    drawMap(ts / 1000);
    requestAnimationFrame(tick);
  }

  // ============================================================
  // 7. TRIP ACTIONS
  // ============================================================
  function requestRide() {
    if (!state.pickupId || !state.dropoffId || state.pickupId === state.dropoffId) {
      showToast('Elige un origen y destino diferentes.', 'warning');
      return;
    }
    const cls = RIDE_CLASSES.find(c => c.id === state.selectedClassId) || RIDE_CLASSES[0];
    const tripPath = findRoute(state.pickupId, state.dropoffId);
    const metrics = routeMetrics(tripPath);
    const fare = calcFare(cls, metrics.km, metrics.minutes, state.surge);
    const pin = String(Math.floor(1000 + Math.random() * 9000));

    state.tripPhase = 'searching';
    state.searchElapsed = 0;
    state.chatOpen = false;
    state.chatMessages = [{ from: 'system', text: `PIN de seguridad para abordar: ${pin}` }];
    state.activeTrip = {
      id: 't_' + Date.now(),
      pickupId: state.pickupId,
      dropoffId: state.dropoffId,
      tripPath,
      approachPath: [],
      metrics,
      rideClass: cls,
      fare,
      paymentMethod: state.paymentMethod,
      pin,
      carId: null,
      driver: null,
      passengerName: 'Tú (Pasajero)',
      isDriverAccepted: false,
      progress: 0
    };

    state.pendingRequests = state.pendingRequests.filter(r => !r.fromPassenger);
    state.pendingRequests.unshift({
      id: state.activeTrip.id,
      fromPassenger: true,
      passengerName: 'Tu solicitud (Pasajero)',
      pickupId: state.pickupId,
      dropoffId: state.dropoffId,
      rideClass: cls.name,
      km: metrics.km,
      minutes: metrics.minutes,
      fare: fare.total,
      payout: Math.round(fare.total * 0.8 * 100) / 100,
      ttl: 999
    });

    showToast('Buscando un conductor cercano…', 'info');
    renderPanels();
  }

  function assignNearestCarAndStart(acceptedAsDriver) {
    if (!state.activeTrip) return;
    const pk = nodeMap.get(state.activeTrip.pickupId);
    let bestCar = state.cars[0];
    let bestDist = Infinity;
    for (const car of state.cars) {
      const d = Math.hypot(car.x - pk.x, car.y - pk.y);
      if (d < bestDist) { bestDist = d; bestCar = car; }
    }

    state.cars.forEach(c => { c.isAssigned = false; });
    bestCar.isAssigned = true;
    const startNode = nearestNode(bestCar.x, bestCar.y);
    const approachPath = findRoute(startNode.id, state.activeTrip.pickupId);
    bestCar.x = startNode.x;
    bestCar.y = startNode.y;
    bestCar.routeIdx = 0;
    bestCar.routeSegT = 0;

    state.activeTrip.carId = bestCar.id;
    state.activeTrip.driver = acceptedAsDriver
      ? { name: 'Tú (Conductor)', rating: 4.96, plate: 'VLO-001', car: 'Tu vehículo', initials: 'YO' }
      : bestCar.profile;
    state.activeTrip.approachPath = approachPath.length >= 2 ? approachPath : [startNode.id, state.activeTrip.pickupId];
    state.activeTrip.isDriverAccepted = acceptedAsDriver;
    state.activeTrip.progress = 0;
    state.tripPhase = 'en_route';

    state.pendingRequests = state.pendingRequests.filter(r => r.id !== state.activeTrip.id);
    state.chatMessages.push({
      from: 'driver',
      text: acceptedAsDriver ? 'Viaje aceptado. En camino al punto de origen.' : `Hola, soy ${bestCar.profile.name.split(' ')[0]}. Estoy en camino.`
    });

    showToast(acceptedAsDriver ? 'Viaje aceptado. Dirígete al punto de origen.' : `${bestCar.profile.name} aceptó tu viaje.`, 'success');
    renderPanels();
  }

  function beginInTrip() {
    if (!state.activeTrip) return;
    const car = state.cars.find(c => c.id === state.activeTrip.carId);
    const pk = nodeMap.get(state.activeTrip.pickupId);
    if (car && pk) { car.x = pk.x; car.y = pk.y; car.routeIdx = 0; car.routeSegT = 0; }
    state.activeTrip.progress = 0;
    state.tripPhase = 'in_trip';
    showToast('Viaje iniciado rumbo al destino.', 'info');
    renderPanels();
  }

  function completeActiveTrip() {
    if (!state.activeTrip) return;
    const car = state.cars.find(c => c.id === state.activeTrip.carId);
    if (car) {
      const dest = nodeMap.get(state.activeTrip.dropoffId);
      car.isAssigned = false;
      car.fromId = dest.id;
      const opts = (adj.get(dest.id) || []).map(e => e.to);
      car.toId = opts[0] || dest.id;
      car.progress = 0;
      car.routeIdx = 0;
      car.routeSegT = 0;
    }

    state.tripPhase = 'completed';
    state.ratingDraft = 5;
    state.tipDraft = 1;

    if (state.activeTrip.isDriverAccepted) {
      const payout = Math.round(state.activeTrip.fare.total * 0.8 * 100) / 100;
      state.driverEarnings = Math.round((state.driverEarnings + payout) * 100) / 100;
      state.driverTripsToday += 1;
      state.history.unshift({
        id: state.activeTrip.id,
        role: 'driver',
        date: todayLabel(),
        pickupId: state.activeTrip.pickupId,
        dropoffId: state.activeTrip.dropoffId,
        rideClass: state.activeTrip.rideClass.name,
        km: Number(state.activeTrip.metrics.km.toFixed(1)),
        fare: payout,
        tip: 0,
        rating: 5,
        status: 'Completado',
        counterparty: state.activeTrip.passengerName
      });
      savePersisted();
      showToast(`Viaje completado. Ganaste ${formatMoney(payout)}.`, 'success');
    } else {
      if (state.activeTrip.paymentMethod === 'wallet') {
        state.walletBalance = Math.max(0, Math.round((state.walletBalance - state.activeTrip.fare.total) * 100) / 100);
      }
      showToast('Llegaste a tu destino. ¡Gracias por viajar con Velo!', 'success');
    }
    renderPanels();
  }

  function finishRatingAndReset() {
    if (state.activeTrip && !state.activeTrip.isDriverAccepted) {
      const totalWithTip = state.activeTrip.fare.total + state.tipDraft;
      if (state.activeTrip.paymentMethod === 'wallet' && state.tipDraft > 0) {
        state.walletBalance = Math.max(0, Math.round((state.walletBalance - state.tipDraft) * 100) / 100);
      }
      state.history.unshift({
        id: state.activeTrip.id,
        role: 'passenger',
        date: todayLabel(),
        pickupId: state.activeTrip.pickupId,
        dropoffId: state.activeTrip.dropoffId,
        rideClass: state.activeTrip.rideClass.name,
        km: Number(state.activeTrip.metrics.km.toFixed(1)),
        fare: state.activeTrip.fare.total,
        tip: state.tipDraft,
        rating: state.ratingDraft,
        status: 'Completado',
        counterparty: state.activeTrip.driver?.name || 'Conductor Velo'
      });
      savePersisted();
      showToast(`Calificación enviada (${state.ratingDraft}★). Total: ${formatMoney(totalWithTip)}.`, 'success');
    }
    state.activeTrip = null;
    state.tripPhase = 'idle';
    state.chatOpen = false;
    renderPanels();
  }

  function cancelActiveTrip() {
    if (!state.activeTrip) return;
    const wasDriver = state.activeTrip.isDriverAccepted;
    state.cars.forEach(c => { c.isAssigned = false; });
    state.pendingRequests = state.pendingRequests.filter(r => r.id !== state.activeTrip.id);
    state.history.unshift({
      id: state.activeTrip.id,
      role: wasDriver ? 'driver' : 'passenger',
      date: todayLabel(),
      pickupId: state.activeTrip.pickupId,
      dropoffId: state.activeTrip.dropoffId,
      rideClass: state.activeTrip.rideClass.name,
      km: Number(state.activeTrip.metrics.km.toFixed(1)),
      fare: 0,
      tip: 0,
      rating: null,
      status: 'Cancelado',
      counterparty: wasDriver ? state.activeTrip.passengerName : (state.activeTrip.driver?.name || 'Sin asignar')
    });
    savePersisted();
    state.activeTrip = null;
    state.tripPhase = 'idle';
    showToast('Viaje cancelado.', 'warning');
    renderPanels();
  }

  function spawnSimulatedDriverRequest() {
    const lmA = LANDMARKS[Math.floor(Math.random() * LANDMARKS.length)];
    let lmB = LANDMARKS[Math.floor(Math.random() * LANDMARKS.length)];
    if (lmB.id === lmA.id) lmB = LANDMARKS[(LANDMARKS.indexOf(lmA) + 1) % LANDMARKS.length];
    const cls = RIDE_CLASSES[Math.floor(Math.random() * RIDE_CLASSES.length)];
    const metrics = routeMetrics(findRoute(lmA.id, lmB.id));
    const fare = calcFare(cls, metrics.km, metrics.minutes, state.surge);
    const pName = PASSENGER_NAMES[Math.floor(Math.random() * PASSENGER_NAMES.length)];

    state.pendingRequests.push({
      id: 'req_' + Date.now() + '_' + Math.floor(Math.random() * 99),
      fromPassenger: false,
      passengerName: pName,
      pickupId: lmA.id,
      dropoffId: lmB.id,
      rideClass: cls.name,
      km: metrics.km,
      minutes: metrics.minutes,
      fare: fare.total,
      payout: Math.round(fare.total * 0.8 * 100) / 100,
      ttl: 25
    });
    if (state.activeTab === 'driver') renderDriverPanel();
  }

  function acceptDriverRequest(reqId) {
    const req = state.pendingRequests.find(r => r.id === reqId);
    if (!req) return;
    state.pendingRequests = state.pendingRequests.filter(r => r.id !== reqId);
    if (req.fromPassenger && state.activeTrip) {
      assignNearestCarAndStart(true);
      return;
    }
    const cls = RIDE_CLASSES.find(c => c.name === req.rideClass) || RIDE_CLASSES[0];
    const tripPath = findRoute(req.pickupId, req.dropoffId);
    const metrics = routeMetrics(tripPath);
    const fare = calcFare(cls, metrics.km, metrics.minutes, state.surge);

    state.pickupId = req.pickupId;
    state.dropoffId = req.dropoffId;
    state.activeTrip = {
      id: req.id,
      pickupId: req.pickupId,
      dropoffId: req.dropoffId,
      tripPath,
      approachPath: [],
      metrics,
      rideClass: cls,
      fare,
      paymentMethod: 'card',
      pin: String(Math.floor(1000 + Math.random() * 9000)),
      carId: null,
      driver: null,
      passengerName: req.passengerName,
      isDriverAccepted: true,
      progress: 0
    };
    assignNearestCarAndStart(true);
  }

  // ============================================================
  // 8. UI RENDERERS
  // ============================================================
  function landmarkOptionsHtml(selectedId) {
    let html = '';
    if (!LANDMARK_BY_ID.has(selectedId) && selectedId) {
      html += `<option value="${selectedId}" selected>${getNodeDisplayName(selectedId)} (mapa)</option>`;
    }
    for (const lm of LANDMARKS) {
      html += `<option value="${lm.id}" ${lm.id === selectedId ? 'selected' : ''}>${lm.name}</option>`;
    }
    return html;
  }

  function renderPassengerPanel() {
    const p = state.tripPhase;

    if (p === 'idle') {
      const same = state.pickupId === state.dropoffId;
      const metrics = same ? { km: 0, minutes: 0 } : routeMetrics(findRoute(state.pickupId, state.dropoffId));
      const activeCls = RIDE_CLASSES.find(c => c.id === state.selectedClassId) || RIDE_CLASSES[0];
      const selectedFare = same ? null : calcFare(activeCls, metrics.km, metrics.minutes, state.surge);

      panelPassenger.innerHTML = `
        <div class="card panel-card">
          <div class="card-head">
            <div>
              <h2>¿A dónde vas?</h2>
              <p class="card-sub">Selecciona puntos o toca el mapa</p>
            </div>
            <span class="chip-muted">Demanda ${state.surge.toFixed(1)}x</span>
          </div>

          <div class="route-fields">
            <div class="field-row">
              <span class="pin-dot origin"></span>
              <div class="field-body">
                <label for="sel-pickup" class="field-label">Origen</label>
                <select id="sel-pickup" class="select-input">${landmarkOptionsHtml(state.pickupId)}</select>
              </div>
            </div>

            <div class="field-row">
              <span class="pin-dot dest"></span>
              <div class="field-body">
                <label for="sel-dropoff" class="field-label">Destino</label>
                <select id="sel-dropoff" class="select-input">${landmarkOptionsHtml(state.dropoffId)}</select>
              </div>
            </div>

            <button id="btn-swap" type="button" class="swap-btn" title="Invertir ruta" aria-label="Invertir origen y destino">⇅</button>
          </div>

          ${same
            ? `<div class="info-strip"><span class="muted">El origen y el destino no pueden ser iguales.</span></div>`
            : `<div class="info-strip"><span class="muted">Ruta estimada por calles</span><strong>${metrics.km.toFixed(1)} km · ${metrics.minutes} min</strong></div>`
          }
        </div>

        <div class="card panel-card">
          <div class="card-head">
            <h3>Elige tu Velo</h3>
            <span class="card-sub">USD estimado</span>
          </div>

          <div class="ride-list">
            ${RIDE_CLASSES.map((cls, idx) => {
              const selected = cls.id === state.selectedClassId;
              const f = same ? { total: cls.base } : calcFare(cls, metrics.km, metrics.minutes, state.surge);
              const eta = 2 + idx + cls.etaBonus;
              return `
                <button type="button" data-class-id="${cls.id}" class="ride-opt ${selected ? 'selected' : ''}">
                  <div class="ride-opt-left">
                    <div class="ride-icon" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
                        <circle cx="7.5" cy="17.5" r="2.2" />
                        <circle cx="16.5" cy="17.5" r="2.2" />
                        <path d="M5 12h14" />
                      </svg>
                    </div>
                    <div>
                      <div class="ride-title"><span>${cls.name}</span><span class="muted" style="font-weight:500;font-size:12px;">· ${cls.seats}</span></div>
                      <p class="ride-desc">Llega en ${eta} min · ${cls.desc}</p>
                    </div>
                  </div>
                  <div class="ride-price">
                    <strong>${same ? '—' : formatMoney(f.total)}</strong>
                    ${selected && !same ? '<span>Tarifa fija</span>' : ''}
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div>
            <label for="sel-payment" class="field-label">Método de pago</label>
            <select id="sel-payment" class="select-input">
              <option value="card" ${state.paymentMethod === 'card' ? 'selected' : ''}>Tarjeta Visa •• 4242</option>
              <option value="cash" ${state.paymentMethod === 'cash' ? 'selected' : ''}>Efectivo</option>
              <option value="wallet" ${state.paymentMethod === 'wallet' ? 'selected' : ''}>Saldo Velo (${formatMoney(state.walletBalance)})</option>
            </select>
          </div>

          <button id="btn-request-ride" type="button" class="btn-primary" ${same ? 'disabled' : ''}>
            ${same ? 'Selecciona un destino' : `Pedir ${activeCls.name} · ${formatMoney(selectedFare.total)}`}
          </button>
        </div>
      `;

      document.getElementById('sel-pickup').addEventListener('change', e => { state.pickupId = e.target.value; renderPassengerPanel(); });
      document.getElementById('sel-dropoff').addEventListener('change', e => { state.dropoffId = e.target.value; renderPassengerPanel(); });
      document.getElementById('btn-swap').addEventListener('click', () => {
        const tmp = state.pickupId;
        state.pickupId = state.dropoffId;
        state.dropoffId = tmp;
        renderPassengerPanel();
      });
      document.getElementById('sel-payment').addEventListener('change', e => { state.paymentMethod = e.target.value; });
      document.querySelectorAll('.ride-opt').forEach(btn => {
        btn.addEventListener('click', () => { state.selectedClassId = btn.dataset.classId; renderPassengerPanel(); });
      });
      document.getElementById('btn-request-ride').addEventListener('click', requestRide);
      return;
    }

    const t = state.activeTrip;
    if (!t) return;

    if (p === 'searching') {
      panelPassenger.innerHTML = `
        <div class="card panel-card lg">
          <div class="field-row">
            <div class="ride-icon"><span class="status-dot pulse" style="background:var(--accent);width:12px;height:12px;"></span></div>
            <div>
              <h2>Buscando conductor…</h2>
              <p class="card-sub">Contactando vehículos ${t.rideClass.name} cercanos</p>
            </div>
          </div>

          <div class="progress-track">
            <div class="progress-fill pulse" style="width:65%;"></div>
          </div>

          <div class="kv-box">
            <div class="kv-row"><span class="muted">Origen</span><strong class="truncate">${getNodeDisplayName(t.pickupId)}</strong></div>
            <div class="kv-row"><span class="muted">Destino</span><strong class="truncate">${getNodeDisplayName(t.dropoffId)}</strong></div>
            <div class="kv-row tabular-nums"><span class="muted">Tarifa estimada</span><strong>${formatMoney(t.fare.total)}</strong></div>
          </div>

          <p class="card-sub">Tip: cambia a la pestaña <strong>Conductor</strong> si quieres aceptar manualmente este viaje.</p>

          <button id="btn-cancel-trip" type="button" class="btn-soft">Cancelar solicitud</button>
        </div>
      `;
      document.getElementById('btn-cancel-trip').addEventListener('click', cancelActiveTrip);
      return;
    }

    if (p === 'en_route' || p === 'arrived' || p === 'in_trip') {
      const titles = { en_route: 'Tu conductor está en camino', arrived: 'El conductor ha llegado', in_trip: 'En viaje hacia tu destino' };
      const subs = { en_route: `PIN de seguridad: ${t.pin}`, arrived: `Confirma el PIN ${t.pin} al abordar`, in_trip: `Destino: ${getNodeDisplayName(t.dropoffId)}` };

      panelPassenger.innerHTML = `
        <div class="card panel-card">
          <div class="card-head">
            <div>
              <h2>${titles[p]}</h2>
              <p class="card-sub">${subs[p]}</p>
            </div>
            <span id="live-eta-badge" class="status-pill ${p === 'arrived' ? 'success' : ''}">${p === 'arrived' ? 'Aquí' : '—'}</span>
          </div>

          <div>
            <div class="progress-track">
              <div id="live-progress-bar" class="progress-fill" style="width:${Math.round((t.progress || 0) * 100)}%;"></div>
            </div>
            <div class="progress-meta">
              <span>${p === 'en_route' ? 'Llegando al origen' : p === 'arrived' ? 'Esperando en el punto' : 'Rumbo al destino'}</span>
              <span id="live-progress-pct">${Math.round((t.progress || 0) * 100)}%</span>
            </div>
          </div>

          <div class="driver-card">
            <div class="driver-left">
              <div class="avatar">${t.driver?.initials || 'VL'}</div>
              <div style="min-width:0;">
                <p style="font-weight:700;font-size:14px;" class="truncate">${t.driver?.name || 'Conductor'} <span style="color:var(--warning);font-weight:600;font-size:12px;">★ ${t.driver?.rating || '4.9'}</span></p>
                <p class="card-sub truncate">${t.driver?.car || t.rideClass.name}</p>
              </div>
            </div>
            <span class="plate-badge">${t.driver?.plate || 'VLO-482'}</span>
          </div>

          <div class="btn-grid-2">
            <button id="btn-toggle-chat" type="button" class="btn-soft">${state.chatOpen ? 'Ocultar chat' : 'Enviar mensaje'}</button>
            <button id="btn-share-trip" type="button" class="btn-soft">Compartir ruta</button>
          </div>

          ${state.chatOpen ? `
            <div class="chat-box">
              <div class="chat-list">
                ${state.chatMessages.map(m => `<div class="chat-msg ${m.from}">${m.text}</div>`).join('')}
              </div>
              <div class="quick-replies">
                <button type="button" data-quick-msg="Ya salgo en 1 minuto" class="quick-msg">Ya salgo</button>
                <button type="button" data-quick-msg="Estoy junto a la esquina" class="quick-msg">En la esquina</button>
              </div>
            </div>
          ` : ''}

          ${p === 'arrived' ? `<button id="btn-board-now" type="button" class="btn-primary sm">Abordar e iniciar viaje ahora</button>` : ''}
          ${p === 'in_trip'
            ? `<button id="btn-complete-demo" type="button" class="btn-soft">Ir directo al destino (saltar)</button>`
            : `<button id="btn-cancel-trip" type="button" class="btn-danger-ghost">Cancelar viaje</button>`
          }
        </div>
      `;

      document.getElementById('btn-toggle-chat').addEventListener('click', () => { state.chatOpen = !state.chatOpen; renderPassengerPanel(); });
      document.getElementById('btn-share-trip').addEventListener('click', () => showToast('Enlace de seguimiento copiado (simulación).', 'success'));
      document.querySelectorAll('.quick-msg').forEach(b => {
        b.addEventListener('click', () => {
          state.chatMessages.push({ from: 'passenger', text: b.dataset.quickMsg });
          state.chatMessages.push({ from: 'driver', text: 'Perfecto, te espero.' });
          renderPassengerPanel();
        });
      });
      const boardBtn = document.getElementById('btn-board-now');
      if (boardBtn) boardBtn.addEventListener('click', beginInTrip);
      const completeBtn = document.getElementById('btn-complete-demo');
      if (completeBtn) completeBtn.addEventListener('click', completeActiveTrip);
      const cancelBtn = document.getElementById('btn-cancel-trip');
      if (cancelBtn) cancelBtn.addEventListener('click', cancelActiveTrip);
      return;
    }

    if (p === 'completed') {
      const totalWithTip = t.fare.total + (t.isDriverAccepted ? 0 : state.tipDraft);
      panelPassenger.innerHTML = `
        <div class="card panel-card lg">
          <div class="center-block">
            <div class="check-circle">✓</div>
            <h2>Viaje finalizado</h2>
            <p class="card-sub">${getNodeDisplayName(t.pickupId)} → ${getNodeDisplayName(t.dropoffId)}</p>
          </div>

          <div class="kv-box tabular-nums">
            <div class="kv-row"><span class="muted">Tarifa base (${t.rideClass.name})</span><span>${formatMoney(t.fare.base)}</span></div>
            <div class="kv-row"><span class="muted">Distancia (${t.metrics.km.toFixed(1)} km)</span><span>${formatMoney(t.fare.distCost)}</span></div>
            <div class="kv-row"><span class="muted">Tiempo (${t.metrics.minutes} min)</span><span>${formatMoney(t.fare.timeCost)}</span></div>
            ${!t.isDriverAccepted ? `<div class="kv-row"><span class="muted">Propina</span><span>${formatMoney(state.tipDraft)}</span></div>` : ''}
            <div class="kv-row kv-total">
              <span>${t.isDriverAccepted ? 'Tu ganancia (80%)' : 'Total pagado'}</span>
              <span>${formatMoney(t.isDriverAccepted ? t.fare.total * 0.8 : totalWithTip)}</span>
            </div>
          </div>

          ${!t.isDriverAccepted ? `
            <div class="center-block">
              <p style="font-size:12px;font-weight:600;">Califica a ${t.driver?.name || 'tu conductor'}</p>
              <div class="star-row">
                ${[1, 2, 3, 4, 5].map(n => `
                  <button type="button" data-star="${n}" class="star-btn" style="color:${n <= state.ratingDraft ? 'var(--warning)' : 'var(--border)'};">★</button>
                `).join('')}
              </div>
            </div>

            <div>
              <p class="card-sub" style="text-align:center;margin-bottom:6px;">Agregar propina</p>
              <div class="tip-grid">
                ${[0, 1, 2, 5].map(tip => `
                  <button type="button" data-tip="${tip}" class="tip-btn ${state.tipDraft === tip ? 'active' : ''}">$${tip}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <button id="btn-finish-trip" type="button" class="btn-primary">Finalizar y volver al mapa</button>
        </div>
      `;

      document.querySelectorAll('.star-btn').forEach(btn => {
        btn.addEventListener('click', () => { state.ratingDraft = Number(btn.dataset.star); renderPassengerPanel(); });
      });
      document.querySelectorAll('.tip-btn').forEach(btn => {
        btn.addEventListener('click', () => { state.tipDraft = Number(btn.dataset.tip); renderPassengerPanel(); });
      });
      document.getElementById('btn-finish-trip').addEventListener('click', finishRatingAndReset);
    }
  }

  function renderDriverPanel() {
    const hasActive = state.activeTrip && state.activeTrip.isDriverAccepted &&
      ['en_route', 'arrived', 'in_trip', 'completed'].includes(state.tripPhase);

    let html = `
      <div class="card panel-card">
        <div class="card-head">
          <div>
            <h2>Panel de conductor</h2>
            <p class="card-sub">${state.driverOnline ? 'Recibiendo solicitudes cercanas' : 'Modo desconectado'}</p>
          </div>
          <button id="btn-toggle-online" type="button" class="online-toggle ${state.driverOnline ? 'on' : ''}">
            ${state.driverOnline ? '● En línea' : '○ Offline'}
          </button>
        </div>

        <div class="mini-stats">
          <div class="mini-stat"><p>Hoy</p><p>${formatMoney(state.driverEarnings)}</p></div>
          <div class="mini-stat"><p>Viajes</p><p>${state.driverTripsToday}</p></div>
          <div class="mini-stat"><p>Rating</p><p>4.96 ★</p></div>
        </div>
      </div>
    `;

    if (hasActive) {
      const t = state.activeTrip;
      const payout = Math.round(t.fare.total * 0.8 * 100) / 100;
      const titles = { en_route: 'Dirígete al origen', arrived: 'Esperando al pasajero', in_trip: 'Viaje en curso', completed: 'Viaje completado' };
      html += `
        <div class="card panel-card">
          <div class="card-head">
            <div>
              <h3>${titles[state.tripPhase]}</h3>
              <p class="card-sub">${t.passengerName} · ${t.rideClass.name}</p>
            </div>
            <strong class="tabular-nums" style="color:var(--success);">${formatMoney(payout)}</strong>
          </div>

          <div class="kv-box">
            <div class="kv-row"><span class="muted">Origen</span><strong class="truncate">${getNodeDisplayName(t.pickupId)}</strong></div>
            <div class="kv-row"><span class="muted">Destino</span><strong class="truncate">${getNodeDisplayName(t.dropoffId)}</strong></div>
            <div class="kv-row tabular-nums"><span class="muted">Distancia</span><strong>${t.metrics.km.toFixed(1)} km</strong></div>
          </div>

          ${state.tripPhase === 'en_route' ? `<button id="drv-arrived" type="button" class="btn-primary sm">Marcar "Llegué al origen"</button>`
            : state.tripPhase === 'arrived' ? `<button id="drv-start" type="button" class="btn-primary sm">Iniciar viaje</button>`
            : state.tripPhase === 'in_trip' ? `<button id="drv-finish" type="button" class="btn-primary sm">Finalizar viaje ahora</button>`
            : `<button id="drv-next" type="button" class="btn-primary sm">Volver a buscar viajes</button>`}

          ${state.tripPhase !== 'completed' ? `<button id="drv-cancel" type="button" class="btn-danger-ghost">Cancelar viaje</button>` : ''}
        </div>
      `;
    } else if (!state.driverOnline) {
      html += `
        <div class="card panel-card lg center-block">
          <h3>Estás desconectado</h3>
          <p class="card-sub">Activa el modo <strong>En línea</strong> para recibir solicitudes.</p>
        </div>
      `;
    } else {
      html += `
        <div class="card panel-card">
          <div class="card-head">
            <h3>Solicitudes entrantes</h3>
            <button id="btn-spawn-req" type="button" class="btn-secondary">+ Simular pedido</button>
          </div>
          ${state.pendingRequests.length === 0 ? `
            <div class="kv-box" style="text-align:center;">
              <p class="muted">Esperando solicitudes cercanas… pulsa <strong>+ Simular pedido</strong> o pide un viaje en <strong>Pasajero</strong>.</p>
            </div>
          ` : state.pendingRequests.map(req => `
            <div class="req-card ${req.fromPassenger ? 'highlight' : ''}">
              <div class="card-head">
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <strong class="truncate" style="font-size:13px;">${req.passengerName}</strong>
                    ${req.fromPassenger ? '<span class="req-tag">Tú</span>' : ''}
                  </div>
                  <p class="card-sub">${req.rideClass} · ${req.km.toFixed(1)} km · ${req.minutes} min</p>
                </div>
                <div style="text-align:right;" class="tabular-nums">
                  <strong style="color:var(--success);display:block;">${formatMoney(req.payout)}</strong>
                  <span class="card-sub">${req.fromPassenger ? 'Esperando' : Math.ceil(req.ttl) + 's'}</span>
                </div>
              </div>
              <div style="font-size:12px;display:flex;flex-direction:column;gap:3px;">
                <p class="truncate"><span style="color:var(--success);">●</span> ${getNodeDisplayName(req.pickupId)}</p>
                <p class="truncate"><span style="color:var(--error);">■</span> ${getNodeDisplayName(req.dropoffId)}</p>
              </div>
              <div class="btn-grid-2">
                <button type="button" data-accept-id="${req.id}" class="btn-primary sm accept-req-btn">Aceptar</button>
                <button type="button" data-reject-id="${req.id}" class="btn-secondary reject-req-btn">Rechazar</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    panelDriver.innerHTML = html;

    document.getElementById('btn-toggle-online').addEventListener('click', () => {
      state.driverOnline = !state.driverOnline;
      if (!state.driverOnline) state.pendingRequests = state.pendingRequests.filter(r => r.fromPassenger);
      renderDriverPanel();
    });
    const spawnBtn = document.getElementById('btn-spawn-req');
    if (spawnBtn) spawnBtn.addEventListener('click', () => { spawnSimulatedDriverRequest(); renderDriverPanel(); });

    document.querySelectorAll('.accept-req-btn').forEach(btn => {
      btn.addEventListener('click', () => acceptDriverRequest(btn.dataset.acceptId));
    });
    document.querySelectorAll('.reject-req-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.rejectId;
        const target = state.pendingRequests.find(r => r.id === id);
        state.pendingRequests = state.pendingRequests.filter(r => r.id !== id);
        if (target?.fromPassenger && state.activeTrip?.id === id) cancelActiveTrip();
        else renderDriverPanel();
      });
    });

    const drvArr = document.getElementById('drv-arrived');
    if (drvArr) drvArr.addEventListener('click', () => {
      const car = state.cars.find(c => c.id === state.activeTrip.carId);
      const pk = nodeMap.get(state.activeTrip.pickupId);
      if (car && pk) { car.x = pk.x; car.y = pk.y; }
      state.tripPhase = 'arrived';
      renderPanels();
    });
    const drvStart = document.getElementById('drv-start');
    if (drvStart) drvStart.addEventListener('click', beginInTrip);
    const drvFinish = document.getElementById('drv-finish');
    if (drvFinish) drvFinish.addEventListener('click', completeActiveTrip);
    const drvNext = document.getElementById('drv-next');
    if (drvNext) drvNext.addEventListener('click', finishRatingAndReset);
    const drvCancel = document.getElementById('drv-cancel');
    if (drvCancel) drvCancel.addEventListener('click', cancelActiveTrip);
  }

  function renderHistory() {
    const completed = state.history.filter(h => h.status === 'Completado');
    const totalKm = completed.reduce((a, b) => a + (b.km || 0), 0);
    const spent = completed.filter(h => h.role === 'passenger').reduce((a, b) => a + (b.fare || 0) + (b.tip || 0), 0);
    const earned = completed.filter(h => h.role === 'driver').reduce((a, b) => a + (b.fare || 0) + (b.tip || 0), 0);

    document.getElementById('stat-trips').textContent = String(state.history.length);
    document.getElementById('stat-km').textContent = `${totalKm.toFixed(1)} km`;
    document.getElementById('stat-spent').textContent = formatMoney(spent);
    document.getElementById('stat-earned').textContent = formatMoney(earned);

    if (state.history.length === 0) {
      historyList.innerHTML = `<div style="padding:32px;text-align:center;" class="muted">Aún no hay viajes registrados.</div>`;
      return;
    }

    historyList.innerHTML = state.history.map(item => `
      <div class="history-item">
        <div style="min-width:0;">
          <div class="history-badges">
            <span class="history-route">${getNodeDisplayName(item.pickupId)} → ${getNodeDisplayName(item.dropoffId)}</span>
            <span class="badge-role">${item.role === 'driver' ? 'Conductor' : 'Pasajero'}</span>
            <span class="badge-status ${item.status === 'Completado' ? 'ok' : 'cancel'}">${item.status}</span>
          </div>
          <p class="history-meta">${item.date} · ${item.rideClass} · ${item.km} km · ${item.counterparty}${item.rating ? ` · ${item.rating}★` : ''}</p>
        </div>
        <div class="history-right">
          <span class="history-price">${item.status === 'Cancelado' ? '$0.00' : formatMoney((item.fare || 0) + (item.tip || 0))}</span>
          <button type="button" data-repeat-pickup="${item.pickupId}" data-repeat-dropoff="${item.dropoffId}" class="btn-secondary repeat-btn">Repetir</button>
        </div>
      </div>
    `).join('');

    document.querySelectorAll('.repeat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.tripPhase !== 'idle') {
          showToast('Termina o cancela el viaje actual antes de repetir.', 'warning');
          return;
        }
        state.pickupId = btn.dataset.repeatPickup;
        state.dropoffId = btn.dataset.repeatDropoff;
        switchTab('passenger');
        showToast('Ruta cargada en el mapa.', 'info');
      });
    });
  }

  function updateMapOverlay() {
    const dot = document.getElementById('map-status-dot');
    const txt = document.getElementById('map-status-text');
    const chip = document.getElementById('map-route-chip');
    const chipDist = document.getElementById('chip-dist');
    const chipTime = document.getElementById('chip-time');
    const etaWrap = document.getElementById('chip-eta-wrap');
    const etaEl = document.getElementById('chip-eta');
    const pinModeBox = document.getElementById('map-pin-mode');

    if (state.tripPhase === 'idle') {
      dot.style.background = 'var(--success)';
      txt.textContent = state.pinMode === 'pickup'
        ? 'Toca una calle o punto para fijar el Origen'
        : 'Toca una calle o punto para fijar el Destino';
      pinModeBox.classList.remove('hidden');
      if (state.pickupId && state.dropoffId && state.pickupId !== state.dropoffId) {
        const m = routeMetrics(findRoute(state.pickupId, state.dropoffId));
        chip.classList.remove('hidden');
        chipDist.textContent = `${m.km.toFixed(1)} km`;
        chipTime.textContent = `${m.minutes} min`;
        etaWrap.classList.add('hidden');
      } else {
        chip.classList.add('hidden');
      }
    } else {
      pinModeBox.classList.add('hidden');
      chip.classList.remove('hidden');
      const m = state.activeTrip?.metrics || { km: 0, minutes: 0 };
      chipDist.textContent = `${m.km.toFixed(1)} km`;
      chipTime.textContent = `${m.minutes} min`;

      if (state.tripPhase === 'searching') {
        dot.style.background = 'var(--warning)';
        txt.textContent = 'Buscando conductor cercano…';
        etaWrap.classList.add('hidden');
      } else if (state.tripPhase === 'en_route') {
        dot.style.background = 'var(--accent)';
        txt.textContent = 'Conductor dirigiéndose al origen';
        etaEl.textContent = `${Math.max(1, Math.ceil((1 - (state.activeTrip.progress || 0)) * 4))} min`;
        etaWrap.classList.remove('hidden');
      } else if (state.tripPhase === 'arrived') {
        dot.style.background = 'var(--success)';
        txt.textContent = 'El conductor está esperando en el origen';
        etaEl.textContent = 'Ahora';
        etaWrap.classList.remove('hidden');
      } else if (state.tripPhase === 'in_trip') {
        dot.style.background = 'var(--accent)';
        txt.textContent = `En camino a ${getNodeDisplayName(state.activeTrip.dropoffId)}`;
        etaEl.textContent = `${Math.max(1, Math.ceil((1 - (state.activeTrip.progress || 0)) * m.minutes))} min`;
        etaWrap.classList.remove('hidden');
      } else {
        dot.style.background = 'var(--success)';
        txt.textContent = 'Viaje completado';
        etaWrap.classList.add('hidden');
      }
    }

    document.querySelectorAll('.pin-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pinMode === state.pinMode);
    });
  }

  function updateLiveProgressBars() {
    if (!state.activeTrip) return;
    const pct = Math.round((state.activeTrip.progress || 0) * 100);
    const bar = document.getElementById('live-progress-bar');
    const pctEl = document.getElementById('live-progress-pct');
    const etaBadge = document.getElementById('live-eta-badge');
    if (bar) bar.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (etaBadge && state.tripPhase !== 'arrived') {
      const base = state.tripPhase === 'en_route' ? 4 : state.activeTrip.metrics.minutes;
      etaBadge.textContent = `${Math.max(1, Math.ceil((1 - (state.activeTrip.progress || 0)) * base))} min`;
    }
  }

  function updateHeaderBadges() {
    const badge = document.getElementById('driver-req-badge');
    const showBadge = state.pendingRequests.length > 0 && state.tripPhase !== 'en_route' && state.tripPhase !== 'in_trip';
    badge.classList.toggle('hidden', !showBadge);
    badge.textContent = String(state.pendingRequests.length);
    document.getElementById('history-count').textContent = `(${state.history.length})`;
    document.getElementById('header-earnings').textContent = formatMoney(state.driverEarnings);
    document.getElementById('mobile-earnings').textContent = formatMoney(state.driverEarnings);
  }

  function renderPanels() {
    renderPassengerPanel();
    renderDriverPanel();
    renderHistory();
    updateMapOverlay();
    updateHeaderBadges();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    ['passenger', 'driver', 'history'].forEach(t => {
      const btn = document.getElementById(`tab-${t}`);
      const active = t === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (tab === 'history') {
      viewLive.classList.add('hidden');
      viewHistory.classList.remove('hidden');
      renderHistory();
    } else {
      viewHistory.classList.add('hidden');
      viewLive.classList.remove('hidden');
      panelPassenger.classList.toggle('hidden', tab !== 'passenger');
      panelDriver.classList.toggle('hidden', tab !== 'driver');
      computeViewTransform();
      renderPanels();
    }
  }

  // ============================================================
  // 9. EVENTS & INIT
  // ============================================================
  document.getElementById('tab-passenger').addEventListener('click', () => switchTab('passenger'));
  document.getElementById('tab-driver').addEventListener('click', () => switchTab('driver'));
  document.getElementById('tab-history').addEventListener('click', () => switchTab('history'));

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    drawMap(performance.now() / 1000);
  });

  function toggleSpeed() {
    state.simSpeed = state.simSpeed === 1 ? 3 : 1;
    document.getElementById('speed-toggle').textContent = `Sim: ${state.simSpeed}x`;
    document.getElementById('speed-toggle-mobile').textContent = `Sim: ${state.simSpeed}x`;
    showToast(`Velocidad de simulación: ${state.simSpeed}x`, 'info');
  }
  document.getElementById('speed-toggle').addEventListener('click', toggleSpeed);
  document.getElementById('speed-toggle-mobile').addEventListener('click', toggleSpeed);

  document.getElementById('clear-history-btn').addEventListener('click', () => {
    state.history = [...DEFAULT_HISTORY];
    state.driverEarnings = 34.50;
    state.driverTripsToday = 3;
    state.walletBalance = 48.00;
    savePersisted();
    renderPanels();
    showToast('Datos de demostración restablecidos.', 'info');
  });

  document.querySelectorAll('.pin-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.pinMode = btn.dataset.pinMode; updateMapOverlay(); });
  });

  document.getElementById('map-zoom-in').addEventListener('click', () => { state.zoom = Math.min(2.1, state.zoom + 0.22); computeViewTransform(); });
  document.getElementById('map-zoom-out').addEventListener('click', () => { state.zoom = Math.max(0.75, state.zoom - 0.22); computeViewTransform(); });
  document.getElementById('map-center').addEventListener('click', () => { state.zoom = 1; state.panX = 0; state.panY = 0; computeViewTransform(); });

  canvas.addEventListener('pointerdown', e => {
    state.isDragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.panStartX = state.panX;
    state.panStartY = state.panY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', e => {
    if (!state.isDragging) return;
    const dx = e.clientX - state.dragStartX;
    const dy = e.clientY - state.dragStartY;
    if (Math.hypot(dx, dy) > 6) state.dragMoved = true;
    if (state.dragMoved) {
      state.panX = Math.max(-320, Math.min(320, state.panStartX + dx));
      state.panY = Math.max(-240, Math.min(240, state.panStartY + dy));
      computeViewTransform();
    }
  });

  canvas.addEventListener('pointerup', e => {
    if (!state.isDragging) return;
    state.isDragging = false;
    canvas.releasePointerCapture(e.pointerId);
    if (!state.dragMoved && state.tripPhase === 'idle') {
      const rect = canvas.getBoundingClientRect();
      const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const picked = nearestNode(world.x, world.y);
      if (state.pinMode === 'pickup') {
        state.pickupId = picked.id;
        state.pinMode = 'dropoff';
        showToast(`Origen: ${getNodeDisplayName(picked.id)}`, 'success');
      } else {
        state.dropoffId = picked.id;
        showToast(`Destino: ${getNodeDisplayName(picked.id)}`, 'info');
      }
      renderPanels();
    }
  });

  window.addEventListener('resize', computeViewTransform);

  spawnSimulatedDriverRequest();
  switchTab('passenger');
  computeViewTransform();
  requestAnimationFrame(tick);
})();
