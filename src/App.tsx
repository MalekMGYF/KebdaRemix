import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AchievementsModal } from './components/AchievementsModal';
import { BootLoadingOverlay } from './components/BootLoadingOverlay';
import { CloudConflictModal } from './components/CloudConflictModal';
import { CommunityCreditsModal } from './components/CommunityCreditsModal';
import { DaySelectModal } from './components/DaySelectModal';
import { DayTransitionOverlay, TransitionPhase } from './components/DayTransitionOverlay';
import {
  AchievementToast,
  CustomerQuoteBubble,
  FloatingFeedback,
  GameHud,
} from './components/GameHud';
import { OfflineBanner } from './components/OfflineBanner';
import { ReviewsPopup } from './components/ReviewsPopup';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { UpdatesModal } from './components/UpdatesModal';
import { WelcomeAuthOverlay } from './components/WelcomeAuthOverlay';
import { type UpdateFeedItem } from './config/updates';
import {
  type CloudSavePayload,
  compareCloudAndLocalSaves,
  fetchCloudSaveSnapshot,
  markCloudDocExistence,
  pushCloudSave,
  readLocalUpdatedAtMs,
  touchLocalUpdatedAtMs,
} from './firebase/cloudSave';
import {
  auth,
  type AuthModePreference,
  consumePendingGoogleRedirect,
  readSavedAuthMode,
  signInWithGoogleSmart,
  signOutFirebaseUser,
  testConnection,
  writeSavedAuthMode,
} from './firebase/firebaseClient';
import {
  hasUnreadUpdate,
  loadCachedUpdatesFeed,
  markUpdateAsSeen,
  refreshUpdatesFeed,
} from './firebase/updatesFeed';
import {
  claimAchievementReward,
  findNewlyCompletedAchievements,
} from './game/achievements';
import { CustomMusicSnapshot, SoundEngine } from './game/audio';
import {
  applyDayCompletionToProgress,
  CommunityTestScenario,
  createGameState,
  purchaseMenuItem,
  purchaseOrEquipTheme,
  purchaseSpecialUpgrade,
  purchaseVenueUpgrade,
  SpecialUpgradeId,
} from './game/rules';
import { KebdaSceneController } from './game/scene/KebdaSceneController';
import {
  createUltraFastPreset,
  GameSettings,
  loadSettings,
  parseOrientationPreference,
  resolveOrientationStage,
  saveSettings,
} from './game/settings';
import { createDefaultProgress, loadProgress, MAX_DAYS, saveProgress } from './game/storage';
import {
  CartThemeId,
  CommunityContributorId,
  GameEvent,
  GameState,
  MenuItemId,
  PlayerProgress,
  StationAnchors,
  StationId,
  VenueTier,
} from './game/types';
import { isValidWeather } from './game/weather';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { StoryModeManager } from './story/StoryModeManager';
import { loadStorySave, saveStorySave } from './story/storySave';
import {
  didJustUnlockStoryMode,
  isStoryModeUnlocked,
  markStoryPermanentlyUnlocked,
  readStoryPermanentlyUnlocked,
  STORY_UNLOCK_CELEBRATION_TEXT,
} from './story/storyUnlock';
import { lockScreenOrientation, unlockScreenOrientation } from './utils/orientation';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<KebdaSceneController | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const feedbackIdRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);
  const quoteTimerRef = useRef<number | null>(null);
  const achTimerRef = useRef<number | null>(null);
  const transitionTimersRef = useRef<number[]>([]);
  const completedDayStampRef = useRef<string | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 430,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const orientationPref = parseOrientationPreference(
    settings.orientationPreference,
    settings.landscapeMode,
  );
  const stageLayout = resolveOrientationStage(
    orientationPref,
    viewportSize.width,
    viewportSize.height,
  );
  const isWideViewport = stageLayout.isLandscapeLayout;
  const isRotated90 = stageLayout.isRotated90;

  const [gameState, setGameState] = useState<GameState>(() =>
    createGameState('title', progress),
  );
  const [anchors, setAnchors] = useState<StationAnchors>({});
  const [muted, setMuted] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [daysOpen, setDaysOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [updatesFeed, setUpdatesFeed] = useState<UpdateFeedItem[]>(() => loadCachedUpdatesFeed());
  const [hasUnreadUpdates, setHasUnreadUpdates] = useState<boolean>(() =>
    hasUnreadUpdate(loadCachedUpdatesFeed()),
  );
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const firebaseUserRef = useRef<User | null>(null);
  firebaseUserRef.current = firebaseUser;
  const [authMode, setAuthMode] = useState<AuthModePreference | null>(() => readSavedAuthMode());
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudConflict, setCloudConflict] = useState<CloudSavePayload | null>(null);
  const cloudConflictRef = useRef<CloudSavePayload | null>(null);
  cloudConflictRef.current = cloudConflict;
  const [conflictBusy, setConflictBusy] = useState(false);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();
  const [dangerFlashOpacity, setDangerFlashOpacity] = useState(0);
  const [customMusic, setCustomMusic] = useState<CustomMusicSnapshot>({
    tracks: [],
    currentIndex: -1,
    isPlaying: false,
    volume: settings.customMusicVolume ?? 0.65,
  });
  const [toast, setToast] = useState<FloatingFeedback | null>(null);
  const [customerQuote, setCustomerQuote] = useState<CustomerQuoteBubble | null>(null);
  const [achievementToast, setAchievementToast] = useState<AchievementToast | null>(null);
  const [lowFpsWarningVisible, setLowFpsWarningVisible] = useState(false);
  const [dayTransition, setDayTransition] = useState<{
    id: number;
    phase: TransitionPhase;
    subtitle: string;
    loadingLabel: string;
  } | null>(null);
  const [storyModeActive, setStoryModeActive] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('story') === '1';
  });
  const [hasCloudStorySave, setHasCloudStorySave] = useState<boolean>(false);
  const [storyPermanentlyUnlocked, setStoryPermanentlyUnlocked] = useState<boolean>(() => {
    const initialClassic = loadProgress();
    const hasLocal = loadStorySave() !== null;
    if (readStoryPermanentlyUnlocked() || hasLocal || initialClassic.highestUnlockedDay >= 50) {
      markStoryPermanentlyUnlocked();
      return true;
    }
    return false;
  });
  const [storyUnlockBannerVisible, setStoryUnlockBannerVisible] = useState<boolean>(false);
  const storyUnlockBannerTimerRef = useRef<number | null>(null);
  const lastUpdatesCheckRef = useRef<number>(0);
  const [bootPhase, setBootPhase] = useState<'loading' | 'fading' | 'done'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ||
      params.get('endless') === '1' ||
      params.get('story') === '1' ||
      params.get('dayend') === 'pass' ||
      params.get('dayend') === 'fail'
      ? 'done'
      : 'loading';
  });
  const [bootProgress, setBootProgress] = useState(0);
  const bootAssetsReadyRef = useRef(false);
  const realPreloadPctRef = useRef(0);

  // Non-stacking compact top toast: immediately replaces previous toast & fades after 1.5s
  const pushFeedback = useCallback(
    (text: string, tone: FloatingFeedback['tone'] = 'info') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = feedbackIdRef.current++;
      setToast({ id, text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
        toastTimerRef.current = null;
      }, 2100);
    },
    [],
  );

  const pushQuote = useCallback(
    (text: string, tone: CustomerQuoteBubble['tone'] = 'happy', customerId?: number) => {
      if (!settingsRef.current.communityToggles.adam3omar) return;
      if (quoteTimerRef.current !== null) {
        window.clearTimeout(quoteTimerRef.current);
      }
      controllerRef.current?.stopVoiceBlip();
      const id = feedbackIdRef.current++;
      setCustomerQuote({ id, text, tone, customerId });
      const durationMs = Math.max(2400, Math.min(4800, text.length * 40 + 1350));
      quoteTimerRef.current = window.setTimeout(() => {
        setCustomerQuote((cur) => (cur?.id === id ? null : cur));
        controllerRef.current?.stopVoiceBlip();
        quoteTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

  const announceNewAchievements = useCallback((before: PlayerProgress, after: PlayerProgress) => {
    const newlyDone = findNewlyCompletedAchievements(before, after);
    if (newlyDone.length === 0) return;
    const first = newlyDone[0];
    if (achTimerRef.current !== null) {
      window.clearTimeout(achTimerRef.current);
    }
    const id = feedbackIdRef.current++;
    setAchievementToast({
      id,
      title: first.title,
      reward: first.reward,
      icon: first.icon,
    });
    soundRef.current?.playFanfare();
    achTimerRef.current = window.setTimeout(() => {
      setAchievementToast((cur) => (cur?.id === id ? null : cur));
      achTimerRef.current = null;
    }, 3200);
  }, []);

  const scheduleCloudSync = useCallback((immediate = false) => {
    const user = firebaseUserRef.current;
    if (!user || !user.emailVerified || cloudConflictRef.current) return;
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      cloudSyncTimerRef.current = null;
      const activeUser = firebaseUserRef.current;
      if (!activeUser || !activeUser.emailVerified || cloudConflictRef.current) return;
      void pushCloudSave(activeUser, {
        classic: progressRef.current,
        story: loadStorySave(),
        communityToggles: settingsRef.current.communityToggles,
        clientUpdatedAt: readLocalUpdatedAtMs() || Date.now(),
      });
    }, immediate ? 80 : 1400);
  }, []);

  const triggerStoryUnlockCelebration = useCallback(() => {
    markStoryPermanentlyUnlocked();
    setStoryPermanentlyUnlocked(true);
    setStoryUnlockBannerVisible(true);
    soundRef.current?.playFanfare();
    if (storyUnlockBannerTimerRef.current !== null) {
      window.clearTimeout(storyUnlockBannerTimerRef.current);
    }
    storyUnlockBannerTimerRef.current = window.setTimeout(() => {
      setStoryUnlockBannerVisible(false);
      storyUnlockBannerTimerRef.current = null;
    }, 8500);
  }, []);

  const updateProgressAndCheckAchievements = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        progressRef.current = next;
        saveProgress(next);
        announceNewAchievements(prev, next);
        if (didJustUnlockStoryMode(prev.highestUnlockedDay, next.highestUnlockedDay)) {
          triggerStoryUnlockCelebration();
        } else if (next.highestUnlockedDay >= 50) {
          markStoryPermanentlyUnlocked();
          setStoryPermanentlyUnlocked(true);
        }
        scheduleCloudSync(false);
        return next;
      });
    },
    [announceNewAchievements, scheduleCloudSync, triggerStoryUnlockCelebration],
  );

  const handleEvents = useCallback(
    (events: GameEvent[]) => {
      let statsDeltaSandwiches = 0;
      let statsDeltaKebda = 0;
      let statsDeltaFever = 0;
      let statsDeltaSugarcane = 0;
      let statsDeltaBloggers = 0;

      for (const ev of events) {
        if (ev.type === 'serve_perfect') {
          const comboTxt = ev.combo && ev.combo >= 2 ? ` 🔥x${ev.combo}` : '';
          const multTxt = ev.feverMultiplied ? ' x2' : ev.hypeMultiplied ? ' x2' : '';
          pushFeedback(`+${ev.amount ?? 0} ج.م${multTxt}${comboTxt}`, 'gold');

          const items = ev.servedItems ?? [];
          statsDeltaSandwiches += Math.max(1, items.length);
          statsDeltaKebda += items.filter((i) => i === 'kebda').length;
          if (ev.wasBlogger) statsDeltaBloggers += 1;
        } else if (ev.type === 'pour_complete') {
          if (ev.perfectSugarcane) statsDeltaSugarcane += 1;
          if (ev.station === 'coffee_station' && ev.message) {
            pushFeedback(ev.message, 'gold');
          }
        } else if (ev.type === 'fever_start') {
          statsDeltaFever += 1;
          pushFeedback('🔥 الشغل نار! x2', 'gold');
        } else if (ev.type === 'serve_wrong') {
          pushFeedback('طلب غلط!', 'red');
        } else if (ev.type === 'customer_timeout') {
          pushFeedback('الزبون مشي!', 'red');
        } else if (ev.type === 'blogger_hype') {
          pushFeedback('دعاية بلوجر x2 🔥', 'gold');
        } else if (ev.type === 'slot_burnt') {
          pushFeedback('الأكل اتحرق! 🔥', 'red');
        } else if (ev.type === 'gas_out') {
          pushFeedback('الأنبوبة خلصت! ⛽', 'red');
        } else if (ev.type === 'raid_start' || ev.type === 'raid_fine') {
          pushFeedback(ev.message ?? 'البلدية جاية! 🚨', 'red');
        } else if (ev.type === 'delivery_complete') {
          pushFeedback(ev.message ?? 'تم الدليفري! 🛵', 'gold');
        } else if (ev.type === 'delivery_expired') {
          pushFeedback('فات الدليفري!', 'red');
        } else if (ev.type === 'pour_overflow') {
          pushFeedback('الكوباية دلقت!', 'red');
        } else if (ev.type === 'tutorial_complete') {
          updateProgressAndCheckAchievements((prev) =>
            prev.tutorialCompleted ? prev : { ...prev, tutorialCompleted: true },
          );
          pushFeedback('عاش يا معلم! 🔥', 'gold');
        } else if (ev.type === 'rival_start') {
          pushFeedback('عربية منافسة فتحت قدامك! 🚨', 'red');
        } else if (ev.type === 'rival_beat') {
          pushFeedback('الزباين رجعولك! 🔥', 'gold');
        } else if (ev.type === 'adam_pay') {
          pushFeedback('دفعت الضريبة 💸', 'red');
        } else if (ev.type === 'adam_treat') {
          pushFeedback('عزمت آدم! 🥖', 'gold');
        } else if (ev.type === 'runner_bolt') {
          pushFeedback('هرب! الحقه بـ عزيزة 🏏', 'red');
        } else if (ev.type === 'aziza_hit') {
          pushFeedback('عاش! رجّعت الفلوس 💸🏏', 'gold');
        } else if (ev.type === 'runner_escaped') {
          pushFeedback('الهربان فلت! 😤', 'red');
        } else if (ev.type === 'radio_switch') {
          if (ev.message) {
            pushFeedback(ev.message, 'info');
          }
        } else if (ev.type === 'customer_quote' && ev.message) {
          pushQuote(ev.message, ev.quoteTone ?? 'ordering', ev.customerId);
        }
      }

      if (
        statsDeltaSandwiches > 0 ||
        statsDeltaKebda > 0 ||
        statsDeltaFever > 0 ||
        statsDeltaSugarcane > 0 ||
        statsDeltaBloggers > 0
      ) {
        updateProgressAndCheckAchievements((prev) => ({
          ...prev,
          stats: {
            ...prev.stats,
            totalSandwichesServed: prev.stats.totalSandwichesServed + statsDeltaSandwiches,
            totalKebdaServed: prev.stats.totalKebdaServed + statsDeltaKebda,
            feverTriggers: prev.stats.feverTriggers + statsDeltaFever,
            perfectSugarcanePours: prev.stats.perfectSugarcanePours + statsDeltaSugarcane,
            bloggersSatisfied: prev.stats.bloggersSatisfied + statsDeltaBloggers,
          },
        }));
      }
    },
    [pushFeedback, pushQuote, updateProgressAndCheckAchievements],
  );

  // Persist day / endless completion once when phase transitions to 'day_end'
  useEffect(() => {
    if (gameState.phase === 'day_end' && gameState.summary) {
      const stamp = `${gameState.endlessMode ? 'endless' : gameState.day}-${gameState.summary.dayEarnings}-${gameState.servedCount}`;
      if (completedDayStampRef.current !== stamp) {
        completedDayStampRef.current = stamp;
        updateProgressAndCheckAchievements((prev) =>
          applyDayCompletionToProgress(prev, gameState.summary!),
        );
        scheduleCloudSync(true);
      }
    } else if (gameState.phase === 'playing') {
      completedDayStampRef.current = null;
    }
  }, [
    gameState.phase,
    gameState.summary,
    gameState.day,
    gameState.endlessMode,
    gameState.servedCount,
    updateProgressAndCheckAchievements,
    scheduleCloudSync,
  ]);

  // Auto-close Reviews popup, hide FPS warning & stop any active voice blips when leaving active gameplay
  useEffect(() => {
    if (gameState.phase !== 'playing') {
      setReviewsOpen(false);
      setCustomerQuote(null);
      setLowFpsWarningVisible(false);
      controllerRef.current?.stopVoiceBlip();
    }
  }, [gameState.phase]);

  // Persist first-time refill hint completion once done
  useEffect(() => {
    if (gameState.refillHintCompleted && !progressRef.current.refillHintCompleted) {
      updateProgressAndCheckAchievements((prev) =>
        prev.refillHintCompleted ? prev : { ...prev, refillHintCompleted: true },
      );
    }
  }, [gameState.refillHintCompleted, updateProgressAndCheckAchievements]);

  // Firebase Connection Check, Google Auth Observer & Automatic Story-Save Cloud Sync
  useEffect(() => {
    let cancelled = false;
    void testConnection();
    void consumePendingGoogleRedirect().then((res) => {
      if (!cancelled && res.errorMessage) {
        setAuthError(res.errorMessage);
        pushFeedback(res.errorMessage, 'red');
      }
    });

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setCloudConflict(null);
        setAuthMode((cur) => {
          if (cur === 'guest') return 'guest';
          return readSavedAuthMode() === 'guest' ? 'guest' : null;
        });
        return;
      }

      setAuthMode('google');
      writeSavedAuthMode('google');
      setAuthError(null);

      try {
        const snapshot = await fetchCloudSaveSnapshot(user.uid);
        if (cancelled) return;
        if (snapshot) {
          markCloudDocExistence(user.uid, snapshot.hasProfile, snapshot.hasSaveDoc);
        }

        const localStory = loadStorySave();
        const localUpdatedAt = readLocalUpdatedAtMs();
        const cloudHasStory =
          Boolean(snapshot?.savePayload?.story) ||
          (snapshot?.profileSummary?.storyChapter ?? 0) > 0;
        const cloudReachedDay50 =
          (snapshot?.savePayload?.classic.highestUnlockedDay ?? 1) >= 50 ||
          (snapshot?.profileSummary?.classicDay ?? 1) >= 50;

        if (cloudHasStory || cloudReachedDay50) {
          setHasCloudStorySave(true);
          markStoryPermanentlyUnlocked();
          setStoryPermanentlyUnlocked(true);
        }

        if (snapshot?.savePayload) {
          const cmp = compareCloudAndLocalSaves(
            {
              classic: progressRef.current,
              story: localStory,
              updatedAtMs: localUpdatedAt,
            },
            snapshot.savePayload,
          );
          if (cmp === 'cloud_newer') {
            setCloudConflict(snapshot.savePayload);
          } else if (cmp === 'local_newer') {
            await pushCloudSave(user, {
              classic: progressRef.current,
              story: localStory,
              communityToggles: settingsRef.current.communityToggles,
              clientUpdatedAt: localUpdatedAt || Date.now(),
            });
          }
        } else if (user.emailVerified) {
          await pushCloudSave(user, {
            classic: progressRef.current,
            story: localStory,
            communityToggles: settingsRef.current.communityToggles,
            clientUpdatedAt: localUpdatedAt || Date.now(),
          });
        }
      } catch {
        // Offline or transient read failure — keep local cache active silently
      }
    });

    const handleStorySaved = () => {
      scheduleCloudSync(false);
    };
    window.addEventListener('kebda-story-saved', handleStorySaved);

    return () => {
      cancelled = true;
      unsubAuth();
      window.removeEventListener('kebda-story-saved', handleStorySaved);
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
    };
  }, [scheduleCloudSync]);

  // Real-Time Updates Feed Sync (GitHub Releases + Commits + Firestore Announcements)
  useEffect(() => {
    let cancelled = false;
    const checkLatestUpdates = (force = false) => {
      const now = Date.now();
      if (!force && now - lastUpdatesCheckRef.current < 15_000) return;
      lastUpdatesCheckRef.current = now;
      void refreshUpdatesFeed().then(({ items }) => {
        if (cancelled) return;
        setUpdatesFeed(items);
        setHasUnreadUpdates(hasUnreadUpdate(items));
      });
    };

    checkLatestUpdates(true);

    const onWindowFocusOrOnline = () => checkLatestUpdates(false);
    window.addEventListener('focus', onWindowFocusOrOnline);
    window.addEventListener('online', onWindowFocusOrOnline);
    const pollId = window.setInterval(() => {
      checkLatestUpdates(false);
    }, 60_000);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onWindowFocusOrOnline);
      window.removeEventListener('online', onWindowFocusOrOnline);
      window.clearInterval(pollId);
    };
  }, []);

  // Track viewport size & orientation changes so Landscape Mode adapts immediately on desktop & mobile
  useEffect(() => {
    const updateViewport = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  // Programmatic orientation control ONLY when user explicitly chooses Portrait or Landscape
  useEffect(() => {
    const pref = settings.orientationPreference ?? (settings.landscapeMode ? 'landscape' : 'auto');
    if (pref === 'landscape') {
      void lockScreenOrientation('landscape', { requestFullscreen: false });
    } else if (pref === 'portrait') {
      void lockScreenOrientation('portrait', { requestFullscreen: false });
    } else {
      void unlockScreenOrientation();
    }
  }, [settings.orientationPreference, settings.landscapeMode, storyModeActive]);

  // Keep 3D camera rig synced with display orientation & viewport changes
  useEffect(() => {
    controllerRef.current?.setDisplayLayout(isWideViewport, isRotated90);
  }, [isWideViewport, isRotated90, viewportSize.width, viewportSize.height]);

  // Real offline-first asset preloading progress (0% -> 100%) synced with startup bundle & shader warmup
  useEffect(() => {
    if (bootPhase === 'loading') {
      const startedAt = performance.now();
      const minDurationMs = 950;
      const maxWaitMs = 5600;
      let finished = false;

      const finishLoading = () => {
        if (finished) return;
        finished = true;
        setBootProgress(100);
        setBootPhase('fading');
      };

      const tickId = window.setInterval(() => {
        const elapsed = performance.now() - startedAt;
        const assetsReady = bootAssetsReadyRef.current;
        const realPct = realPreloadPctRef.current;

        if (elapsed >= maxWaitMs || (elapsed >= minDurationMs && assetsReady)) {
          finishLoading();
          return;
        }

        const timeProgress = Math.min(92, Math.round((elapsed / minDurationMs) * 85));
        const blended = assetsReady
          ? Math.max(realPct, Math.min(99, timeProgress + 12))
          : Math.max(realPct, Math.min(94, Math.round(realPct * 0.7 + timeProgress * 0.3)));
        setBootProgress((prev) => Math.max(prev, Math.min(99, blended)));
      }, 60);

      const safetyId = window.setTimeout(finishLoading, maxWaitMs + 100);

      return () => {
        window.clearInterval(tickId);
        window.clearTimeout(safetyId);
      };
    }

    if (bootPhase === 'fading') {
      const doneId = window.setTimeout(() => {
        setBootPhase('done');
      }, 360);
      return () => window.clearTimeout(doneId);
    }
  }, [bootPhase]);

  // Mount Three.js controller only when Classic Mode is active (fully disposed during Story Mode)
  useEffect(() => {
    if (storyModeActive) return;
    const host = canvasHostRef.current;
    if (!host) return;

    const sound = new SoundEngine();
    sound.setVolumes(
      settingsRef.current.sfxVolume,
      settingsRef.current.ambienceVolume,
      settingsRef.current.radioVolume ?? 0.55,
      settingsRef.current.customMusicVolume ?? 0.65,
    );
    sound.setKebdaTrackEnabled(settingsRef.current.communityToggles.yahia);
    const unsubCustomMusic = sound.subscribeCustomMusic((snap) => setCustomMusic(snap));
    sound.setOnRadioAutoPaused(() => {
      const ctrl = controllerRef.current;
      if (ctrl && ctrl.getState().radioStation !== 'off') {
        ctrl.setRadioStation('off', false);
      }
    });
    soundRef.current = sound;

    const params = new URLSearchParams(window.location.search);
    const venueParam = params.get('venue');
    const parsedVenue =
      venueParam !== null && ['0', '1', '2', '3'].includes(venueParam)
        ? (Number(venueParam) as 0 | 1 | 2 | 3)
        : null;
    const loadedProg = loadProgress();
    const initialProg =
      parsedVenue !== null
        ? { ...loadedProg, venueTier: parsedVenue, tutorialCompleted: true, refillHintCompleted: true }
        : loadedProg;
    setProgress(initialProg);
    progressRef.current = initialProg;

    const controller = new KebdaSceneController(
      host,
      initialProg,
      {
        onStateChange: (snapshot) => setGameState(snapshot),
        onEvents: handleEvents,
        onAnchorsUpdate: (nextAnchors) => setAnchors(nextAnchors),
        onDangerFlashChange: (opacity) => setDangerFlashOpacity(opacity),
        onOpenReviews: () => setReviewsOpen(true),
        onLowFpsDetected: () => {
          if (!settingsRef.current.ignoreFpsWarning) {
            setLowFpsWarningVisible(true);
          }
        },
      },
      sound,
    );
    controller.setGraphicsQuality(
      settingsRef.current.graphicsQuality,
      settingsRef.current.disableShadows,
    );
    controller.setCommunityToggles(settingsRef.current.communityToggles);
    const initLayout = resolveOrientationStage(
      parseOrientationPreference(
        settingsRef.current.orientationPreference,
        settingsRef.current.landscapeMode,
      ),
      window.innerWidth,
      window.innerHeight,
    );
    controller.setDisplayLayout(initLayout.isLandscapeLayout, initLayout.isRotated90);
    void controller
      .preloadAssets((p) => {
        realPreloadPctRef.current = p.percent;
        setBootProgress((prev) => Math.max(prev, Math.min(99, p.percent)));
      })
      .finally(() => {
        realPreloadPctRef.current = 100;
        bootAssetsReadyRef.current = true;
      });
    controllerRef.current = controller;

    // Auto-start helper for automated testing (?autostart=1 or ?endless=1, optional ?venue=0..3&weather=...&flies=1&community=all|rival|adam|dogs|runner)
    const weatherParam = params.get('weather');
    const initialWeather = isValidWeather(weatherParam) ? weatherParam : 'sunny';
    const spawnTestFlies = params.get('flies') === '1';
    const communityParam = params.get('community');
    const validCommunityScenarios: CommunityTestScenario[] = ['all', 'rival', 'adam', 'dogs', 'runner'];
    const communityScenario: CommunityTestScenario | null =
      communityParam && validCommunityScenarios.includes(communityParam as CommunityTestScenario)
        ? (communityParam as CommunityTestScenario)
        : null;
    const dayEndParam = params.get('dayend');
    if (dayEndParam === 'pass' || dayEndParam === 'fail') {
      controller.startDay(
        initialProg.currentDay,
        initialProg,
        false,
        initialWeather,
        false,
        null,
      );
      controller.triggerTestDayEnd(dayEndParam);
    } else if (params.get('endless') === '1') {
      controller.startDay(
        initialProg.currentDay,
        initialProg,
        true,
        initialWeather,
        spawnTestFlies,
        communityScenario,
      );
    } else if (params.get('autostart') === '1') {
      controller.startDay(
        initialProg.currentDay,
        initialProg,
        false,
        initialWeather,
        spawnTestFlies,
        communityScenario,
      );
      if (params.get('lowfps') === '1' && !settingsRef.current.ignoreFpsWarning) {
        setLowFpsWarningVisible(true);
      }
    }

    return () => {
      unsubCustomMusic();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (quoteTimerRef.current !== null) window.clearTimeout(quoteTimerRef.current);
      if (achTimerRef.current !== null) window.clearTimeout(achTimerRef.current);
      if (storyUnlockBannerTimerRef.current !== null) {
        window.clearTimeout(storyUnlockBannerTimerRef.current);
      }
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
      transitionTimersRef.current = [];
      controller.dispose();
      sound.dispose();
      controllerRef.current = null;
      soundRef.current = null;
    };
  }, [handleEvents, storyModeActive]);

  const menuMusicShouldPlay =
    !storyModeActive && gameState.phase === 'title' && !dayTransition;

  useEffect(() => {
    const activeInScene =
      menuMusicShouldPlay &&
      (!controllerRef.current || controllerRef.current.getState().phase === 'title');
    soundRef.current?.setMenuMusicActive(activeInScene);
  }, [menuMusicShouldPlay, storyModeActive]);

  useEffect(() => {
    if (!menuMusicShouldPlay) return;
    const unlockOnGesture = () => {
      soundRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { capture: true, passive: true });
    window.addEventListener('keydown', unlockOnGesture, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture, { capture: true });
      window.removeEventListener('keydown', unlockOnGesture, { capture: true });
    };
  }, [menuMusicShouldPlay]);

  const handleAddCustomMusicFiles = useCallback((files: FileList) => {
    const items: Array<{ name: string; url: string }> = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!file) continue;
      items.push({
        name: file.name,
        url: URL.createObjectURL(file),
      });
    }
    if (items.length > 0) {
      soundRef.current?.addCustomTracks(items, true);
    }
  }, []);

  const handleToggleCustomMusicPlay = useCallback(() => {
    soundRef.current?.toggleCustomMusicPlay();
  }, []);

  const handlePlayCustomMusicTrack = useCallback((index: number) => {
    soundRef.current?.playCustomTrack(index);
  }, []);

  const handleNextCustomMusicTrack = useCallback(() => {
    soundRef.current?.nextCustomTrack();
  }, []);

  const handleRemoveCustomMusicTrack = useCallback((id: string) => {
    soundRef.current?.removeCustomTrack(id);
  }, []);

  // Keyboard shortcuts for fast desktop play & verification
  useEffect(() => {
    if (storyModeActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore keyboard shortcuts while typing in custom cart name inputs
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();

      if (updatesOpen) {
        if (e.key === 'Escape') setUpdatesOpen(false);
        return;
      }
      if (creditsOpen) {
        if (e.key === 'Escape') setCreditsOpen(false);
        return;
      }
      if (reviewsOpen) {
        if (e.key === 'Escape') setReviewsOpen(false);
        return;
      }
      if (settingsOpen) {
        if (e.key === 'Escape') setSettingsOpen(false);
        return;
      }
      if (shopOpen) {
        if (e.key === 'Escape') setShopOpen(false);
        return;
      }
      if (daysOpen) {
        if (e.key === 'Escape') setDaysOpen(false);
        return;
      }
      if (achievementsOpen) {
        if (e.key === 'Escape') setAchievementsOpen(false);
        return;
      }

      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const st = ctrl.getState();

      if (e.key === 'Escape') {
        if (st.phase === 'playing') ctrl.setPaused(true);
        else if (st.phase === 'paused') ctrl.setPaused(false);
        return;
      }
      if (st.phase !== 'playing') return;

      if (key === 'f') ctrl.interactStation('bread_fino');
      else if (key === 'b') ctrl.interactStation('bread_baladi');
      else if (key === 'k') ctrl.interactStation('bread_kaiser');
      else if (key === '1') ctrl.interactStation('kebda');
      else if (key === '2') ctrl.interactStation('sogoq');
      else if (key === '3') ctrl.interactStation('kofta');
      else if (key === '4') ctrl.interactStation('kalawi');
      else if (key === '5') ctrl.interactStation('fries');
      else if (key === '6') ctrl.interactStation('smoked_sogoq');
      else if (key === '7') ctrl.interactStation('kebda_radda');
      else if (key === '8') ctrl.interactStation('kebd_qawanes');
      else if (key === '9') ctrl.interactStation('burger');
      else if (key === 'l') ctrl.interactStation('lettuce');
      else if (key === 'o') ctrl.interactStation('tomato');
      else if (key === 't') ctrl.triggerTahinaDrawStep(0.5);
      else if (key === 's') ctrl.interactStation('spices');
      else if (key === 'u') ctrl.interactStation('pickle_bags');
      else if (key === 'm') ctrl.interactStation('pickles_tub');
      else if (key === 'g') ctrl.interactStation('gas_cylinder');
      else if (key === 'r') ctrl.interactStation('radio');
      else if (key === 'x') ctrl.interactStation('trash');
      else if (key === ' ' || key === 'e' || key === 'enter') {
        e.preventDefault();
        ctrl.interactStation('customer');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shopOpen, daysOpen, settingsOpen, achievementsOpen, creditsOpen, reviewsOpen, updatesOpen, storyModeActive]);

  const clearTransitionTimers = useCallback(() => {
    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    transitionTimersRef.current = [];
  }, []);

  // 3-Step GPU-accelerated Sliding-Door Loading Transition between days:
  // 1. Doors Close (350ms) -> 2. Brief Loading Pause (1000ms) -> 3. Doors Open (450ms)
  const runDayTransition = useCallback(
    (subtitle: string, loadingLabel: string, onLoadScene: () => void) => {
      clearTransitionTimers();
      setShopOpen(false);
      setDaysOpen(false);
      setAchievementsOpen(false);
      setCreditsOpen(false);
      setReviewsOpen(false);
      setToast(null);
      setCustomerQuote(null);
      setAchievementToast(null);
      setDangerFlashOpacity(0);

      const ctrl = controllerRef.current;
      ctrl?.setTransitionFrozen(true);
      void ctrl?.preloadAssets();

      const id = feedbackIdRef.current++;
      setDayTransition({ id, phase: 'closing', subtitle, loadingLabel });

      // Step 2: Doors finished closing (350ms) -> hold loading pause & reset/initialize next day cleanly
      const tLoad = window.setTimeout(() => {
        setDayTransition((cur) => (cur?.id === id ? { ...cur, phase: 'loading' } : cur));
        onLoadScene();
      }, 360);

      // Step 3: Loading pause complete (~1000ms) -> smoothly slide doors apart (450ms) with pointer-events: none
      const tOpen = window.setTimeout(() => {
        setDayTransition((cur) => (cur?.id === id ? { ...cur, phase: 'opening' } : cur));
      }, 1360);

      // Unmount cleanly after 450ms opening animation finishes
      const tDone = window.setTimeout(() => {
        setDayTransition((cur) => (cur?.id === id ? null : cur));
        controllerRef.current?.setTransitionFrozen(false);
      }, 1830);

      transitionTimersRef.current = [tLoad, tOpen, tDone];
    },
    [clearTransitionTimers],
  );

  const handleStartDay = useCallback(() => {
    const targetDay = progressRef.current.highestUnlockedDay;
    const isNight = targetDay % 5 === 0;
    runDayTransition(
      isNight ? `اليوم ${targetDay} • شيفت ليلي 🌙` : `اليوم ${targetDay}`,
      `جاري تجهيز اليوم ${targetDay}...`,
      () => {
        controllerRef.current?.startDay(targetDay, progressRef.current, false);
      },
    );
  }, [runDayTransition]);

  const handleStartEndless = useCallback(() => {
    runDayTransition('الوضع المفتوح 🔥', 'جاري تجهيز الشيفت المفتوح...', () => {
      controllerRef.current?.startDay(
        progressRef.current.highestUnlockedDay,
        progressRef.current,
        true,
      );
    });
  }, [runDayTransition]);

  const handleSelectDay = useCallback(
    (day: number) => {
      const p = progressRef.current;
      if (day < 1 || day > p.highestUnlockedDay) return;
      const isNight = day % 5 === 0;
      runDayTransition(
        isNight ? `اليوم ${day} • شيفت ليلي 🌙` : `اليوم ${day}`,
        `جاري تجهيز اليوم ${day}...`,
        () => {
          controllerRef.current?.startDay(day, p, false);
        },
      );
    },
    [runDayTransition],
  );

  const handleNextOrRetryDay = useCallback(() => {
    const p = progressRef.current;
    const summary = gameState.summary;
    if (gameState.endlessMode || summary?.isEndless) {
      runDayTransition('الوضع المفتوح 🔥', 'جاري تجهيز الشيفت المفتوح...', () => {
        controllerRef.current?.startDay(p.highestUnlockedDay, p, true);
      });
      return;
    }
    const nextDay = summary
      ? summary.passed && summary.day < MAX_DAYS
        ? summary.day + 1
        : summary.day
      : gameState.day;
    const isNight = nextDay % 5 === 0;
    runDayTransition(
      isNight ? `اليوم ${nextDay} • شيفت ليلي 🌙` : `اليوم ${nextDay}`,
      `جاري تجهيز اليوم ${nextDay}...`,
      () => {
        controllerRef.current?.startDay(nextDay, p, false);
      },
    );
  }, [gameState.summary, gameState.day, gameState.endlessMode, runDayTransition]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    settingsRef.current = next;
    saveSettings(next);
    soundRef.current?.setVolumes(
      next.sfxVolume,
      next.ambienceVolume,
      next.radioVolume ?? 0.55,
      next.customMusicVolume ?? 0.65,
    );
    soundRef.current?.setKebdaTrackEnabled(next.communityToggles.yahia);
    controllerRef.current?.setGraphicsQuality(next.graphicsQuality, next.disableShadows);
    controllerRef.current?.setCommunityToggles(next.communityToggles);
  }, []);

  const handleToggleCommunityFeature = useCallback(
    (id: CommunityContributorId) => {
      const cur = settingsRef.current;
      const next: GameSettings = {
        ...cur,
        communityToggles: {
          ...cur.communityToggles,
          [id]: !cur.communityToggles[id],
        },
      };
      handleUpdateSettings(next);
      scheduleCloudSync(false);
    },
    [handleUpdateSettings, scheduleCloudSync],
  );

  const handleUpdateCartName = useCallback((rawName: string) => {
    const cartName = rawName.trim().slice(0, 26) || 'كبدة المعلم';
    const updated: PlayerProgress = {
      ...progressRef.current,
      cartName,
    };
    progressRef.current = updated;
    setProgress(updated);
    saveProgress(updated);
    controllerRef.current?.applyProgress(updated);
    scheduleCloudSync(false);
  }, [scheduleCloudSync]);

  const handleReplayTutorial = useCallback(() => {
    const updated: PlayerProgress = {
      ...progressRef.current,
      tutorialCompleted: false,
      refillHintCompleted: false,
    };
    progressRef.current = updated;
    setProgress(updated);
    saveProgress(updated);
    controllerRef.current?.applyProgress(updated);
    scheduleCloudSync(false);
  }, [scheduleCloudSync]);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    progressRef.current = fresh;
    setProgress(fresh);
    saveProgress(fresh);
    setShopOpen(false);
    setDaysOpen(false);
    setAchievementsOpen(false);
    controllerRef.current?.returnToTitle(fresh);
    scheduleCloudSync(true);
  }, [scheduleCloudSync]);

  const handleBuyVenue = useCallback(
    (tier: VenueTier) => {
      const prev = progressRef.current;
      const res = purchaseVenueUpgrade(prev, tier);
      if (!res.ok) {
        if (res.reason) pushFeedback(res.reason, 'red');
        return;
      }
      saveProgress(res.progress);
      setProgress(res.progress);
      progressRef.current = res.progress;
      soundRef.current?.playFanfare();
      controllerRef.current?.applyProgress(res.progress);
      if (res.celebration) {
        pushFeedback(res.celebration, 'gold');
      }
      announceNewAchievements(prev, res.progress);
      scheduleCloudSync(true);
    },
    [pushFeedback, announceNewAchievements, scheduleCloudSync],
  );

  const handleBuyItem = useCallback(
    (item: MenuItemId) => {
      const res = purchaseMenuItem(progressRef.current, item);
      if (!res.ok) {
        if (res.reason) pushFeedback(res.reason, 'red');
        return;
      }
      saveProgress(res.progress);
      setProgress(res.progress);
      progressRef.current = res.progress;
      soundRef.current?.playFanfare();
      controllerRef.current?.applyProgress(res.progress);
      scheduleCloudSync(true);
    },
    [pushFeedback, scheduleCloudSync],
  );

  const handleBuySpecial = useCallback(
    (id: SpecialUpgradeId) => {
      const res = purchaseSpecialUpgrade(progressRef.current, id);
      if (!res.ok) {
        if (res.reason) pushFeedback(res.reason, 'red');
        return;
      }
      saveProgress(res.progress);
      setProgress(res.progress);
      progressRef.current = res.progress;
      soundRef.current?.playFanfare();
      controllerRef.current?.applyProgress(res.progress);
      pushFeedback('تم الشراء بنجاح! 🔥', 'gold');
      scheduleCloudSync(true);
    },
    [pushFeedback, scheduleCloudSync],
  );

  const handleBuyOrEquipTheme = useCallback(
    (themeId: CartThemeId) => {
      const res = purchaseOrEquipTheme(progressRef.current, themeId);
      if (!res.ok) {
        if (res.reason) pushFeedback(res.reason, 'red');
        return;
      }
      saveProgress(res.progress);
      setProgress(res.progress);
      progressRef.current = res.progress;
      soundRef.current?.playFanfare();
      controllerRef.current?.applyProgress(res.progress);
      pushFeedback('تم تفعيل ديكور العربية الجديد! ✨', 'gold');
      scheduleCloudSync(true);
    },
    [pushFeedback, scheduleCloudSync],
  );

  const handleClaimAchievement = useCallback(
    (achievementId: string) => {
      const res = claimAchievementReward(progressRef.current, achievementId);
      if (!res.ok) return;
      saveProgress(res.progress);
      setProgress(res.progress);
      progressRef.current = res.progress;
      soundRef.current?.playChaChing(2);
      pushFeedback(`استلمت جائزة +${res.reward} ج.م! 🏆`, 'gold');
      scheduleCloudSync(true);
    },
    [pushFeedback, scheduleCloudSync],
  );

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    const res = await signInWithGoogleSmart();
    setAuthBusy(false);
    if (res.errorMessage) {
      setAuthError(res.errorMessage);
      pushFeedback(res.errorMessage, 'red');
    } else if (res.user) {
      pushFeedback(`أهلاً بك يا ${res.user.displayName || 'معلم'}! ☁️`, 'gold');
    }
  }, [pushFeedback]);

  const handlePlayAsGuest = useCallback(() => {
    writeSavedAuthMode('guest');
    setAuthMode('guest');
    setAuthError(null);
  }, []);

  const handleSignOutAccount = useCallback(async () => {
    await signOutFirebaseUser();
    writeSavedAuthMode('guest');
    setAuthMode('guest');
    setCloudConflict(null);
    pushFeedback('تم تسجيل الخروج — الحفظ مستمر محلياً كضيف', 'info');
  }, [pushFeedback]);

  const handleChooseCloudSave = useCallback(() => {
    if (!cloudConflict) return;
    setConflictBusy(true);
    const restoredClassic = cloudConflict.classic;
    progressRef.current = restoredClassic;
    setProgress(restoredClassic);
    saveProgress(restoredClassic);
    controllerRef.current?.applyProgress(restoredClassic);

    if (cloudConflict.story) {
      saveStorySave(cloudConflict.story);
      setHasCloudStorySave(true);
      markStoryPermanentlyUnlocked();
      setStoryPermanentlyUnlocked(true);
    } else if (cloudConflict.classic.highestUnlockedDay >= 50) {
      markStoryPermanentlyUnlocked();
      setStoryPermanentlyUnlocked(true);
    }
    const nextSettings: GameSettings = {
      ...settingsRef.current,
      communityToggles: cloudConflict.communityToggles,
    };
    handleUpdateSettings(nextSettings);
    touchLocalUpdatedAtMs(cloudConflict.clientUpdatedAt || Date.now());
    setCloudConflict(null);
    setConflictBusy(false);
    pushFeedback('تم استرجاع حفظك السحابي بنجاح! ☁️🔥', 'gold');
  }, [cloudConflict, handleUpdateSettings, pushFeedback]);

  const handleKeepLocalSave = useCallback(async () => {
    const user = firebaseUserRef.current;
    setConflictBusy(true);
    const now = touchLocalUpdatedAtMs(Date.now());
    if (user && user.emailVerified) {
      await pushCloudSave(user, {
        classic: progressRef.current,
        story: loadStorySave(),
        communityToggles: settingsRef.current.communityToggles,
        clientUpdatedAt: now,
      });
    }
    setCloudConflict(null);
    setConflictBusy(false);
    pushFeedback('تم حفظ تقدم الجهاز الحالي على السحابة! 📱☁️', 'gold');
  }, [pushFeedback]);

  const handleRefreshUpdates = useCallback(
    async (markLatestSeen = true) => {
      setUpdatesLoading(true);
      const { items } = await refreshUpdatesFeed();
      setUpdatesFeed(items);
      if (markLatestSeen && items.length > 0) {
        markUpdateAsSeen(items[0].id);
        setHasUnreadUpdates(false);
      } else {
        setHasUnreadUpdates(hasUnreadUpdate(items));
      }
      setUpdatesLoading(false);
    },
    [],
  );

  const handleOpenUpdates = useCallback(() => {
    setUpdatesOpen(true);
    if (updatesFeed.length > 0) {
      markUpdateAsSeen(updatesFeed[0].id);
    }
    setHasUnreadUpdates(false);
    if (isOnline) {
      void handleRefreshUpdates(true);
    }
  }, [handleRefreshUpdates, isOnline, updatesFeed]);

  const handleInteract = useCallback((station: StationId) => {
    controllerRef.current?.interactStation(station);
  }, []);

  const handleStirSlot = useCallback((item: MenuItemId) => {
    controllerRef.current?.stirSlot(item);
  }, []);

  const handleToggleRivalDiscount = useCallback(() => {
    controllerRef.current?.toggleRivalDiscount();
  }, []);

  const handlePayTaxCollector = useCallback(() => {
    controllerRef.current?.payTaxCollector();
  }, []);

  const handleTreatTaxCollector = useCallback(() => {
    controllerRef.current?.treatTaxCollector();
  }, []);

  const handleFeedStrayDogs = useCallback(() => {
    controllerRef.current?.feedStrayDogs();
  }, []);

  const handleUseAziza = useCallback(() => {
    controllerRef.current?.useAzizaStick();
  }, []);

  const handleCancelTopping = useCallback(() => {
    controllerRef.current?.cancelToppingHold();
  }, []);

  const handleVoiceBlipTick = useCallback((playbackRate: number, blipIndex: 0 | 1) => {
    controllerRef.current?.playVoiceBlip(playbackRate, blipIndex);
  }, []);

  const handleVoiceBlipStop = useCallback(() => {
    controllerRef.current?.stopVoiceBlip();
  }, []);

  const handleApplyLowGraphics = useCallback(() => {
    const next = createUltraFastPreset(settingsRef.current);
    handleUpdateSettings(next);
    setLowFpsWarningVisible(false);
    pushFeedback('تم تقليل الجرافيك لأداء أسرع ⚡', 'gold');
  }, [handleUpdateSettings, pushFeedback]);

  const handleIgnoreFpsWarning = useCallback(() => {
    const next: GameSettings = {
      ...settingsRef.current,
      ignoreFpsWarning: true,
    };
    handleUpdateSettings(next);
    setLowFpsWarningVisible(false);
  }, [handleUpdateSettings]);

  const hasLocalStorySave = loadStorySave() !== null;
  const storyModeUnlocked = isStoryModeUnlocked({
    classicDay: progress.highestUnlockedDay,
    hasLocalStorySave,
    hasCloudStorySave,
    permanentlyUnlocked: storyPermanentlyUnlocked,
  });

  const handleOpenStoryMode = useCallback(() => {
    if (!storyModeUnlocked) {
      pushFeedback(
        `وصلت اليوم ${progressRef.current.highestUnlockedDay} من 50 — كمّل لليوم 50 عشان تفتح ستوري مود 🔒`,
        'info',
      );
      return;
    }
    setStoryUnlockBannerVisible(false);
    soundRef.current?.setMenuMusicActive(false);
    setShopOpen(false);
    setDaysOpen(false);
    setSettingsOpen(false);
    setAchievementsOpen(false);
    setCreditsOpen(false);
    setReviewsOpen(false);
    setUpdatesOpen(false);
    setStoryModeActive(true);
  }, [pushFeedback, storyModeUnlocked]);

  if (storyModeActive) {
    return (
      <StoryModeManager
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onExitToMainMenu={() => {
          setStoryModeActive(false);
          setGameState(createGameState('title', progressRef.current));
          scheduleCloudSync(true);
        }}
      />
    );
  }

  return (
    <div
      className="relative w-screen h-[100dvh] max-w-none m-0 p-0 rounded-none overflow-hidden bg-[#140a05]"
      style={{
        width: '100vw',
        height: '100dvh',
      }}
    >
      {/* TRUE Full-Screen Edge-to-Edge Stage on ALL Devices (rotates 90° clockwise on locked portrait phones when Landscape is chosen) */}
      <div
        data-game-stage="true"
        data-orientation={isWideViewport ? 'landscape' : 'portrait'}
        data-rotated-90={isRotated90 ? 'true' : 'false'}
        className={
          isRotated90
            ? 'max-w-none rounded-none m-0 p-0 overflow-hidden'
            : 'relative w-full h-full max-w-none rounded-none m-0 p-0 overflow-hidden'
        }
        style={
          isRotated90
            ? {
                position: 'absolute',
                left: 0,
                top: 0,
                width: `${stageLayout.stageWidth}px`,
                height: `${stageLayout.stageHeight}px`,
                transformOrigin: 'top left',
                transform: `translateX(${viewportSize.width}px) rotate(90deg)`,
              }
            : undefined
        }
      >
        {/* 3D WebGL Canvas Mount */}
        <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

        {/* Clean Main Menu */}
        {gameState.phase === 'title' && (
          <TitleOverlay
            progress={progress}
            account={
              firebaseUser
                ? {
                    displayName: firebaseUser.displayName || 'معلم كبدة',
                    photoURL: firebaseUser.photoURL ?? null,
                  }
                : null
            }
            authBusy={authBusy}
            hasUnreadUpdates={hasUnreadUpdates}
            storyModeUnlocked={storyModeUnlocked}
            landscapeMode={isWideViewport}
            onStartDay={handleStartDay}
            onStartEndless={handleStartEndless}
            onOpenStoryMode={handleOpenStoryMode}
            onOpenDays={() => setDaysOpen(true)}
            onOpenShop={() => setShopOpen(true)}
            onOpenAchievements={() => setAchievementsOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenCredits={() => setCreditsOpen(true)}
            onOpenUpdates={handleOpenUpdates}
            onLinkGoogleAccount={() => void handleGoogleSignIn()}
            onSignOutAccount={() => void handleSignOutAccount()}
            onUpdateCartName={handleUpdateCartName}
          />
        )}

        {/* Main Menu Top Toast Feedback (when locked or syncing feedback) */}
        {gameState.phase === 'title' && toast && (
          <div
            key={toast.id}
            dir="rtl"
            className="animate-top-toast pointer-events-none absolute left-1/2 z-50 px-3.5 py-1.5 rounded-xl font-extrabold text-xs shadow-lg border bg-[#261209]/95 text-[#ffe699] border-[#f5b82e]/85 whitespace-nowrap"
            style={{ top: 'calc(var(--safe-top) + 48px)' }}
          >
            {toast.text}
          </div>
        )}

        {/* Celebratory Day 50 Story Mode Unlock Banner */}
        {storyUnlockBannerVisible && (
          <div
            dir="rtl"
            data-story-unlock-banner="true"
            className="animate-modal-pop absolute left-1/2 -translate-x-1/2 z-[55] w-[min(92%,390px)] rounded-2xl border-2 border-[#fde047] px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.75)] flex items-center justify-between gap-2.5 pointer-events-auto"
            style={{
              top: 'calc(var(--safe-top) + 10px)',
              background: 'linear-gradient(135deg, #6b21a8 0%, #3b0764 100%)',
              fontFamily: "'Cairo', sans-serif",
            }}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-black text-[#fef08a] leading-snug">
                {STORY_UNLOCK_CELEBRATION_TEXT}
              </p>
            </div>
            <button
              type="button"
              data-story-unlock-dismiss="true"
              onClick={() => setStoryUnlockBannerVisible(false)}
              className="shrink-0 px-2.5 py-1 rounded-xl bg-[#f59e0b] text-[#281004] text-[11px] font-black cursor-pointer active:scale-95 transition-transform"
            >
              عاش! 🔥
            </button>
          </div>
        )}

        {/* Active Gameplay HUD */}
        {(gameState.phase === 'playing' || gameState.phase === 'paused') && (
          <GameHud
            state={gameState}
            anchors={anchors}
            muted={muted}
            dangerFlashOpacity={dangerFlashOpacity}
            toast={toast}
            customerQuote={customerQuote}
            achievementToast={achievementToast}
            lowFpsWarningVisible={lowFpsWarningVisible}
            landscapeMode={isWideViewport}
            onApplyLowGraphics={handleApplyLowGraphics}
            onIgnoreFpsWarning={handleIgnoreFpsWarning}
            onVoiceBlipTick={handleVoiceBlipTick}
            onVoiceBlipStop={handleVoiceBlipStop}
            onToggleMute={handleToggleMute}
            onPause={() => controllerRef.current?.setPaused(true)}
            onSkipTutorial={() => controllerRef.current?.skipTutorial()}
            onInteract={handleInteract}
            onStirSlot={handleStirSlot}
            onOpenReviews={() => setReviewsOpen(true)}
            onToggleRivalDiscount={handleToggleRivalDiscount}
            onPayTaxCollector={handlePayTaxCollector}
            onTreatTaxCollector={handleTreatTaxCollector}
            onFeedStrayDogs={handleFeedStrayDogs}
            onUseAziza={handleUseAziza}
            onCancelTopping={handleCancelTopping}
          />
        )}

        {/* Pause, End-of-Day Star Summary & Endless Rank Card Modals */}
        <StatusModal
          phase={gameState.phase}
          day={gameState.day}
          endlessMode={gameState.endlessMode}
          cartName={progress.cartName || 'كبدة المعلم'}
          endlessHighScore={progress.endlessHighScore}
          dayEarnings={gameState.dayEarnings}
          targetEarnings={gameState.targetEarnings}
          servedCount={gameState.servedCount}
          muted={muted}
          summary={gameState.summary}
          totalMoney={progress.totalMoney}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setSettingsOpen(true)}
          onResume={() => controllerRef.current?.setPaused(false)}
          onEndEndlessShift={() => controllerRef.current?.finishEndlessShift()}
          onNextOrRetryDay={handleNextOrRetryDay}
          onOpenShop={() => setShopOpen(true)}
          onReturnTitle={() => {
            setDangerFlashOpacity(0);
            controllerRef.current?.returnToTitle(progressRef.current);
          }}
        />

        {/* Day Select / 100-Day Level Map Modal */}
        {daysOpen && (
          <DaySelectModal
            progress={progress}
            onSelectDay={handleSelectDay}
            onClose={() => setDaysOpen(false)}
          />
        )}

        {/* Shop & Upgrades Modal (Venues, Menu & Equipment, Cart Themes) */}
        {shopOpen && (
          <ShopModal
            progress={progress}
            onBuyVenue={handleBuyVenue}
            onBuyItem={handleBuyItem}
            onBuySpecial={handleBuySpecial}
            onBuyOrEquipTheme={handleBuyOrEquipTheme}
            onClose={() => setShopOpen(false)}
          />
        )}

        {/* Achievements Modal */}
        {achievementsOpen && (
          <AchievementsModal
            progress={progress}
            onClaim={handleClaimAchievement}
            onClose={() => setAchievementsOpen(false)}
          />
        )}

        {/* Settings Modal (Cart Name, Orientation, Offline PWA, Audio + Radio, Custom Music, Graphics Quality, Replay Tutorial, Reset) */}
        {settingsOpen && (
          <SettingsModal
            settings={settings}
            cartName={progress.cartName || 'كبدة المعلم'}
            customMusic={customMusic}
            effectiveLandscape={isWideViewport}
            onUpdateCartName={handleUpdateCartName}
            onUpdateSettings={handleUpdateSettings}
            onAddCustomMusicFiles={handleAddCustomMusicFiles}
            onToggleCustomMusicPlay={handleToggleCustomMusicPlay}
            onPlayCustomMusicTrack={handlePlayCustomMusicTrack}
            onNextCustomMusicTrack={handleNextCustomMusicTrack}
            onRemoveCustomMusicTrack={handleRemoveCustomMusicTrack}
            onReplayTutorial={handleReplayTutorial}
            onResetProgress={() => {
              setDangerFlashOpacity(0);
              handleResetProgress();
            }}
            onOpenCredits={() => setCreditsOpen(true)}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {/* Community Credits & Feature Toggles Modal (التحية ✨) */}
        {creditsOpen && (
          <CommunityCreditsModal
            toggles={settings.communityToggles}
            onToggleFeature={handleToggleCommunityFeature}
            onClose={() => setCreditsOpen(false)}
          />
        )}

        {/* Farida: Live Cart Rating & Customer Reviews Popup */}
        {reviewsOpen && (
          <ReviewsPopup
            rating={gameState.cartRating}
            reviews={gameState.reviews}
            onClose={() => setReviewsOpen(false)}
          />
        )}

        {/* Updates & Patch Notes Notification Bell Modal (🔔) */}
        {updatesOpen && (
          <UpdatesModal
            items={updatesFeed}
            loading={updatesLoading}
            isOnline={isOnline}
            onRefresh={() => void handleRefreshUpdates(true)}
            onClose={() => setUpdatesOpen(false)}
          />
        )}

        {/* Cloud Save Conflict Prompt when Cloud progress is newer on Login */}
        {cloudConflict && (
          <CloudConflictModal
            cloudClassic={cloudConflict.classic}
            cloudStory={cloudConflict.story}
            localClassic={progress}
            localStory={loadStorySave()}
            syncing={conflictBusy}
            onChooseCloud={handleChooseCloudSave}
            onKeepLocal={() => void handleKeepLocalSave()}
          />
        )}

        {/* First-Launch Welcome / Login Overlay (Google Sign-In or Offline Guest) */}
        {authReady &&
          !firebaseUser &&
          authMode === null &&
          bootPhase === 'done' &&
          gameState.phase === 'title' &&
          !dayTransition && (
            <WelcomeAuthOverlay
              loading={authBusy}
              errorMessage={authError}
              onGoogleSignIn={() => void handleGoogleSignIn()}
              onPlayAsGuest={handlePlayAsGuest}
            />
          )}

        {/* 3-Step Sliding-Door Day/Endless Loading Transition */}
        {dayTransition && (
          <DayTransitionOverlay
            key={dayTransition.id}
            phase={dayTransition.phase}
            subtitle={dayTransition.subtitle}
            loadingLabel={dayTransition.loadingLabel}
          />
        )}

        {/* Initial App Boot Fake Loading Screen before Main Menu */}
        {bootPhase !== 'done' && (
          <BootLoadingOverlay progress={bootProgress} fading={bootPhase === 'fading'} />
        )}

        {/* Non-intrusive Offline Connectivity Status Indicator */}
        <OfflineBanner />
      </div>
    </div>
  );
}
