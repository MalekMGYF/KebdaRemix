import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  BellOff,
  Check,
  ChevronRight,
  CreditCard,
  MapPin,
  MessageCircle,
  Music,
  Navigation,
  Pause,
  Phone,
  PhoneCall,
  PhoneOff,
  Play,
  Send,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Star,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { CITY_LANDMARKS } from './CityBuilder';
import { MEAT_META } from './liveCookingLogic';
import { STORY_MUSIC_TRACKS, StoryMusicState, StoryMusicTrackId } from './StoryAudio';
import {
  BREAD_SACK_AMOUNT,
  EXPRESS_DELIVERY_FEE,
  EXTRAS_CRATE_AMOUNT,
  getExpressDeliveryCost,
  MEAT_CRATE_AMOUNT,
  MEAT_CRATE_BASE_PRICE,
} from './storyLifeSim';
import { DREAM_VILLA_GOAL_CASH } from './storySave';
import {
  GpsTargetPin,
  PhoneAppId,
  PhoneChatMessage,
  PhoneChatQuickReply,
  PhoneContactId,
  PhoneWallpaperId,
  StockCrateKind,
  StorySaveData,
  StorySpeakerId,
} from './storyTypes';
import { computeStoryPhoneLayout } from './storyPhoneLayout';

export interface ExpressDeliveryState {
  active: boolean;
  crateType: StockCrateKind;
  remainingSec: number;
  boxReady: boolean;
}

export interface IncomingMilestoneCall {
  id: string;
  contactId: PhoneContactId;
  callerName: string;
  callerAvatar: string;
  speakerId: StorySpeakerId;
  lines: string[];
  rewardCash?: number;
}

export type PhoneFastTravelDest = 'central' | 'shops' | 'home' | 'corniche';

export interface StoryPhoneProps {
  save: StorySaveData;
  timeFormatted: string;
  playerPos: { x: number; z: number };
  initialApp?: PhoneAppId;
  incomingCall: IncomingMilestoneCall | null;
  musicState: StoryMusicState;
  isRotated90?: boolean;
  stageWidth?: number;
  stageHeight?: number;
  onPlayClick: () => void;
  onPlayBlip: (speakerId: StorySpeakerId, charIdx: number) => void;
  onStopBlip: () => void;
  onAnswerIncomingCall: () => void;
  onDeclineIncomingCall: () => void;
  onFinishIncomingCall: (call: IncomingMilestoneCall) => void;
  onSendChatReply: (
    contactId: PhoneContactId,
    reply: PhoneChatQuickReply,
    npcReplyText: string,
  ) => void;
  onMarkChatRead: (contactId: PhoneContactId) => void;
  onAcceptContract: (contractId: string) => void;
  onDeclineContract: (contractId: string) => void;
  onSetGpsTarget: (pin: GpsTargetPin | null) => void;
  onFastTravelTukTuk: (dest: PhoneFastTravelDest) => void;
  onEmergencyButcherDelivery: () => void;
  expressDelivery: ExpressDeliveryState | null;
  onOrderExpressDelivery: (crateType: StockCrateKind) => void;
  onSelectMusicTrack: (trackId: StoryMusicTrackId) => void;
  onToggleMusicPlay: () => void;
  onNextMusicTrack: () => void;
  onPrevMusicTrack: () => void;
  onSetMusicVolume: (vol: number) => void;
  onChangeWallpaper: (wp: PhoneWallpaperId) => void;
  onToggleSilentMode: () => void;
  onClose: () => void;
}

const WALLPAPER_STYLES: Record<
  PhoneWallpaperId,
  { label: string; bg: string; swatch: string }
> = {
  cairo_night: {
    label: 'ليل القاهرة 🌙',
    bg: 'linear-gradient(165deg, #0b132b 0%, #1c2541 48%, #2a183b 100%)',
    swatch: '#1c2541',
  },
  sunset_nile: {
    label: 'غروب النيل 🌅',
    bg: 'linear-gradient(165deg, #3b1708 0%, #7c2d12 45%, #d97706 100%)',
    swatch: '#c2410c',
  },
  obsidian_gold: {
    label: 'فخامة الذهب ✨',
    bg: 'linear-gradient(165deg, #111111 0%, #271d0f 52%, #6b4712 100%)',
    swatch: '#b45309',
  },
  emerald_glass: {
    label: 'زمرد الحارة 🌿',
    bg: 'linear-gradient(165deg, #052e16 0%, #14532d 50%, #0f766e 100%)',
    swatch: '#15803d',
  },
};

const CONTACT_META: Record<
  PhoneContactId,
  {
    name: string;
    role: string;
    avatar: string;
    speakerId: StorySpeakerId;
    accent: string;
  }
> = {
  uncle_ahmed: {
    name: 'عم أحمد',
    role: 'معلم الكبدة',
    avatar: '👴',
    speakerId: 'uncle_ahmed',
    accent: '#f59e0b',
  },
  butcher: {
    name: 'المعلم الجزار',
    role: 'جزارة المعلم',
    avatar: '🥩',
    speakerId: 'landlord',
    accent: '#ef4444',
  },
  benefactor: {
    name: 'أستاذ كريم',
    role: 'فاعل الخير',
    avatar: '🤝',
    speakerId: 'benefactor',
    accent: '#38bdf8',
  },
  landlord: {
    name: 'الحاج حنفي',
    role: 'صاحب البيت القديم',
    avatar: '😠',
    speakerId: 'landlord',
    accent: '#a855f7',
  },
  salma: {
    name: 'سلمى 💛',
    role: 'شريكة الحلم',
    avatar: '👩',
    speakerId: 'salma',
    accent: '#ec4899',
  },
};

function getQuickRepliesForContact(
  contactId: PhoneContactId,
  save: StorySaveData,
): { reply: PhoneChatQuickReply; npcAnswer: string }[] {
  if (contactId === 'butcher') {
    const discountActive = save.butcherChatDiscountDay === save.day;
    const ans1 = discountActive
      ? `تحت أمرك يا ${save.playerName}! الخصم -25% شغال طول النهارده في الجزارة.`
      : `عشان خاطرك يا ${save.playerName}! عملتلك خصم خاص -25% على قفص الكبدة النهارده (${Math.round(MEAT_CRATE_BASE_PRICE * 0.75)} ج.م بس)! تعالى الجزارة 🥩🔥`;
    const ans2 = 'طازة ولسه واصلة الفجر! الكبدة الإسكندراني والسجق البلدي مستنيينك.';
    return [
      {
        reply: {
          id: `butcher_disc_d${save.day}`,
          label: discountActive ? 'متشكر يا معلم على الخصم 🙌' : 'احجزلي خصم 25% يا معلم 🥩',
          replyText: discountActive ? 'متشكر يا معلم على الخصم 🙌' : 'يا معلم ابعتلي خصم خامات 25% النهارده 🥩',
          npcResponse: ans1,
          effect: discountActive ? undefined : 'butcher_discount_25',
        },
        npcAnswer: ans1,
      },
      {
        reply: {
          id: `butcher_fresh_d${save.day}`,
          label: 'الكبدة النهارده طازة؟',
          replyText: 'الكبدة النهارده طازة يا معلم؟',
          npcResponse: ans2,
        },
        npcAnswer: ans2,
      },
    ];
  }
  if (contactId === 'uncle_ahmed') {
    const ans1 = `ربنا يرزقك ويفتحها في وشك يا ${save.playerName}! شد حيلك وقلّب الكبدة على الصاج عشان تطلع نار 🔥 (+15% طاقة)`;
    const ans2 = 'خلّي الطاولة دايماً نضيفة بالفوطة، والطاسة الواحدة بتعملك 4 ساندوتشات مظبوطين!';
    return [
      {
        reply: {
          id: `uncle_morale_d${save.day}`,
          label: 'ادعيلي يا عم أحمد النهارده 🤲',
          replyText: 'ادعيلي يا عم أحمد النهارده 🤲',
          npcResponse: ans1,
          effect: 'uncle_morale_boost',
        },
        npcAnswer: ans1,
      },
      {
        reply: {
          id: `uncle_tip_d${save.day}`,
          label: 'إيه سر الصنعة في الشغل؟',
          replyText: 'إيه سر الصنعة في الشغل يا عم أحمد؟',
          npcResponse: ans2,
        },
        npcAnswer: ans2,
      },
    ];
  }
  if (contactId === 'benefactor') {
    const ans1 = `الحمد لله يا ${save.playerName}! فخور بيك وبشغلك.. بعتلك 50 ج.م على المحفظة تشجيع بسيط 💛`;
    return [
      {
        reply: {
          id: `karim_tip_d${save.day}`,
          label: 'طمني عليك يا أستاذ كريم ☀️',
          replyText: 'طمني عليك يا أستاذ كريم، الشغل ماشي تمام الحمد لله ☀️',
          npcResponse: ans1,
          effect: 'karim_tip_bonus',
        },
        npcAnswer: ans1,
      },
    ];
  }
  if (contactId === 'salma') {
    const ans1 = `ربنا يقويك يا ${save.playerName}! أنا واثقة إننا هنحقق حلم الفيلا قريب أوي 🏡✨ (+20% طاقة)`;
    return [
      {
        reply: {
          id: `salma_boost_d${save.day}`,
          label: 'وحشتيني يا سلمى، شغال على حلمنا 💛',
          replyText: 'وحشتيني يا سلمى، شغال على حلمنا بكل طاقتي 💛',
          npcResponse: ans1,
          effect: 'salma_energy',
        },
        npcAnswer: ans1,
      },
    ];
  }
  const landlordAns = 'يا عم انت بقيت مشهور في الحارة دلوقتي! بس لو جيت أكل كبدة عندك هتحاسبني بنص التمن 😂';
  return [
    {
      reply: {
        id: `landlord_banter_d${save.day}`,
        label: 'فاكر الشقة يا حاج حنفي؟ 😅',
        replyText: 'فاكر الشقة يا حاج حنفي؟ 😅',
        npcResponse: landlordAns,
        effect: 'landlord_spark',
      },
      npcAnswer: landlordAns,
    },
  ];
}

function getCityGpsPins(save: StorySaveData): GpsTargetPin[] {
  const homePin =
    save.housingTier >= 3
      ? { id: 'gps_home', label: 'فيلا بيت الأحلام 🏡', x: CITY_LANDMARKS.dreamVilla.x, z: CITY_LANDMARKS.dreamVilla.z + 6 }
      : save.housingTier === 2
        ? { id: 'gps_home', label: 'شقتك الشعبية 🏠', x: CITY_LANDMARKS.apartmentDoor.x, z: CITY_LANDMARKS.apartmentDoor.z }
        : save.housingTier === 1
          ? { id: 'gps_home', label: 'أوضة السطوح 🛏️', x: CITY_LANDMARKS.rooftopDoor.x, z: CITY_LANDMARKS.rooftopDoor.z }
          : { id: 'gps_home', label: 'حارة البداية 🛏️', x: CITY_LANDMARKS.cardboardBed.x, z: CITY_LANDMARKS.cardboardBed.z };

  const workPin =
    save.businessTier >= 3
      ? { id: 'gps_work', label: 'مطعمك الحديث 🏢', x: CITY_LANDMARKS.tier3Restaurant.x, z: CITY_LANDMARKS.tier3Restaurant.z + 4 }
      : save.businessTier >= 1
        ? { id: 'gps_work', label: 'مشروعك في شارع السوق 🔥', x: CITY_LANDMARKS.playerBusinessPlot.x, z: CITY_LANDMARKS.playerBusinessPlot.z - 1.0 }
        : { id: 'gps_work', label: 'عربية عم أحمد 🛒', x: CITY_LANDMARKS.uncleAhmedCart.x, z: CITY_LANDMARKS.uncleAhmedCart.z - 1.0 };

  return [
    workPin,
    { id: 'gps_butcher', label: 'جزارة المعلم 🥩', x: CITY_LANDMARKS.butcherShop.x, z: CITY_LANDMARKS.butcherShop.z },
    { id: 'gps_equip', label: 'محل المعدات 🔧', x: CITY_LANDMARKS.equipmentShop.x, z: CITY_LANDMARKS.equipmentShop.z },
    { id: 'gps_broker', label: 'مكتب السمسار 🏠', x: CITY_LANDMARKS.brokerShop.x, z: CITY_LANDMARKS.brokerShop.z },
    homePin,
    { id: 'gps_villa', label: 'حي الكورنيش والفيلا 🌴', x: CITY_LANDMARKS.dreamVilla.x, z: CITY_LANDMARKS.dreamVilla.z + 8 },
  ];
}

export const StoryPhone: React.FC<StoryPhoneProps> = ({
  save,
  timeFormatted,
  playerPos,
  initialApp = 'home',
  incomingCall,
  musicState,
  isRotated90 = false,
  stageWidth,
  stageHeight,
  onPlayClick,
  onPlayBlip,
  onStopBlip,
  onAnswerIncomingCall,
  onDeclineIncomingCall,
  onFinishIncomingCall,
  onSendChatReply,
  onMarkChatRead,
  onAcceptContract,
  onDeclineContract,
  onSetGpsTarget,
  onFastTravelTukTuk,
  onEmergencyButcherDelivery,
  expressDelivery,
  onOrderExpressDelivery,
  onSelectMusicTrack,
  onToggleMusicPlay,
  onNextMusicTrack,
  onPrevMusicTrack,
  onSetMusicVolume,
  onChangeWallpaper,
  onToggleSilentMode,
  onClose,
}) => {
  const [activeApp, setActiveApp] = useState<PhoneAppId>(incomingCall ? 'calls' : initialApp);
  const [openChatContact, setOpenChatContact] = useState<PhoneContactId | null>(null);
  const [typingContact, setTypingContact] = useState<PhoneContactId | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string>('gps_butcher');
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 844,
    height: typeof window !== 'undefined' ? window.innerHeight : 390,
  }));
  const [activeCall, setActiveCall] = useState<{
    callerName: string;
    callerAvatar: string;
    speakerId: StorySpeakerId;
    lines: string[];
    lineIdx: number;
    seconds: number;
    milestoneCall?: IncomingMilestoneCall;
  } | null>(null);
  const [callAnswered, setCallAnswered] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const onPlayBlipRef = useRef(onPlayBlip);
  const onStopBlipRef = useRef(onStopBlip);
  const onSendChatReplyRef = useRef(onSendChatReply);
  onPlayBlipRef.current = onPlayBlip;
  onStopBlipRef.current = onStopBlip;
  onSendChatReplyRef.current = onSendChatReply;

  useEffect(() => {
    const updateViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const phoneLayout = useMemo(
    () =>
      computeStoryPhoneLayout({
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        isRotated90,
        stageWidth,
        stageHeight,
      }),
    [viewport.width, viewport.height, isRotated90, stageWidth, stageHeight],
  );
  const scrollTouchAction = isRotated90 ? 'pan-x pan-y' : 'pan-y';

  useEffect(() => {
    setActiveApp(incomingCall ? 'calls' : initialApp);
    if (!incomingCall) {
      setCallAnswered(false);
    }
  }, [initialApp, incomingCall]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      onStopBlipRef.current();
    };
  }, []);

  // Active call duration counter & Voice Blip cadence
  const activeCallSpeakerId = activeCall?.speakerId ?? null;
  const activeCallLineIdx = activeCall?.lineIdx ?? -1;
  const activeCallName = activeCall?.callerName ?? '';
  useEffect(() => {
    if (!activeCallSpeakerId) {
      onStopBlipRef.current();
      return;
    }
    const secId = window.setInterval(() => {
      setActiveCall((prev) => (prev ? { ...prev, seconds: prev.seconds + 1 } : null));
    }, 1000);

    let blipTick = 0;
    const blipId = window.setInterval(() => {
      if (blipTick < 10) {
        onPlayBlipRef.current(activeCallSpeakerId, blipTick);
        blipTick += 1;
      }
    }, 110);

    return () => {
      window.clearInterval(secId);
      window.clearInterval(blipId);
      onStopBlipRef.current();
    };
  }, [activeCallLineIdx, activeCallName, activeCallSpeakerId]);

  const activeThreadForScroll = openChatContact ? save.phoneChats[openChatContact] ?? null : null;
  const activeChatMessageCount = activeThreadForScroll?.messages.length ?? 0;
  const activeChatLastMsgId =
    activeThreadForScroll && activeChatMessageCount > 0
      ? activeThreadForScroll.messages[activeChatMessageCount - 1].id
      : '';

  // Auto-scroll ONLY the WhatsApp messages container when thread opens, new message arrives, or typing starts
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const rafId = window.requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [openChatContact, activeChatMessageCount, activeChatLastMsgId, typingContact]);

  const unreadChatsCount = useMemo(
    () => Object.values(save.phoneChats).reduce((acc, t) => acc + t.unreadCount, 0),
    [save.phoneChats],
  );
  const availableOrdersCount = useMemo(
    () => save.dailyContracts.filter((c) => !c.completed && !c.accepted && !c.declined).length,
    [save.dailyContracts],
  );

  const wallpaper = WALLPAPER_STYLES[save.phoneWallpaper] ?? WALLPAPER_STYLES.cairo_night;
  const gpsPins = useMemo(() => getCityGpsPins(save), [save]);
  const selectedPin = gpsPins.find((p) => p.id === selectedPinId) ?? gpsPins[0];
  const currentTrackMeta =
    STORY_MUSIC_TRACKS.find((t) => t.id === musicState.trackId) ?? STORY_MUSIC_TRACKS[0];

  const openApp = (app: PhoneAppId) => {
    onPlayClick();
    setActiveApp(app);
    if (app !== 'whatsapp') setOpenChatContact(null);
  };

  const handleTapContact = (contactId: PhoneContactId) => {
    onPlayClick();
    setOpenChatContact(contactId);
    onMarkChatRead(contactId);
  };

  const handleQuickReply = (
    contactId: PhoneContactId,
    reply: PhoneChatQuickReply,
    npcAnswer: string,
  ) => {
    if (typingContact === contactId) return;
    onPlayClick();
    setTypingContact(contactId);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      typingTimerRef.current = null;
      setTypingContact(null);
      onSendChatReplyRef.current(contactId, reply, npcAnswer);
    }, 1050);
  };

  const startManualCall = (contactId: PhoneContactId) => {
    onPlayClick();
    const meta = CONTACT_META[contactId];
    const lines =
      contactId === 'butcher'
        ? [
            `أيوة يا ${save.playerName}! لو خاماتك قربت تخلص أقدر أبعتلك توصيل فوري لحد العربية (+10 لحمة و +10 عيش بـ 110 ج.م).`,
            'دوس على زر التوصيل الفوري تحت أو شرفني في الجزارة!',
          ]
        : contactId === 'uncle_ahmed'
          ? [
              `أهلاً يا ${save.playerName} يا بطل! أهم حاجة في الشغل إنك تقلّب الكبدة كل شوية عشان تفضل سخنة وطازة.`,
              'وطاسة واحدة بتكفي 4 ساندوتشات كاملين.. ربنا يرزقك!',
            ]
          : [
              `إزيك يا ${save.playerName}! شايفك شغال بجد واجتهاد في الميدان.`,
              'كمّل طريقك لحد المطعم الكبير وبيت الأحلام.. كلنا في ضهرك!',
            ];
    setActiveCall({
      callerName: meta.name,
      callerAvatar: meta.avatar,
      speakerId: meta.speakerId,
      lines,
      lineIdx: 0,
      seconds: 0,
    });
  };

  const handleAnswerIncoming = () => {
    if (!incomingCall) return;
    onPlayClick();
    onAnswerIncomingCall();
    setCallAnswered(true);
    setActiveCall({
      callerName: incomingCall.callerName,
      callerAvatar: incomingCall.callerAvatar,
      speakerId: incomingCall.speakerId,
      lines: incomingCall.lines,
      lineIdx: 0,
      seconds: 0,
      milestoneCall: incomingCall,
    });
  };

  const handleEndCall = () => {
    onPlayClick();
    onStopBlip();
    if (activeCall?.milestoneCall) {
      onFinishIncomingCall(activeCall.milestoneCall);
    }
    setActiveCall(null);
    setCallAnswered(false);
  };

  const formatCallSec = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const batteryPct = Math.max(22, Math.min(99, Math.round(98 - (save.timeOfDayHours - 8) * 3.8)));

  const visibleThreads = useMemo(() => {
    const list = Object.values(save.phoneChats).filter(
      (t) => t.contactId !== 'salma' || save.chapter >= 5 || save.chapter5CutsceneDone,
    );
    return list;
  }, [save.phoneChats, save.chapter, save.chapter5CutsceneDone]);

  const activeThread = openChatContact ? save.phoneChats[openChatContact] ?? null : null;

  return (
    <div
      data-story-phone-modal="true"
      data-story-hud-control="true"
      data-modal-root="true"
      data-phone-orientation={phoneLayout.isLandscape ? 'landscape' : 'portrait'}
      dir="rtl"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="absolute z-50 select-none flex flex-col overflow-hidden animate-phone-slide"
      style={{
        bottom: `${phoneLayout.bottomOffsetPx}px`,
        right: `${phoneLayout.rightOffsetPx}px`,
        width: `${phoneLayout.widthPx}px`,
        height: `${phoneLayout.heightPx}px`,
        maxHeight: `${phoneLayout.maxHeightPx}px`,
        maxWidth: 'calc(100% - 16px)',
        overflow: 'hidden',
        fontFamily: "'Cairo', sans-serif",
      }}
    >
      {/* Realistic Dark Metallic Titanium Hardware Bezel (Strict bounded size + overflow:hidden, NO backdrop-blur!) */}
      <div
        className="relative w-full h-full overflow-hidden rounded-[30px] p-[6px] shadow-[0_24px_60px_rgba(0,0,0,0.88)] flex flex-col"
        style={{
          background:
            'linear-gradient(145deg, #525866 0%, #1e222b 35%, #373d4a 70%, #14171f 100%)',
        }}
      >
        {/* Physical Side Power & Volume Buttons (tucked flush inside bounded shell) */}
        <div className="absolute left-0 top-20 w-[2px] h-7 rounded-r bg-[#64748b] pointer-events-none" />
        <div className="absolute left-0 top-32 w-[2px] h-9 rounded-r bg-[#64748b] pointer-events-none" />
        <div className="absolute right-0 top-24 w-[2px] h-10 rounded-l bg-[#64748b] pointer-events-none" />

        {/* Inner Glass Display */}
        <div
          className="relative w-full h-full min-h-0 rounded-[24px] overflow-hidden flex flex-col border border-white/15"
          style={{ background: wallpaper.bg }}
        >
          {/* Top Status Bar + Dynamic Island */}
          <div className="relative flex items-center justify-between px-3.5 pt-1.5 pb-1 text-[10px] font-black text-white/95 shrink-0">
            <span className="tabular-nums">{timeFormatted}</span>

            {/* Dynamic Island */}
            <div className="absolute left-1/2 -translate-x-1/2 top-1 w-[72px] h-[16px] rounded-full bg-black flex items-center justify-between px-2 border border-white/10">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  musicState.playing ? 'bg-[#4ade80] animate-pulse' : 'bg-[#1e293b]'
                }`}
              />
              <span className="w-2 h-2 rounded-full bg-[#0f172a] border border-[#334155]" />
            </div>

            <div className="flex items-center gap-1">
              {save.phoneSilentMode && <BellOff className="w-3 h-3 text-[#fbbf24]" />}
              <span className="text-[9px] font-black tracking-tight">5G</span>
              <Wifi className="w-3 h-3" />
              <span className="tabular-nums">{batteryPct}%</span>
              <BatteryCharging className="w-3 h-3 text-[#4ade80]" />
            </div>
          </div>

          {/* Pocket / Close Corner Pill */}
          <div className="flex items-center justify-between px-3 pb-1 shrink-0">
            {activeApp !== 'home' && !incomingCall && !activeCall ? (
              <button
                type="button"
                data-phone-back="true"
                onClick={() => {
                  onPlayClick();
                  if (activeApp === 'whatsapp' && openChatContact) {
                    setOpenChatContact(null);
                  } else {
                    setActiveApp('home');
                  }
                }}
                className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-black/45 text-white text-[10px] font-black cursor-pointer active:scale-95"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                رجوع
              </button>
            ) : (
              <span className="text-[10px] font-bold text-white/75 truncate">موبايل {save.playerName}</span>
            )}
            <button
              type="button"
              data-phone-close="true"
              aria-label="حط الموبايل في جيبك"
              onClick={() => {
                onPlayClick();
                onStopBlip();
                onClose();
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 border border-white/15 text-white/90 text-[10px] font-black cursor-pointer active:scale-95 shrink-0"
            >
              <span>اقفل</span>
              <X className="w-3 h-3" />
            </button>
          </div>

          {/* ==================== INCOMING RINGING CALL OVERLAY ==================== */}
          {incomingCall && !callAnswered ? (
            <div
              data-phone-incoming-call="true"
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll flex flex-col items-center justify-between px-4 text-center ${
                phoneLayout.compact ? 'py-2.5' : 'py-5'
              }`}
              style={{
                background: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 55%, #090d16 100%)',
                touchAction: scrollTouchAction,
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-[#4ade80] animate-pulse">
                  مكالمة واردة... 📞
                </div>
                <div className="text-xl font-black text-white">{incomingCall.callerName}</div>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="w-24 h-24 rounded-full bg-[#4ade80]/20 animate-ping absolute" />
                <div className="relative w-20 h-20 rounded-full bg-[#1e293b] border-2 border-[#4ade80] flex items-center justify-center text-4xl shadow-lg">
                  {incomingCall.callerAvatar}
                </div>
              </div>

              <div className="w-full flex items-center justify-around">
                <button
                  type="button"
                  data-phone-answer-call="true"
                  onClick={handleAnswerIncoming}
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-95"
                >
                  <div className="w-14 h-14 rounded-full bg-[#22c55e] text-white flex items-center justify-center shadow-[0_0_20px_rgba(34,197,94,0.65)]">
                    <Phone className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-black text-[#86efac]">رد 🟢</span>
                </button>
                <button
                  type="button"
                  data-phone-decline-call="true"
                  onClick={() => {
                    onPlayClick();
                    onDeclineIncomingCall();
                  }}
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-95"
                >
                  <div className="w-14 h-14 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.65)]">
                    <PhoneOff className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-black text-[#fca5a5]">اقفل 🔴</span>
                </button>
              </div>
            </div>
          ) : activeCall ? (
            /* ==================== ACTIVE CALL SCREEN ==================== */
            <div
              data-phone-active-call="true"
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll flex flex-col items-center justify-between px-3.5 text-center ${
                phoneLayout.compact ? 'py-2 gap-1.5' : 'py-4'
              }`}
              style={{
                background: 'linear-gradient(180deg, #0c1f1a 0%, #0f172a 65%, #090d16 100%)',
                touchAction: scrollTouchAction,
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <div>
                <div className="text-[11px] font-black text-[#4ade80] tabular-nums">
                  متصل • {formatCallSec(activeCall.seconds)}
                </div>
                <div className="text-lg font-black text-white mt-0.5">{activeCall.callerName}</div>
              </div>

              <div className="w-16 h-16 rounded-full bg-[#14532d] border-2 border-[#4ade80] flex items-center justify-center text-3xl shadow-lg">
                {activeCall.callerAvatar}
              </div>

              {/* Live Spoken Subtitle Bubble */}
              <div className="w-full rounded-2xl bg-[#111827] border border-[#334155] p-3 text-right">
                <p className="text-xs font-bold text-[#f8fafc] leading-relaxed">
                  {activeCall.lines[activeCall.lineIdx]}
                </p>
                {activeCall.lineIdx < activeCall.lines.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      setActiveCall((prev) =>
                        prev ? { ...prev, lineIdx: prev.lineIdx + 1 } : null,
                      );
                    }}
                    className="mt-2 w-full py-1.5 rounded-xl bg-[#2563eb] text-white text-[11px] font-black cursor-pointer"
                  >
                    كمّل المكالمة ◀
                  </button>
                )}
              </div>

              {/* Extra Butcher Delivery Action inside Butcher Call */}
              {activeCall.callerName === CONTACT_META.butcher.name && (
                <button
                  type="button"
                  data-phone-butcher-delivery="true"
                  disabled={save.cash < 110}
                  onClick={() => {
                    onPlayClick();
                    onEmergencyButcherDelivery();
                  }}
                  className={`w-full py-2 rounded-xl text-[11px] font-black border cursor-pointer ${
                    save.cash >= 110
                      ? 'bg-[#f59e0b] text-[#1f0d04] border-[#fef08a]'
                      : 'bg-[#1f2937] text-[#94a3b8] border-[#334155] cursor-not-allowed'
                  }`}
                >
                  توصيل طوارئ (+10 لحمة و +10 عيش • 110 ج.م) 🛵
                </button>
              )}

              <button
                type="button"
                data-phone-hangup="true"
                onClick={handleEndCall}
                className="w-14 h-14 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-[0_0_18px_rgba(239,68,68,0.65)] cursor-pointer active:scale-95"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          ) : activeApp === 'home' ? (
            /* ==================== HOME SCREEN ==================== */
            <div
              data-phone-screen="home"
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll flex flex-col justify-between px-3 pt-1 ${
                phoneLayout.compact ? 'pb-1.5' : 'pb-2.5'
              }`}
              style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
            >
              {/* Top Clock & Cash Widget */}
              <div
                className={`rounded-2xl bg-black/45 border border-white/15 px-3 flex items-center justify-between shrink-0 ${
                  phoneLayout.compact ? 'py-1.5' : 'py-2.5'
                }`}
              >
                <div>
                  <div
                    className={`font-black text-white leading-none tabular-nums ${
                      phoneLayout.compact ? 'text-base' : 'text-lg'
                    }`}
                  >
                    {timeFormatted}
                  </div>
                  <div className="text-[10px] font-bold text-[#fde68a] mt-0.5">
                    يوم {save.day} • الفصل {save.chapter}
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-xs font-black text-[#4ade80] tabular-nums">
                    {save.cash.toLocaleString('en-US')} ج.م
                  </div>
                  <div className="text-[10px] font-bold text-[#fde047] flex items-center justify-end gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-[#fde047]" />
                    {save.starRating.toFixed(1)}
                  </div>
                </div>
              </div>

              {/* 3x2 Colorful Arabic App Icons Grid */}
              <div
                className={`grid grid-cols-3 gap-x-2 my-auto ${
                  phoneLayout.compact ? 'gap-y-1.5 py-1' : 'gap-y-3.5 py-2'
                }`}
              >
                {[
                  {
                    id: 'whatsapp' as PhoneAppId,
                    label: 'واتس الحارة',
                    bg: 'linear-gradient(145deg, #22c55e, #15803d)',
                    icon: <MessageCircle className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: unreadChatsCount,
                  },
                  {
                    id: 'calls' as PhoneAppId,
                    label: 'الهاتف',
                    bg: 'linear-gradient(145deg, #10b981, #047857)',
                    icon: <PhoneCall className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: 0,
                  },
                  {
                    id: 'orders' as PhoneAppId,
                    label: 'طلبات الحارة',
                    bg: 'linear-gradient(145deg, #fb923c, #c2410c)',
                    icon: <ShoppingBag className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: availableOrdersCount,
                  },
                  {
                    id: 'gps' as PhoneAppId,
                    label: 'خريطة GPS',
                    bg: 'linear-gradient(145deg, #38bdf8, #0369a1)',
                    icon: <MapPin className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: save.activeGpsTarget ? 1 : 0,
                  },
                  {
                    id: 'music' as PhoneAppId,
                    label: 'مزيكا الحارة',
                    bg: 'linear-gradient(145deg, #c084fc, #7e22ce)',
                    icon: <Music className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: 0,
                    liveDot: musicState.playing,
                  },
                  {
                    id: 'wallet' as PhoneAppId,
                    label: 'محفظتي',
                    bg: 'linear-gradient(145deg, #fbbf24, #b45309)',
                    icon: <CreditCard className={phoneLayout.compact ? 'w-5 h-5 text-white' : 'w-6 h-6 text-white'} />,
                    badge: 0,
                  },
                ].map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    data-phone-app-icon={app.id}
                    onClick={() => openApp(app.id)}
                    className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-92 transition-transform"
                  >
                    <div
                      className={`relative rounded-[14px] flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45)] border border-white/25 ${
                        phoneLayout.compact ? 'w-10 h-10' : 'w-12 h-12'
                      }`}
                      style={{ background: app.bg }}
                    >
                      {app.icon}
                      {app.badge > 0 && (
                        <span className="absolute -top-1.5 -left-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#ef4444] text-white text-[9.5px] font-black flex items-center justify-center border border-white">
                          {app.badge}
                        </span>
                      )}
                      {app.liveDot && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#4ade80] border border-white animate-pulse" />
                      )}
                    </div>
                    <span className="text-[9.5px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      {app.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Active GPS or Music Mini Banner */}
              {(save.activeGpsTarget || musicState.playing) && (
                <div className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-[10px] font-bold text-[#fde68a] flex items-center justify-between gap-2">
                  <span className="truncate">
                    {save.activeGpsTarget
                      ? `📍 GPS: ${save.activeGpsTarget.label}`
                      : `🎵 ${currentTrackMeta.title}`}
                  </span>
                  {musicState.playing && (
                    <button
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        onToggleMusicPlay();
                      }}
                      className="text-white cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Bottom Translucent Glass Dock */}
              <div className="rounded-2xl bg-black/45 border border-white/15 px-3 py-1 flex items-center justify-around shrink-0">
                <button
                  type="button"
                  onClick={() => openApp('calls')}
                  className="w-8 h-8 rounded-xl bg-[#10b981] text-white flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openApp('whatsapp')}
                  className="w-8 h-8 rounded-xl bg-[#22c55e] text-white flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openApp('gps')}
                  className="w-8 h-8 rounded-xl bg-[#0ea5e9] text-white flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <Navigation className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openApp('music')}
                  className="w-8 h-8 rounded-xl bg-[#a855f7] text-white flex items-center justify-center cursor-pointer active:scale-90"
                >
                  <Music className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : activeApp === 'whatsapp' ? (
            /* ==================== APP 1: واتس الحارة (TWO-WAY CHAT) ==================== */
            <div data-phone-screen="whatsapp" className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#0b141a]">
              {!activeThread ? (
                <>
                  <div className="px-3 py-2 bg-[#1f2c34] border-b border-white/10 flex items-center justify-between shrink-0">
                    <span className="text-sm font-black text-[#25d366]">واتس الحارة 💬</span>
                    <span className="text-[10px] font-bold text-[#94a3b8]">محادثات مباشرة</span>
                  </div>
                  <div
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll divide-y divide-white/5"
                    style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
                  >
                    {visibleThreads.map((thread) => {
                      const meta = CONTACT_META[thread.contactId];
                      const lastMsg = thread.messages[thread.messages.length - 1];
                      return (
                        <button
                          key={thread.contactId}
                          type="button"
                          data-whatsapp-contact={thread.contactId}
                          onClick={() => handleTapContact(thread.contactId)}
                          className="w-full px-3 py-2.5 flex items-center gap-2.5 text-right hover:bg-white/5 cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-full bg-[#1f2c34] border border-white/15 flex items-center justify-center text-xl shrink-0">
                            {meta.avatar}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black text-white truncate">
                                {meta.name}
                              </span>
                              <span className="text-[9px] font-bold text-[#8696a0] shrink-0">
                                {lastMsg?.timeLabel ?? ''}
                              </span>
                            </div>
                            <p className="text-[10.5px] font-medium text-[#aebac1] truncate mt-0.5">
                              {lastMsg?.text ?? meta.role}
                            </p>
                          </div>
                          {thread.unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#25d366] text-[#0b141a] text-[10px] font-black flex items-center justify-center shrink-0">
                              {thread.unreadCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Open Conversation Thread */
                <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#1f2c34] border-b border-white/10 flex items-center gap-2 shrink-0">
                    <span className="text-lg shrink-0">{CONTACT_META[activeThread.contactId].avatar}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">
                        {CONTACT_META[activeThread.contactId].name}
                      </div>
                      <div className="text-[9.5px] font-bold text-[#25d366]">
                        {typingContact === activeThread.contactId ? 'جاري الكتابة...' : 'متصل الآن'}
                      </div>
                    </div>
                  </div>

                  <div
                    ref={chatScrollRef}
                    data-phone-chat-scroll="true"
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onWheel={(e) => e.stopPropagation()}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-2.5 space-y-2"
                    style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
                  >
                    {activeThread.messages.map((m: PhoneChatMessage) => {
                      const isPlayer = m.from === 'player';
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isPlayer ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-2.5 py-1.5 text-[11px] font-bold leading-snug ${
                              isPlayer
                                ? 'bg-[#005c4b] text-[#e9edef] rounded-tr-sm'
                                : 'bg-[#202c33] text-[#e9edef] rounded-tl-sm'
                            }`}
                          >
                            <p>{m.text}</p>
                            <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-[#8696a0]">
                              <span>{m.timeLabel}</span>
                              {isPlayer && <span className="text-[#53bdeb] font-black">✓✓</span>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {typingContact === activeThread.contactId && (
                      <div className="flex justify-end">
                        <div className="rounded-2xl px-3 py-1.5 bg-[#202c33] text-[#25d366] text-[10.5px] font-black animate-pulse">
                          جاري الكتابة...
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tappable Quick-Reply Chips */}
                  <div
                    className={`bg-[#1f2c34] border-t border-white/10 shrink-0 ${
                      phoneLayout.compact ? 'p-1.5 space-y-1' : 'p-2 space-y-1.5'
                    }`}
                  >
                    {getQuickRepliesForContact(activeThread.contactId, save).map((item) => (
                      <button
                        key={item.reply.id}
                        type="button"
                        data-whatsapp-quick-reply={item.reply.id}
                        disabled={typingContact === activeThread.contactId}
                        onClick={() =>
                          handleQuickReply(activeThread.contactId, item.reply, item.npcAnswer)
                        }
                        className={`w-full px-2.5 rounded-xl bg-[#005c4b] hover:bg-[#02735e] text-white text-[10.5px] font-black flex items-center justify-between gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50 ${
                          phoneLayout.compact ? 'py-1' : 'py-1.5'
                        }`}
                      >
                        <span className="truncate">{item.reply.label}</span>
                        <Send className="w-3 h-3 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : activeApp === 'calls' ? (
            /* ==================== APP 2: الهاتف والمكالمات + توكتوك ==================== */
            <div data-phone-screen="calls" className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#0f172a]">
              <div className="px-3 py-2 bg-[#1e293b] border-b border-white/10 flex items-center justify-between shrink-0">
                <span className="text-sm font-black text-[#4ade80]">الهاتف وتوصيل توكتوك 📞</span>
              </div>
              <div
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-2.5 space-y-2.5"
                style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
              >
                {/* Express Ingredient Delivery Card (+20 EGP, 10s Runner!) */}
                <div
                  data-phone-express-delivery="true"
                  className="rounded-2xl bg-[#162722] border border-[#22c55e]/60 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-[#4ade80]">الدليفري السريع للمخازن 🛵</span>
                    <span className="text-[9.5px] font-black text-[#fde047] tabular-nums">
                      +{EXPRESS_DELIVERY_FEE} ج.م توصيل
                    </span>
                  </div>
                  {expressDelivery?.active && !expressDelivery.boxReady ? (
                    <div
                      data-express-delivery-countdown="true"
                      className="rounded-xl bg-black/45 border border-[#4ade80]/50 px-2.5 py-2 text-[10.5px] font-black text-[#86efac] text-center animate-pulse"
                    >
                      مندوب الدليفري بيجري في الشارع لعربيتك... {Math.max(1, Math.ceil(expressDelivery.remainingSec))} ثانية 🛵💨
                    </div>
                  ) : expressDelivery?.boxReady ? (
                    <div
                      data-express-delivery-ready="true"
                      className="rounded-xl bg-[#14532d] border border-[#86efac] px-2.5 py-2 text-[10.5px] font-black text-[#dcfce7] text-center"
                    >
                      وصل صندوق الدليفري جنب عربيتك! اضغط عليه لتفريغ البضاعة 📦✨
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-1.5">
                      {(
                        [
                          {
                            kind: 'meat_crate' as StockCrateKind,
                            label: `🥩 كبدة (+${MEAT_CRATE_AMOUNT})`,
                            cost: getExpressDeliveryCost(
                              'meat_crate',
                              save.butcherFlashSaleDay === save.day,
                              save.butcherChatDiscountDay === save.day,
                            ),
                          },
                          {
                            kind: 'bread_sack' as StockCrateKind,
                            label: `🥖 عيش (+${BREAD_SACK_AMOUNT})`,
                            cost: getExpressDeliveryCost('bread_sack'),
                          },
                          {
                            kind: 'extras_crate' as StockCrateKind,
                            label: `🌶️ إضافات وتوابل (+${EXTRAS_CRATE_AMOUNT})`,
                            cost: getExpressDeliveryCost('extras_crate'),
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.kind}
                          type="button"
                          data-express-delivery={opt.kind}
                          disabled={save.cash < opt.cost}
                          onClick={() => {
                            onPlayClick();
                            onOrderExpressDelivery(opt.kind);
                          }}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-[#1e3a2f] hover:bg-[#254d3e] border border-[#4ade80]/40 text-white text-[10.5px] font-black flex items-center justify-between gap-2 cursor-pointer active:scale-95 disabled:opacity-45"
                        >
                          <span>{opt.label}</span>
                          <span className="text-[#fde047] tabular-nums">{opt.cost} ج.م</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tuk-Tuk Fast Travel Card */}
                <div className="rounded-2xl bg-[#1e293b] border border-[#f59e0b]/50 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#fde047]">طلب توكتوك فوري 🛺</span>
                    <span className="text-[10px] font-black text-[#4ade80] tabular-nums">15 ج.م</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'central' as PhoneFastTravelDest, label: 'ميدان عم أحمد' },
                      { id: 'shops' as PhoneFastTravelDest, label: 'شارع المحلات' },
                      { id: 'home' as PhoneFastTravelDest, label: 'البيت / الحارة' },
                      { id: 'corniche' as PhoneFastTravelDest, label: 'الكورنيش والفيلا' },
                    ].map((dest) => (
                      <button
                        key={dest.id}
                        type="button"
                        data-phone-tuktuk={dest.id}
                        disabled={save.cash < 15}
                        onClick={() => {
                          onPlayClick();
                          onFastTravelTukTuk(dest.id);
                        }}
                        className="py-1.5 px-2 rounded-xl bg-[#334155] hover:bg-[#475569] text-white text-[10px] font-black cursor-pointer active:scale-95 disabled:opacity-45"
                      >
                        {dest.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Speed Dial Contacts */}
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-black text-[#94a3b8] px-1">جهات الاتصال</div>
                  {(['butcher', 'uncle_ahmed', 'benefactor'] as PhoneContactId[]).map((cid) => {
                    const meta = CONTACT_META[cid];
                    return (
                      <div
                        key={cid}
                        className="rounded-xl bg-[#1e293b] border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl">{meta.avatar}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">{meta.name}</div>
                            <div className="text-[10px] font-bold text-[#94a3b8] truncate">
                              {cid === 'butcher' ? 'توصيل خامات طوارئ 🛵' : meta.role}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-phone-call-contact={cid}
                          onClick={() => startManualCall(cid)}
                          className="w-8 h-8 rounded-full bg-[#22c55e] text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : activeApp === 'orders' ? (
            /* ==================== APP 3: طلبات الحارة (SIDE ORDERS) ==================== */
            <div data-phone-screen="orders" className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#1a100a]">
              <div className="px-3 py-2 bg-[#2b170c] border-b border-[#f59e0b]/30 flex items-center justify-between shrink-0">
                <span className="text-sm font-black text-[#fb923c]">طلبات الحارة 🛵</span>
                <span className="text-[10px] font-bold text-[#fde68a]">مكسب إضافي + سمعة</span>
              </div>
              <div
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-2.5 space-y-2"
                style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
              >
                {save.dailyContracts.filter((c) => !c.declined).length === 0 ? (
                  <div className="rounded-xl bg-black/35 border border-white/10 p-4 text-center text-xs font-bold text-[#d4b083]">
                    مفيش طلبات جديدة حالياً — بكرة الصبح هتنزل طلبات جديدة!
                  </div>
                ) : (
                  save.dailyContracts
                    .filter((c) => !c.declined)
                    .map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-2xl border p-2.5 space-y-1.5 ${
                          c.completed
                            ? 'bg-[#122617] border-[#22c55e]/60'
                            : c.accepted
                              ? 'bg-[#2c190c] border-[#f5b82e]'
                              : 'bg-[#23140b] border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-white">{c.title}</span>
                          <span className="text-[11px] font-black text-[#4ade80] tabular-nums">
                            +{c.rewardCash} ج.م
                          </span>
                        </div>
                        <div className="text-[10.5px] font-bold text-[#e6cba5]">
                          المطلوب: {c.targetCount} ساندوتش {MEAT_META[c.meat].arabic} · التقدم{' '}
                          <span className="tabular-nums text-[#fde047]">
                            {c.progress}/{c.targetCount}
                          </span>
                        </div>

                        {c.completed ? (
                          <div className="text-[11px] font-black text-[#4ade80] flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> اتسلم بنجاح!
                          </div>
                        ) : c.accepted ? (
                          <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                            <div
                              className="h-full bg-[#4ade80]"
                              style={{
                                width: `${Math.min(100, Math.round((c.progress / c.targetCount) * 100))}%`,
                              }}
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              data-accept-contract={c.id}
                              onClick={() => {
                                onPlayClick();
                                onAcceptContract(c.id);
                              }}
                              className="flex-1 py-1.5 rounded-xl bg-[#22c55e] text-[#052e16] text-[11px] font-black cursor-pointer active:scale-95"
                            >
                              قبول ✅
                            </button>
                            <button
                              type="button"
                              data-decline-contract={c.id}
                              onClick={() => {
                                onPlayClick();
                                onDeclineContract(c.id);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#3f1d1d] text-[#fca5a5] text-[11px] font-black cursor-pointer active:scale-95"
                            >
                              رفض ✕
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                )}
              </div>
            </div>
          ) : activeApp === 'gps' ? (
            /* ==================== APP 4: خريطة المدينة GPS ==================== */
            <div data-phone-screen="gps" className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#0c1926]">
              <div className="px-3 py-2 bg-[#13293d] border-b border-white/10 flex items-center justify-between shrink-0">
                <span className="text-sm font-black text-[#38bdf8]">خريطة المدينة GPS 🗺️</span>
                {save.activeGpsTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      onSetGpsTarget(null);
                    }}
                    className="text-[10px] font-black text-[#f87171] cursor-pointer"
                  >
                    إلغاء المسار
                  </button>
                )}
              </div>

              <div
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll flex flex-col justify-between"
                style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
              >
                {/* Interactive Visual 5-District Mini-Map Grid */}
                <div
                  className={`relative mx-2.5 mt-2 rounded-2xl bg-[#162736] border border-[#38bdf8]/40 overflow-hidden shrink-0 ${
                    phoneLayout.compact ? 'h-[110px]' : 'h-[154px]'
                  }`}
                >
                  {/* Road Lines */}
                  <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 bg-[#334155]" />
                  <div className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-[#334155]" />
                  <div className="absolute left-[20%] right-[20%] top-[20%] bottom-[22%] border-2 border-[#334155] rounded" />
                  {/* Central Plaza Square */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-10 rounded bg-[#4b3e2b] border border-[#eab308]/50" />

                  {/* Tappable Pins */}
                  {gpsPins.map((pin) => {
                    const leftPct = Math.max(8, Math.min(92, ((pin.x + 80) / 160) * 100));
                    const topPct = Math.max(10, Math.min(90, ((pin.z + 80) / 160) * 100));
                    const isSel = selectedPin?.id === pin.id;
                    const isActiveGps = save.activeGpsTarget?.id === pin.id;
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        data-gps-pin={pin.id}
                        onClick={() => {
                          onPlayClick();
                          setSelectedPinId(pin.id);
                        }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black cursor-pointer transition-transform ${
                          isActiveGps
                            ? 'bg-[#facc15] text-[#1c1005] scale-125 ring-2 ring-white z-20'
                            : isSel
                              ? 'bg-[#38bdf8] text-[#082f49] scale-115 ring-2 ring-white z-10'
                              : 'bg-[#0f172a] text-[#fde047] border border-[#fde047]/70'
                        }`}
                        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        title={pin.label}
                      >
                        📍
                      </button>
                    );
                  })}

                  {/* Live Player Dot */}
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#4ade80] border-2 border-white shadow-[0_0_8px_#4ade80] z-30 pointer-events-none"
                    style={{
                      left: `${Math.max(6, Math.min(94, ((playerPos.x + 80) / 160) * 100))}%`,
                      top: `${Math.max(6, Math.min(94, ((playerPos.z + 80) / 160) * 100))}%`,
                    }}
                  />
                </div>

                {/* Selected Pin Info + Route Action */}
                {selectedPin && (
                  <div className="p-2.5 space-y-2 shrink-0">
                    <div className="rounded-xl bg-[#13293d] border border-white/10 p-2">
                      <div className="text-xs font-black text-white">{selectedPin.label}</div>
                      <div className="text-[10.5px] font-bold text-[#7dd3fc] mt-0.5 tabular-nums">
                        المسافة منك:{' '}
                        {Math.round(
                          Math.hypot(playerPos.x - selectedPin.x, playerPos.z - selectedPin.z),
                        )}{' '}
                        متر
                      </div>
                    </div>
                    <button
                      type="button"
                      data-gps-set-route="true"
                      onClick={() => {
                        onPlayClick();
                        onSetGpsTarget(selectedPin);
                      }}
                      className="w-full py-2 rounded-xl bg-[#0ea5e9] text-white font-black text-xs cursor-pointer active:scale-95"
                    >
                      حدّد مسار GPS 📍
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : activeApp === 'music' ? (
            /* ==================== APP 5: مزيكا وراديو الحارة ==================== */
            <div
              data-phone-screen="music"
              className="flex-1 flex flex-col h-full min-h-0 overflow-hidden"
              style={{ background: 'linear-gradient(180deg, #2e1065 0%, #110822 100%)' }}
            >
              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between shrink-0">
                <span className="text-sm font-black text-[#e9d5ff]">مزيكا وراديو الحارة 🎵</span>
              </div>

              {/* Now Playing Card + Animated Equalizer */}
              <div
                className={`text-center shrink-0 ${
                  phoneLayout.compact ? 'p-2 space-y-1' : 'p-3 space-y-2'
                }`}
              >
                <div
                  className={`flex items-end justify-center gap-1.5 ${
                    phoneLayout.compact ? 'h-6' : 'h-10'
                  }`}
                >
                  {[0.4, 0.85, 0.6, 1.0, 0.55, 0.9, 0.45].map((h, i) => (
                    <div
                      key={i}
                      className={`w-2 rounded-t bg-gradient-to-t from-[#a855f7] to-[#fde047] transition-all duration-300 ${
                        musicState.playing ? 'animate-pulse' : 'opacity-35'
                      }`}
                      style={{
                        height: `${
                          musicState.playing ? Math.round(h * (phoneLayout.compact ? 22 : 34)) : 6
                        }px`,
                      }}
                    />
                  ))}
                </div>
                <div className="text-xs font-black text-white truncate">
                  {currentTrackMeta.title}
                </div>
                <div className="text-[10px] font-bold text-[#c4b5fd]">
                  {currentTrackMeta.artist}
                </div>

                {/* Transport Controls */}
                <div className="flex items-center justify-center gap-4 pt-1">
                  <button
                    type="button"
                    data-music-prev="true"
                    onClick={() => {
                      onPlayClick();
                      onPrevMusicTrack();
                    }}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer active:scale-90"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-music-toggle="true"
                    onClick={() => {
                      onPlayClick();
                      onToggleMusicPlay();
                    }}
                    className="w-11 h-11 rounded-full bg-[#a855f7] text-white flex items-center justify-center shadow-[0_0_16px_rgba(168,85,247,0.6)] cursor-pointer active:scale-90"
                  >
                    {musicState.playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    data-music-next="true"
                    onClick={() => {
                      onPlayClick();
                      onNextMusicTrack();
                    }}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer active:scale-90"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                </div>

                {/* Live Volume Slider */}
                <div className="flex items-center gap-2 px-1">
                  <Volume2 className="w-3.5 h-3.5 text-[#c4b5fd] shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicState.volume * 100)}
                    onChange={(e) => onSetMusicVolume(Number(e.target.value) / 100)}
                    className="w-full accent-[#c084fc] cursor-pointer"
                  />
                </div>
              </div>

              {/* Station Track List */}
              <div
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll px-2.5 pb-2 space-y-1"
                style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
              >
                {STORY_MUSIC_TRACKS.map((tr) => {
                  const active = musicState.trackId === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      data-music-track={tr.id}
                      onClick={() => {
                        onPlayClick();
                        onSelectMusicTrack(tr.id);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-right flex items-center justify-between text-[10.5px] font-black cursor-pointer ${
                        active
                          ? 'bg-[#a855f7]/35 border border-[#c084fc] text-white'
                          : 'bg-white/5 text-[#ddd6fe]'
                      }`}
                    >
                      <span className="truncate">{tr.title}</span>
                      <span className="text-[9.5px] text-[#c4b5fd] shrink-0">{tr.artist}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ==================== APP 6: محفظتي والإعدادات ==================== */
            <div data-phone-screen="wallet" className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#140e0a]">
              <div className="px-3 py-2 bg-[#26170d] border-b border-[#e6b35a]/30 flex items-center justify-between shrink-0">
                <span className="text-sm font-black text-[#fde047]">محفظتي والإعدادات 💳</span>
              </div>
              <div
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain kebda-scroll p-2.5 space-y-2.5"
                style={{ touchAction: scrollTouchAction, WebkitOverflowScrolling: 'touch' }}
              >
                {/* Balance + Dream Villa Goal */}
                <div className="rounded-2xl bg-gradient-to-br from-[#3b1f0e] to-[#1f0f06] border border-[#e6b35a]/60 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-[#e6cba5]">الرصيد الحالي</span>
                    <span className="text-sm font-black text-[#4ade80] tabular-nums">
                      {save.cash.toLocaleString('en-US')} ج.م
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-[#fde68a] flex justify-between">
                    <span>حلم فيلا الأحلام 🏡</span>
                    <span className="tabular-nums">
                      {Math.min(100, Math.round((save.cash / DREAM_VILLA_GOAL_CASH) * 100))}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-[#fde047]"
                      style={{
                        width: `${Math.min(100, Math.round((save.cash / DREAM_VILLA_GOAL_CASH) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Silent Mode + 4 Wallpapers */}
                <div className="rounded-xl bg-[#22140c] border border-white/10 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-white">وضع صامت للإشعارات</span>
                    <button
                      type="button"
                      data-phone-silent-toggle="true"
                      onClick={() => {
                        onPlayClick();
                        onToggleSilentMode();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                        save.phoneSilentMode
                          ? 'bg-[#ef4444] text-white'
                          : 'bg-[#22c55e] text-[#052e16]'
                      }`}
                    >
                      {save.phoneSilentMode ? (
                        <>
                          <BellOff className="w-3 h-3" /> صامت 🔇
                        </>
                      ) : (
                        <>
                          <Bell className="w-3 h-3" /> صوت 🔔
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold text-[#d4b083] mb-1">خلفية الموبايل</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(Object.keys(WALLPAPER_STYLES) as PhoneWallpaperId[]).map((wpId) => (
                        <button
                          key={wpId}
                          type="button"
                          data-phone-wallpaper={wpId}
                          onClick={() => {
                            onPlayClick();
                            onChangeWallpaper(wpId);
                          }}
                          className={`h-7 rounded-lg border-2 cursor-pointer ${
                            save.phoneWallpaper === wpId
                              ? 'border-[#fde047] scale-105'
                              : 'border-white/20'
                          }`}
                          style={{ background: WALLPAPER_STYLES[wpId].bg }}
                          title={WALLPAPER_STYLES[wpId].label}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Transaction History */}
                <div className="space-y-1">
                  <div className="text-[10.5px] font-black text-[#d4b083]">آخر العمليات</div>
                  {save.walletTransactions.length === 0 ? (
                    <div className="text-[10px] font-bold text-[#9e856a] text-center py-2">
                      ابدأ بيع ساندوتشات وهتظهر عملياتك هنا
                    </div>
                  ) : (
                    save.walletTransactions.slice(0, 6).map((tx) => (
                      <div
                        key={tx.id}
                        className="rounded-lg bg-black/35 px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold"
                      >
                        <span className="text-[#f5dec0] truncate">{tx.label}</span>
                        <span
                          className={`tabular-nums font-black shrink-0 ${
                            tx.amount >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'
                          }`}
                        >
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} ج.م
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Star Rating & Recent Review */}
                {save.reviews.length > 0 && (
                  <div className="rounded-xl bg-[#22140c] border border-white/10 p-2">
                    <div className="flex items-center justify-between text-[10px] font-black text-[#fde047]">
                      <span>تقييم الزباين ⭐ {save.starRating.toFixed(1)}</span>
                      <span>{save.reviews[0].author}</span>
                    </div>
                    <p className="text-[10px] text-[#e6cba5] mt-0.5 line-clamp-2">
                      "{save.reviews[0].text}"
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bottom White iOS/Modern Home Gesture Bar */}
          <button
            type="button"
            aria-label="الشاشة الرئيسية للموبايل"
            onClick={() => {
              if (!incomingCall && !activeCall) {
                onPlayClick();
                setOpenChatContact(null);
                setActiveApp('home');
              }
            }}
            className="w-full py-1.5 flex items-center justify-center bg-black/40 shrink-0 cursor-pointer"
          >
            <div className="w-24 h-1 rounded-full bg-white/80" />
          </button>
        </div>
      </div>
    </div>
  );
};
