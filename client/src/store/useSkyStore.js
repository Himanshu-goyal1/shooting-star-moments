import { create } from 'zustand';
import { DEMO_USERS, OVERVIEW_CAMERA, resolvePlanetForMoment } from '../config/demoUsers.js';
import { fetchMomentById, fetchMoments } from '../services/api.js';
import { getVisitorId } from '../services/visitor.js';
import { getTodayUtcDateString } from '../utils/dateUtils.js';

let toastCounter = 0;
let cameraGoalCounter = 0;

export const useSkyStore = create((set, get) => ({
  // Map-like keyed object for live moments
  momentsById: {},
  momentIds: [],

  // Deduplication sets for comet orbit + stray animations
  animatedIds: new Set(),
  activeShootingIds: new Set(),
  shootingDelays: {},

  // Demo user planet & navigation state
  activeUserKey: 'lyra',
  focusedPlanetKey: 'overview',
  hoveredPlanetKey: null,
  cameraGoal: null,
  zoomCommand: null,

  // View mode: 'live' | 'replay'
  mode: 'live',

  // Daily Replay state
  replayDate: getTodayUtcDateString(),
  replayQueue: [],
  replaySpawnedIds: [],
  replayActiveShootingIds: new Set(),
  replayCurrentIndex: 0,
  replayIsPlaying: false,
  replayLoading: false,

  // Modal & interaction state
  isLoadingInitial: true,
  selectedMomentId: null,
  selectedMomentDetail: null,
  isDetailLoading: false,
  isCreateModalOpen: false,
  hoveredMomentId: null,
  hasInteracted: false,
  isSocketConnected: false,

  // Toast notifications
  toasts: [],

  addToast: (message, type = 'info') => {
    const id = ++toastCounter;
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, type }],
    }));
    window.setTimeout(() => {
      get().removeToast(id);
    }, 4200);
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  setSocketConnected: (connected) => {
    set({ isSocketConnected: connected });
  },

  markInteracted: () => {
    if (!get().hasInteracted) {
      set({ hasInteracted: true });
    }
  },

  setHoveredMomentId: (momentId) => {
    set({ hoveredMomentId: momentId });
  },

  setHoveredPlanetKey: (planetKey) => {
    set({ hoveredPlanetKey: planetKey });
  },

  setActiveUserKey: (userKey) => {
    if (DEMO_USERS[userKey]) {
      set({ activeUserKey: userKey });
    }
  },

  focusOverview: () => {
    set({
      focusedPlanetKey: 'overview',
      hasInteracted: true,
      cameraGoal: {
        id: ++cameraGoalCounter,
        target: OVERVIEW_CAMERA.target,
        position: OVERVIEW_CAMERA.position,
      },
    });
  },

  focusPlanet: (planetKey) => {
    const planet = DEMO_USERS[planetKey];
    if (!planet) return;
    const [px, py, pz] = planet.position;
    const [ox, oy, oz] = planet.cameraOffset;
    set({
      activeUserKey: planetKey,
      focusedPlanetKey: planetKey,
      hasInteracted: true,
      cameraGoal: {
        id: ++cameraGoalCounter,
        target: [px, py, pz],
        position: [px + ox, py + oy, pz + oz],
      },
    });
  },

  focusMomentStar: (moment) => {
    if (!moment) return;
    set({
      focusedPlanetKey: null,
      hasInteracted: true,
      cameraGoal: {
        id: ++cameraGoalCounter,
        target: [moment.star_x, moment.star_y, moment.star_z],
        position: [moment.star_x + 3.5, moment.star_y + 2.2, moment.star_z + 10.5],
      },
    });
  },

  clearCameraGoal: () => {
    if (get().cameraGoal !== null) {
      set({ cameraGoal: null });
    }
  },

  nudgeZoom: (direction) => {
    set({
      hasInteracted: true,
      zoomCommand: { id: ++cameraGoalCounter, direction },
    });
  },

  openCreateModal: () => {
    set({ isCreateModalOpen: true, hasInteracted: true });
  },

  closeCreateModal: () => {
    set({ isCreateModalOpen: false });
  },

  loadInitialMoments: async () => {
    set({ isLoadingInitial: true });
    try {
      const data = await fetchMoments({ limit: 200 });
      const moments = data.moments || [];
      const momentsById = {};
      const momentIds = [];
      const animatedIds = new Set(get().animatedIds);
      const initialOrbitIds = new Set();
      const initialDelays = {};

      // Find the latest moment per demo planet so the sky immediately comes alive
      // with orbiting comets straying into space on load
      let latestLyraId = null;
      let latestOrionId = null;

      for (const m of moments) {
        momentsById[m.moment_id] = m;
        momentIds.push(m.moment_id);
        animatedIds.add(m.moment_id);

        const planet = resolvePlanetForMoment(m);
        if (planet.key === 'lyra') latestLyraId = m.moment_id;
        if (planet.key === 'orion') latestOrionId = m.moment_id;
      }

      if (latestLyraId !== null) {
        initialOrbitIds.add(latestLyraId);
        initialDelays[latestLyraId] = 0;
      }
      if (latestOrionId !== null) {
        initialOrbitIds.add(latestOrionId);
        initialDelays[latestOrionId] = 0.55;
      }

      let defaultReplayDate = get().replayDate;
      if (moments.length > 0) {
        const today = getTodayUtcDateString();
        const hasToday = moments.some((m) => m.created_at.slice(0, 10) === today);
        if (!hasToday) {
          defaultReplayDate = moments[moments.length - 1].created_at.slice(0, 10);
        }
      }

      set({
        momentsById,
        momentIds,
        animatedIds,
        activeShootingIds: initialOrbitIds,
        shootingDelays: initialDelays,
        replayDate: defaultReplayDate,
        isLoadingInitial: false,
      });
    } catch (err) {
      set({ isLoadingInitial: false });
      get().addToast(err.message || 'Unable to load the night sky right now.', 'error');
    }
  },

  relaunchPlanetComets: (planetKey) => {
    const state = get();
    if (state.mode !== 'live') {
      state.exitReplayMode();
    }

    const planet = DEMO_USERS[planetKey];
    if (!planet) return;

    const matchingIds = state.momentIds.filter((id) => {
      const m = state.momentsById[id];
      return m && resolvePlanetForMoment(m).key === planetKey;
    });

    if (matchingIds.length === 0) {
      get().addToast(`No memory comets found for ${planet.name} yet.`, 'info');
      return;
    }

    const nextActive = new Set(get().activeShootingIds);
    const nextDelays = { ...get().shootingDelays };

    matchingIds.forEach((id, idx) => {
      nextActive.add(id);
      nextDelays[id] = idx * 0.65;
    });

    set({
      activeShootingIds: nextActive,
      shootingDelays: nextDelays,
    });

    get().focusPlanet(planetKey);
    get().addToast(
      `Launching ${matchingIds.length} memory ${
        matchingIds.length === 1 ? 'comet' : 'comets'
      } from ${planet.name}'s orbit ✨`,
      'star'
    );
  },

  upsertMoment: (moment, { triggerAnimation = true, showToast = false } = {}) => {
    if (!moment || !moment.moment_id) return;
    const state = get();
    const id = moment.moment_id;
    const exists = Boolean(state.momentsById[id]);
    const alreadyAnimated = state.animatedIds.has(id);

    const nextMomentsById = {
      ...state.momentsById,
      [id]: moment,
    };
    const nextMomentIds = exists ? state.momentIds : [...state.momentIds, id];
    const nextAnimatedIds = new Set(state.animatedIds);
    const nextActiveShootingIds = new Set(state.activeShootingIds);
    const nextDelays = { ...state.shootingDelays };

    if (triggerAnimation && !alreadyAnimated) {
      nextAnimatedIds.add(id);
      nextActiveShootingIds.add(id);
      nextDelays[id] = 0;
      if (showToast && state.mode === 'live') {
        get().addToast('A new memory comet is orbiting & entering the sky ✨', 'star');
      }
    } else {
      nextAnimatedIds.add(id);
    }

    set({
      momentsById: nextMomentsById,
      momentIds: nextMomentIds,
      animatedIds: nextAnimatedIds,
      activeShootingIds: nextActiveShootingIds,
      shootingDelays: nextDelays,
    });
  },

  completeShootingStar: (momentId) => {
    const state = get();
    if (state.mode === 'replay') {
      if (!state.replayActiveShootingIds.has(momentId)) return;
      const nextReplayActive = new Set(state.replayActiveShootingIds);
      nextReplayActive.delete(momentId);
      set({ replayActiveShootingIds: nextReplayActive });
      return;
    }

    if (!state.activeShootingIds.has(momentId)) return;
    const nextActive = new Set(state.activeShootingIds);
    nextActive.delete(momentId);
    const nextDelays = { ...state.shootingDelays };
    delete nextDelays[momentId];
    set({ activeShootingIds: nextActive, shootingDelays: nextDelays });
  },

  syncMomentsAfterReconnect: async () => {
    try {
      const data = await fetchMoments({ limit: 200 });
      const moments = data.moments || [];
      const state = get();

      const nextMomentsById = { ...state.momentsById };
      const nextMomentIds = [...state.momentIds];
      const nextAnimatedIds = new Set(state.animatedIds);
      const nextActiveShootingIds = new Set(state.activeShootingIds);
      const nextDelays = { ...state.shootingDelays };
      let newCount = 0;

      for (const m of moments) {
        if (!nextMomentsById[m.moment_id]) {
          nextMomentIds.push(m.moment_id);
        }
        nextMomentsById[m.moment_id] = m;

        if (!nextAnimatedIds.has(m.moment_id)) {
          nextAnimatedIds.add(m.moment_id);
          nextActiveShootingIds.add(m.moment_id);
          nextDelays[m.moment_id] = newCount * 0.4;
          newCount += 1;
        }
      }

      set({
        momentsById: nextMomentsById,
        momentIds: nextMomentIds,
        animatedIds: nextAnimatedIds,
        activeShootingIds: nextActiveShootingIds,
        shootingDelays: nextDelays,
      });

      if (newCount > 0 && state.mode === 'live') {
        get().addToast(
          `${newCount} new ${newCount === 1 ? 'comet' : 'comets'} arrived while reconnecting ✨`,
          'star'
        );
      }
    } catch {
      // Silent retry on next reconnect
    }
  },

  updateMomentReactions: (momentId, reactions) => {
    const state = get();
    const existing = state.momentsById[momentId];

    const updatedMomentsById = existing
      ? {
          ...state.momentsById,
          [momentId]: { ...existing, reactions },
        }
      : state.momentsById;

    const updatedReplayQueue = state.replayQueue.map((m) =>
      m.moment_id === momentId ? { ...m, reactions } : m
    );

    const updatedDetail =
      state.selectedMomentDetail && state.selectedMomentDetail.moment_id === momentId
        ? { ...state.selectedMomentDetail, reactions }
        : state.selectedMomentDetail;

    set({
      momentsById: updatedMomentsById,
      replayQueue: updatedReplayQueue,
      selectedMomentDetail: updatedDetail,
    });
  },

  updateSelectedDetailUserReactions: (momentId, reactions, userReactions) => {
    get().updateMomentReactions(momentId, reactions);
    if (get().selectedMomentDetail && get().selectedMomentDetail.moment_id === momentId) {
      set({
        selectedMomentDetail: {
          ...get().selectedMomentDetail,
          reactions,
          userReactions,
        },
      });
    }
  },

  selectMoment: async (momentId) => {
    const state = get();
    const fallbackMoment =
      state.momentsById[momentId] ||
      state.replayQueue.find((m) => m.moment_id === momentId) ||
      null;

    set({
      selectedMomentId: momentId,
      selectedMomentDetail: fallbackMoment
        ? { ...fallbackMoment, userReactions: [] }
        : null,
      isDetailLoading: true,
      hasInteracted: true,
    });

    try {
      const visitorId = getVisitorId();
      const data = await fetchMomentById(momentId, visitorId);
      if (get().selectedMomentId === momentId && data.moment) {
        set({
          selectedMomentDetail: data.moment,
          isDetailLoading: false,
        });
      }
    } catch (err) {
      if (get().selectedMomentId === momentId) {
        set({ isDetailLoading: false });
        get().addToast(err.message || 'Could not load star details.', 'error');
      }
    }
  },

  closeMomentDetail: () => {
    set({
      selectedMomentId: null,
      selectedMomentDetail: null,
      isDetailLoading: false,
    });
  },

  // Daily Replay controls
  enterReplayMode: async (requestedDate) => {
    const targetDate = requestedDate || get().replayDate || getTodayUtcDateString();
    set({
      mode: 'replay',
      replayDate: targetDate,
      replayQueue: [],
      replaySpawnedIds: [],
      replayActiveShootingIds: new Set(),
      replayCurrentIndex: 0,
      replayIsPlaying: false,
      replayLoading: true,
      selectedMomentId: null,
      selectedMomentDetail: null,
      hasInteracted: true,
    });

    try {
      const data = await fetchMoments({ date: targetDate, limit: 500 });
      const queue = data.moments || [];

      if (get().mode !== 'replay' || get().replayDate !== targetDate) {
        return;
      }

      if (queue.length === 0) {
        set({
          replayQueue: [],
          replaySpawnedIds: [],
          replayActiveShootingIds: new Set(),
          replayCurrentIndex: 0,
          replayIsPlaying: false,
          replayLoading: false,
        });
        return;
      }

      const firstId = queue[0].moment_id;
      set({
        replayQueue: queue,
        replaySpawnedIds: [firstId],
        replayActiveShootingIds: new Set([firstId]),
        replayCurrentIndex: 1,
        replayIsPlaying: queue.length > 1,
        replayLoading: false,
      });
    } catch (err) {
      set({ replayLoading: false, replayIsPlaying: false });
      get().addToast(err.message || 'Failed to load replay moments.', 'error');
    }
  },

  exitReplayMode: () => {
    set({
      mode: 'live',
      replayIsPlaying: false,
      replaySpawnedIds: [],
      replayActiveShootingIds: new Set(),
      replayCurrentIndex: 0,
      selectedMomentId: null,
      selectedMomentDetail: null,
    });
  },

  toggleReplayPlay: () => {
    const state = get();
    if (state.replayQueue.length === 0) return;

    if (!state.replayIsPlaying && state.replayCurrentIndex >= state.replayQueue.length) {
      get().restartReplay();
      return;
    }

    set({ replayIsPlaying: !state.replayIsPlaying });
  },

  restartReplay: () => {
    const state = get();
    if (state.replayQueue.length === 0) return;
    const firstId = state.replayQueue[0].moment_id;
    set({
      replaySpawnedIds: [firstId],
      replayActiveShootingIds: new Set([firstId]),
      replayCurrentIndex: 1,
      replayIsPlaying: state.replayQueue.length > 1,
    });
  },

  stepReplayNext: () => {
    const state = get();
    if (state.mode !== 'replay' || !state.replayIsPlaying) return;
    if (state.replayCurrentIndex >= state.replayQueue.length) {
      set({ replayIsPlaying: false });
      return;
    }

    const nextMoment = state.replayQueue[state.replayCurrentIndex];
    const nextSpawned = [...state.replaySpawnedIds, nextMoment.moment_id];
    const nextActive = new Set(state.replayActiveShootingIds);
    nextActive.add(nextMoment.moment_id);
    const nextIndex = state.replayCurrentIndex + 1;

    set({
      replaySpawnedIds: nextSpawned,
      replayActiveShootingIds: nextActive,
      replayCurrentIndex: nextIndex,
      replayIsPlaying: nextIndex < state.replayQueue.length,
    });
  },
}));
