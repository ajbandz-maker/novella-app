import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { View, Text, Pressable, Dimensions, StyleSheet, Modal, Platform, TextInput } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sparkles, Bug, Zap, RotateCcw, Star, BookOpen, Calendar, Pause, Square } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { DeviceMotion } from 'expo-sensors';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withSequence,
  withSpring,
  withRepeat,
  withDelay,
  Easing,
  runOnJS,
  FadeIn,
  FadeOut,
  useFrameCallback,
  cancelAnimation,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { NovellaCompanion } from '@/components/NovellaCompanion';
import { ParticleExplosion } from '@/components/ParticleExplosion';
import { PettingParticles } from '@/components/PettingParticles';
import { useNovellaStore, EVOLUTION_THRESHOLDS, Book } from '@/lib/state/novella-store';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NOVELLA_BG = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_bg_1767653785065_019b9060-3de9-7198-aa4e-d69e4272c65e.png';

// Companion size for boundary calculations
const COMPANION_SIZE = SCREEN_WIDTH * 0.85;
const COMPANION_AREA_TOP = 180; // Approximate top of companion area
const COMPANION_AREA_BOTTOM = SCREEN_HEIGHT - 180; // Above tab bar

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  // Store selectors
  const totalXP = useNovellaStore((s) => s.totalXP);
  const evolutionStage = useNovellaStore((s) => s.evolutionStage);
  const canEvolve = useNovellaStore((s) => s.canEvolve);
  const isHydrated = useNovellaStore((s) => s.isHydrated);
  const evolve = useNovellaStore((s) => s.evolve);
  const hydrate = useNovellaStore((s) => s.hydrate);
  const books = useNovellaStore((s) => s.books);
  const isFocusMode = useNovellaStore((s) => s.isFocusMode);
  const focusStartTime = useNovellaStore((s) => s.focusStartTime);
  const focusTimerMinutes = useNovellaStore((s) => s.focusTimerMinutes);
  const currentBook = useNovellaStore((s) => {
    const bookId = s.currentBookId;
    return bookId ? s.books.find((b) => b.id === bookId) : null;
  });
  const endFocusSession = useNovellaStore((s) => s.endFocusSession);
  const pauseFocusSession = useNovellaStore((s) => s.pauseFocusSession);
  const debugForceEvolve = useNovellaStore((s) => s.debugForceEvolve);
  const debugSetStage = useNovellaStore((s) => s.debugSetStage);
  const debugAddXP = useNovellaStore((s) => s.debugAddXP);
  const debugReset = useNovellaStore((s) => s.debugReset);

  // Finished books for constellation stars
  const finishedBooks = useMemo(
    () => books.filter((b) => b.status === 'finished'),
    [books]
  );

  const [showEvolutionFlash, setShowEvolutionFlash] = useState(false);
  const [showParticles, setShowParticles] = useState(false);
  const [showDebugMenu, setShowDebugMenu] = useState(false);
  const [isCompanionGlowing, setIsCompanionGlowing] = useState(false);
  const [isEvolving, setIsEvolving] = useState(false);
  const [showEvolutionText, setShowEvolutionText] = useState(false);
  const [isPetting, setIsPetting] = useState(false);
  const [pettingPosition, setPettingPosition] = useState({ x: 0, y: 0 });
  const [isHolding, setIsHolding] = useState(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  // Focus mode state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showFocusControls, setShowFocusControls] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [pagesRead, setPagesRead] = useState('');
  const focusIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const flashOpacity = useSharedValue(0);
  const companionScale = useSharedValue(1);
  const evolutionTextOpacity = useSharedValue(0);
  const evolutionTextScale = useSharedValue(0.5);

  // Focus mode ring progress
  const ringProgress = useSharedValue(0);
  const backgroundDim = useSharedValue(1);

  // Progress ring dimensions
  const ringSize = SCREEN_WIDTH * 0.9;
  const ringRadius = (ringSize / 2) - 12;
  const ringCenter = ringSize / 2;
  const circumference = 2 * Math.PI * ringRadius;

  // Flick physics values
  const companionX = useSharedValue(0);
  const companionY = useSharedValue(0);
  const velocityX = useSharedValue(0);
  const velocityY = useSharedValue(0);

  // Gyro tilt values
  const gyroX = useSharedValue(0);
  const gyroY = useSharedValue(0);

  // Heartbeat haptic interval
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Gyroscope tilt effect (native only - not available on web)
  useEffect(() => {
    // Skip on web platform
    if (Platform.OS === 'web') {
      return;
    }

    let subscription: { remove: () => void } | null = null;

    const startGyro = async () => {
      try {
        const available = await DeviceMotion.isAvailableAsync();
        if (available) {
          DeviceMotion.setUpdateInterval(50);
          subscription = DeviceMotion.addListener((data) => {
            if (data.rotation) {
              // gamma = left/right tilt, beta = forward/back tilt
              gyroX.value = withTiming(data.rotation.gamma * 15, { duration: 100 });
              gyroY.value = withTiming(data.rotation.beta * 10, { duration: 100 });
            }
          });
        }
      } catch (error) {
        // DeviceMotion not available, silently ignore
        console.log('DeviceMotion not available:', error);
      }
    };

    startGyro();

    return () => {
      subscription?.remove();
    };
  }, [gyroX, gyroY]);

  // Heartbeat haptic when holding
  useEffect(() => {
    if (isHolding) {
      // Start heartbeat: gentle pulse every 800ms
      heartbeatRef.current = setInterval(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        // Double beat like a real heartbeat
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
        }, 150);
      }, 800);
    } else {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
    }

    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
    };
  }, [isHolding]);

  // Focus mode timer logic
  useEffect(() => {
    if (isFocusMode && focusStartTime) {
      focusIntervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - focusStartTime) / 1000);
        setElapsedSeconds(elapsed);

        // Update ring progress
        if (focusTimerMinutes) {
          const targetSeconds = focusTimerMinutes * 60;
          const progress = Math.min(1, elapsed / targetSeconds);
          ringProgress.value = withTiming(progress, { duration: 500 });
        } else {
          // Free read: one revolution per 20 minutes
          const twentyMinutes = 20 * 60;
          const progress = (elapsed % twentyMinutes) / twentyMinutes;
          ringProgress.value = withTiming(progress, { duration: 500 });
        }
      }, 1000);

      // Dim background for zen mode
      backgroundDim.value = withTiming(0.4, { duration: 1000 });
    } else {
      if (focusIntervalRef.current) {
        clearInterval(focusIntervalRef.current);
      }
      backgroundDim.value = withTiming(1, { duration: 500 });
      setElapsedSeconds(0);
      ringProgress.value = 0;
    }

    return () => {
      if (focusIntervalRef.current) {
        clearInterval(focusIntervalRef.current);
      }
    };
  }, [isFocusMode, focusStartTime, focusTimerMinutes, backgroundDim, ringProgress]);

  // Format time display
  const formatTime = useCallback((seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // Focus session handlers
  const handlePauseFocus = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pauseFocusSession();
    setShowFocusControls(false);
  }, [pauseFocusSession]);

  const handleFinishFocus = useCallback(() => {
    setShowFocusControls(false);
    setShowEndModal(true);
  }, []);

  const handleConfirmFinish = useCallback(() => {
    const pages = parseInt(pagesRead, 10) || 0;
    setShowEndModal(false);
    setShowParticles(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    setTimeout(() => {
      endFocusSession(pages);
      setPagesRead('');
    }, 500);
  }, [pagesRead, endFocusSession]);

  // Haptic burst helper
  const triggerHapticBurst = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, []);

  const triggerLightHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const triggerSuccessHaptic = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const handleEvolve = useCallback(() => {
    setIsEvolving(true);

    // Phase 1: Initial haptic and companion starts pulsing/shrinking (0-800ms)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    companionScale.value = withSequence(
      // Shrink down with anticipation
      withTiming(0.85, { duration: 400, easing: Easing.inOut(Easing.quad) }),
      // Pause briefly
      withTiming(0.85, { duration: 200 }),
      // Shrink more before explosion
      withTiming(0.7, { duration: 200, easing: Easing.in(Easing.quad) }),
    );

    // Phase 2: Flash begins (800ms)
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setShowEvolutionFlash(true);

      flashOpacity.value = withSequence(
        // Quick bright flash
        withTiming(1, { duration: 150 }),
        // Hold bright
        withTiming(1, { duration: 300 }),
        // Slowly fade with golden tint
        withTiming(0.6, { duration: 400 }),
        withTiming(0, { duration: 600 }, (finished) => {
          if (finished) {
            runOnJS(setShowEvolutionFlash)(false);
          }
        })
      );
    }, 800);

    // Phase 3: Particles explode and companion grows (1000ms)
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setShowParticles(true);

      // Companion bursts outward
      companionScale.value = withSequence(
        // Explode outward
        withSpring(1.3, { damping: 4, stiffness: 200 }),
        // Settle back with bounce
        withSpring(1, { damping: 8, stiffness: 100 }),
      );
    }, 1000);

    // Phase 4: Evolution happens (1200ms)
    setTimeout(() => {
      evolve();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1200);

    // Phase 5: Show "Evolved!" text (1400ms)
    setTimeout(() => {
      setShowEvolutionText(true);
      evolutionTextOpacity.value = withSequence(
        withTiming(1, { duration: 300 }),
        withTiming(1, { duration: 1000 }),
        withTiming(0, { duration: 500 }, (finished) => {
          if (finished) {
            runOnJS(setShowEvolutionText)(false);
          }
        })
      );
      evolutionTextScale.value = withSequence(
        withSpring(1.1, { damping: 6, stiffness: 150 }),
        withTiming(1, { duration: 200 }),
        withTiming(1, { duration: 1000 }),
        withTiming(0.8, { duration: 500 })
      );
    }, 1400);

    // Additional haptic bursts for excitement
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 1100);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 1300);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 1500);

    // Phase 6: Clean up (3500ms)
    setTimeout(() => {
      setIsEvolving(false);
    }, 3500);

  }, [evolve, flashOpacity, companionScale, evolutionTextOpacity, evolutionTextScale]);

  const handleParticlesComplete = useCallback(() => {
    setShowParticles(false);
  }, []);

  // Physics boundaries
  const maxX = (SCREEN_WIDTH - COMPANION_SIZE) / 2 + 20;
  const maxY = 120;

  // Track if physics simulation is running
  const isFlicking = useSharedValue(false);

  // Physics simulation for bounce effect
  useFrameCallback((frameInfo) => {
    if (!isFlicking.value) return;

    const friction = 0.98;
    const bounceDamping = 0.7;
    const minVelocity = 5;

    // Apply friction to velocity
    velocityX.value *= friction;
    velocityY.value *= friction;

    // Update position based on velocity (scale by ~16ms frame time)
    const dt = 0.016;
    companionX.value += velocityX.value * dt;
    companionY.value += velocityY.value * dt;

    // Bounce off edges
    if (companionX.value < -maxX) {
      companionX.value = -maxX;
      velocityX.value = -velocityX.value * bounceDamping;
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
    } else if (companionX.value > maxX) {
      companionX.value = maxX;
      velocityX.value = -velocityX.value * bounceDamping;
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
    }

    if (companionY.value < -maxY) {
      companionY.value = -maxY;
      velocityY.value = -velocityY.value * bounceDamping;
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
    } else if (companionY.value > maxY) {
      companionY.value = maxY;
      velocityY.value = -velocityY.value * bounceDamping;
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
    }

    // Stop simulation when velocity is very low
    const speed = Math.sqrt(velocityX.value * velocityX.value + velocityY.value * velocityY.value);
    if (speed < minVelocity) {
      isFlicking.value = false;
      // Gently spring back toward center
      companionX.value = withSpring(0, { damping: 20, stiffness: 50 });
      companionY.value = withSpring(0, { damping: 20, stiffness: 50 });
    }
  });

  // Pan gesture for flick physics
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const panGesture = Gesture.Pan()
    .onStart(() => {
      // Stop physics simulation and cancel animations
      isFlicking.value = false;
      cancelAnimation(companionX);
      cancelAnimation(companionY);
      savedX.value = companionX.value;
      savedY.value = companionY.value;
    })
    .onUpdate((e) => {
      companionX.value = savedX.value + e.translationX;
      companionY.value = savedY.value + e.translationY;

      // Petting effect - emit particles when dragging
      runOnJS(setIsPetting)(true);
      runOnJS(setPettingPosition)({
        x: SCREEN_WIDTH / 2 + companionX.value,
        y: SCREEN_HEIGHT / 2 + companionY.value - 50,
      });
    })
    .onEnd((e) => {
      runOnJS(setIsPetting)(false);

      // Set velocity and start physics simulation
      velocityX.value = e.velocityX;
      velocityY.value = e.velocityY;

      // Only start flicking if there's meaningful velocity
      const speed = Math.sqrt(e.velocityX * e.velocityX + e.velocityY * e.velocityY);
      if (speed > 100) {
        isFlicking.value = true;
        if (speed > 500) {
          runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
        }
      } else {
        // Gently spring back to center
        companionX.value = withSpring(0, { damping: 15, stiffness: 80 });
        companionY.value = withSpring(0, { damping: 15, stiffness: 80 });
      }
    });

  // Long press for glow and heartbeat
  const longPressGesture = Gesture.LongPress()
    .minDuration(300)
    .onStart(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
      runOnJS(setIsCompanionGlowing)(true);
      runOnJS(setIsHolding)(true);
    })
    .onEnd(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
      runOnJS(setIsCompanionGlowing)(false);
      runOnJS(setIsHolding)(false);
    })
    .onFinalize(() => {
      runOnJS(setIsCompanionGlowing)(false);
      runOnJS(setIsHolding)(false);
    });

  // Tap gesture for quick haptic feedback
  const tapGesture = Gesture.Tap()
    .onStart(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
    });

  // Combine gestures - pan is simultaneous with long press, tap is exclusive
  const companionGesture = Gesture.Race(
    Gesture.Simultaneous(panGesture, longPressGesture),
    tapGesture
  );

  // Focus mode gesture - long press to show controls
  const focusLongPressGesture = Gesture.LongPress()
    .minDuration(800)
    .onStart(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Heavy);
      runOnJS(setShowFocusControls)(true);
    });

  const focusGesture = focusLongPressGesture;

  const handleDebugForceEvolve = useCallback(() => {
    setIsEvolving(true);
    setShowDebugMenu(false);

    // Same exciting animation as regular evolve
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    companionScale.value = withSequence(
      withTiming(0.85, { duration: 400, easing: Easing.inOut(Easing.quad) }),
      withTiming(0.85, { duration: 200 }),
      withTiming(0.7, { duration: 200, easing: Easing.in(Easing.quad) }),
    );

    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setShowEvolutionFlash(true);

      flashOpacity.value = withSequence(
        withTiming(1, { duration: 150 }),
        withTiming(1, { duration: 300 }),
        withTiming(0.6, { duration: 400 }),
        withTiming(0, { duration: 600 }, (finished) => {
          if (finished) {
            runOnJS(setShowEvolutionFlash)(false);
          }
        })
      );
    }, 800);

    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setShowParticles(true);

      companionScale.value = withSequence(
        withSpring(1.3, { damping: 4, stiffness: 200 }),
        withSpring(1, { damping: 8, stiffness: 100 }),
      );
    }, 1000);

    setTimeout(() => {
      debugForceEvolve();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1200);

    setTimeout(() => {
      setShowEvolutionText(true);
      evolutionTextOpacity.value = withSequence(
        withTiming(1, { duration: 300 }),
        withTiming(1, { duration: 1000 }),
        withTiming(0, { duration: 500 }, (finished) => {
          if (finished) {
            runOnJS(setShowEvolutionText)(false);
          }
        })
      );
      evolutionTextScale.value = withSequence(
        withSpring(1.1, { damping: 6, stiffness: 150 }),
        withTiming(1, { duration: 200 }),
        withTiming(1, { duration: 1000 }),
        withTiming(0.8, { duration: 500 })
      );
    }, 1400);

    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 1100);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 1300);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 1500);

    setTimeout(() => {
      setIsEvolving(false);
    }, 3500);

  }, [debugForceEvolve, flashOpacity, companionScale, evolutionTextOpacity, evolutionTextScale]);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const companionAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: companionX.value + gyroX.value },
      { translateY: companionY.value + gyroY.value },
      { scale: companionScale.value },
    ],
  }));

  // Stars also drift with gyro for parallax effect
  const starsAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: gyroX.value * 0.3 },
      { translateY: gyroY.value * 0.3 },
    ],
  }));

  const evolutionTextStyle = useAnimatedStyle(() => ({
    opacity: evolutionTextOpacity.value,
    transform: [{ scale: evolutionTextScale.value }],
  }));

  // Focus mode animated styles
  const backgroundDimStyle = useAnimatedStyle(() => ({
    opacity: backgroundDim.value,
  }));

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - ringProgress.value),
  }));

  // Calculate progress to next evolution
  const currentThreshold = evolutionStage > 1 ? EVOLUTION_THRESHOLDS[evolutionStage - 1 as 0 | 1 | 2 | 3 | 4] : 0;
  const nextThreshold = evolutionStage < 5 ? EVOLUTION_THRESHOLDS[evolutionStage as 1 | 2 | 3 | 4] : EVOLUTION_THRESHOLDS[4];
  const progressToNext = evolutionStage < 5
    ? Math.min(1, (totalXP - currentThreshold) / (nextThreshold - currentThreshold))
    : 1;

  // Memoize star positions to prevent re-randomizing on every render
  const stars = useMemo(() => {
    return Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      width: Math.random() * 2 + 1,
      height: Math.random() * 2 + 1,
      top: Math.random() * SCREEN_HEIGHT,
      left: Math.random() * SCREEN_WIDTH,
      opacity: Math.random() * 0.5 + 0.2,
    }));
  }, []);

  // Generate constellation star positions for finished books
  const constellationStars = useMemo(() => {
    const padding = 40;
    const usableWidth = SCREEN_WIDTH - padding * 2;
    const usableHeight = SCREEN_HEIGHT - 280; // Account for header and tab bar

    return finishedBooks.map((book) => {
      // Create a pseudo-random but deterministic position based on book ID
      const hash = book.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const x = padding + (hash % usableWidth);
      const y = 100 + ((hash * 7) % usableHeight);
      const size = 12 + (book.pageCount ? Math.min(book.pageCount / 100, 8) : 4);
      const brightness = 0.7 + Math.random() * 0.3;

      return { x, y, size, brightness, book };
    });
  }, [finishedBooks]);

  // Handle star press to show book details
  const handleStarPress = useCallback((book: Book) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedBook(book);
  }, []);

  // Format date helper
  const formatDate = useCallback((timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  if (!isHydrated) {
    return (
      <View className="flex-1 bg-black items-center justify-center">
        <Text className="text-white text-lg">Loading...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      {/* Background Image */}
      <Image
        source={{ uri: NOVELLA_BG }}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
      />

      {/* Overlay gradient for better text readability */}
      <LinearGradient
        colors={['rgba(0,0,0,0.3)', 'transparent', 'rgba(0,0,0,0.5)']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      />

      {/* Stars background effect - with gyro parallax */}
      <Animated.View style={[StyleSheet.absoluteFillObject, starsAnimatedStyle]}>
        {stars.map((star) => (
          <View
            key={star.id}
            className="absolute bg-white rounded-full"
            style={{
              width: star.width,
              height: star.height,
              top: star.top,
              left: star.left,
              opacity: star.opacity,
            }}
          />
        ))}
      </Animated.View>

      {/* Constellation stars from finished books */}
      <Animated.View style={[StyleSheet.absoluteFillObject, starsAnimatedStyle]} pointerEvents="box-none">
        {constellationStars.map((star, index) => (
          <ConstellationStar
            key={star.book.id}
            star={star}
            index={index}
            onPress={() => handleStarPress(star.book)}
          />
        ))}
      </Animated.View>

      {/* Content */}
      <View style={{ paddingTop: insets.top }} className="flex-1">
        {/* Header */}
        <View className="px-6 pt-4 pb-2">
          <Text className="text-white/60 text-sm font-medium tracking-widest">NOVELLA</Text>
          <View className="flex-row items-center mt-1">
            <Sparkles size={18} color="#FFD700" />
            <Text className="text-white text-2xl font-bold ml-2">{totalXP.toLocaleString()}</Text>
            <Text className="text-white/60 text-lg ml-1">Stardust</Text>
          </View>
        </View>

        {/* Evolution Stage */}
        <View className="px-6 mt-2">
          <View className="flex-row items-center justify-between">
            <Pressable onPress={() => setShowDebugMenu(true)}>
              <View className="flex-row items-center">
                <Text className="text-purple-400 text-sm font-medium">
                  Stage {evolutionStage} / 5
                </Text>
                <Bug size={12} color="#9B59B6" className="ml-1 opacity-50" />
              </View>
            </Pressable>
            {evolutionStage < 5 && (
              <Text className="text-white/40 text-xs">
                {nextThreshold - totalXP} XP to evolve
              </Text>
            )}
          </View>
          {/* Progress bar */}
          <View className="h-2 bg-white/10 rounded-full mt-2 overflow-hidden">
            <View
              className="h-full bg-gradient-to-r from-purple-500 to-amber-400 rounded-full"
              style={{ width: `${progressToNext * 100}%` }}
            >
              <LinearGradient
                colors={['#9B59B6', '#FFD700']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1, borderRadius: 999 }}
              />
            </View>
          </View>
        </View>

        {/* Companion Area - adjusted for tab bar overlay */}
        <View className="flex-1 items-center justify-center" style={{ marginBottom: 80 }}>
          {/* Focus Mode Progress Ring */}
          {isFocusMode && (
            <View
              style={{
                position: 'absolute',
                width: ringSize,
                height: ringSize,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Svg
                width={ringSize}
                height={ringSize}
                style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
              >
                {/* Background ring */}
                <Circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius}
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth={4}
                  fill="transparent"
                />
                {/* Progress ring */}
                <AnimatedCircle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={ringRadius}
                  stroke="#FFD700"
                  strokeWidth={6}
                  fill="transparent"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  animatedProps={animatedCircleProps}
                />
              </Svg>
            </View>
          )}

          <GestureDetector gesture={isFocusMode ? focusGesture : companionGesture}>
            <Animated.View style={companionAnimatedStyle}>
              <NovellaCompanion
                evolutionStage={evolutionStage}
                isGlowing={isCompanionGlowing || isEvolving}
                isInFocusMode={isFocusMode}
                size={isFocusMode ? SCREEN_WIDTH * 0.55 : undefined}
              />
            </Animated.View>
          </GestureDetector>

          {/* Focus Mode Timer Display */}
          {isFocusMode && (
            <Animated.View entering={FadeIn} className="absolute bottom-0 items-center">
              <Text className="text-white text-5xl font-light tracking-wider">
                {formatTime(elapsedSeconds)}
              </Text>
              {currentBook && (
                <View className="flex-row items-center mt-2">
                  <BookOpen size={14} color="#9B59B6" />
                  <Text className="text-white/50 text-sm ml-2" numberOfLines={1}>
                    {currentBook.title}
                  </Text>
                </View>
              )}
              <Text className="text-white/30 text-xs mt-3">
                Hold Novella to pause or finish
              </Text>
            </Animated.View>
          )}

          {/* Evolution Text Overlay */}
          {showEvolutionText && (
            <Animated.View
              style={[evolutionTextStyle, { position: 'absolute', alignItems: 'center' }]}
            >
              <Text className="text-4xl font-black text-white" style={{ textShadowColor: '#FFD700', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20 }}>
                EVOLVED!
              </Text>
              <Text className="text-lg text-yellow-400 mt-2 font-semibold">
                Stage {evolutionStage}
              </Text>
            </Animated.View>
          )}

          {/* Evolve Button */}
          {canEvolve && !isEvolving && !isFocusMode && (
            <Animated.View entering={FadeIn} exiting={FadeOut} className="absolute bottom-8">
              <Pressable
                onPress={handleEvolve}
                className="bg-gradient-to-r px-8 py-4 rounded-2xl overflow-hidden"
                style={{ elevation: 10 }}
              >
                <LinearGradient
                  colors={['#9B59B6', '#8E44AD', '#FFD700']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                />
                <View className="flex-row items-center">
                  <Sparkles size={20} color="#fff" />
                  <Text className="text-white text-lg font-bold ml-2">Ready to Evolve!</Text>
                </View>
              </Pressable>
            </Animated.View>
          )}
        </View>

        {/* Spacer for tab bar */}
        <View style={{ height: 20 }} />
      </View>

      {/* Evolution Flash - now with golden glow */}
      {showEvolutionFlash && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, flashStyle, { zIndex: 99 }]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={['#FFFFFF', '#FFF8E1', '#FFD700']}
            style={StyleSheet.absoluteFillObject}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
        </Animated.View>
      )}

      {/* Particle Explosion */}
      <ParticleExplosion
        isActive={showParticles}
        onComplete={handleParticlesComplete}
        centerX={SCREEN_WIDTH / 2}
        centerY={SCREEN_HEIGHT / 2}
      />

      {/* Petting Stardust Particles */}
      <PettingParticles
        isActive={isPetting}
        touchX={pettingPosition.x}
        touchY={pettingPosition.y}
      />

      {/* Debug Menu Modal */}
      <Modal
        visible={showDebugMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDebugMenu(false)}
      >
        <Pressable
          className="flex-1 bg-black/80 items-center justify-center"
          onPress={() => setShowDebugMenu(false)}
        >
          <View className="bg-gray-900 rounded-3xl p-6 mx-6 w-80">
            <View className="flex-row items-center mb-4">
              <Bug size={20} color="#9B59B6" />
              <Text className="text-white text-xl font-bold ml-2">Debug Menu</Text>
            </View>

            <Text className="text-white/50 text-xs mb-4">
              Current: Stage {evolutionStage} | {totalXP} XP
            </Text>

            {/* Force Evolve */}
            <Pressable
              onPress={handleDebugForceEvolve}
              disabled={evolutionStage >= 5}
              className={`flex-row items-center p-4 rounded-2xl mb-3 ${
                evolutionStage >= 5 ? 'bg-white/5 opacity-50' : 'bg-purple-600/30'
              }`}
            >
              <Zap size={20} color="#FFD700" />
              <View className="ml-3">
                <Text className="text-white font-medium">Force Evolve</Text>
                <Text className="text-white/50 text-xs">Jump to next stage with animation</Text>
              </View>
            </Pressable>

            {/* Set Stage Buttons */}
            <Text className="text-white/50 text-xs mb-2 ml-1">Jump to Stage:</Text>
            <View className="flex-row gap-2 mb-4">
              {([1, 2, 3, 4, 5] as const).map((stage) => (
                <Pressable
                  key={stage}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    debugSetStage(stage);
                    setShowDebugMenu(false);
                  }}
                  className={`flex-1 py-3 rounded-xl items-center ${
                    evolutionStage === stage ? 'bg-purple-600' : 'bg-white/10'
                  }`}
                >
                  <Text className={`font-bold ${evolutionStage === stage ? 'text-white' : 'text-white/60'}`}>
                    {stage}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Add XP */}
            <View className="flex-row gap-2 mb-4">
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  debugAddXP(100);
                }}
                className="flex-1 bg-yellow-600/30 py-3 rounded-xl items-center"
              >
                <Text className="text-yellow-400 font-medium">+100 XP</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  debugAddXP(500);
                }}
                className="flex-1 bg-yellow-600/30 py-3 rounded-xl items-center"
              >
                <Text className="text-yellow-400 font-medium">+500 XP</Text>
              </Pressable>
            </View>

            {/* Reset */}
            <Pressable
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                debugReset();
                setShowDebugMenu(false);
              }}
              className="flex-row items-center justify-center p-4 rounded-2xl bg-red-600/20"
            >
              <RotateCcw size={18} color="#EF4444" />
              <Text className="text-red-400 font-medium ml-2">Reset All Progress</Text>
            </Pressable>

            {/* Close */}
            <Pressable
              onPress={() => setShowDebugMenu(false)}
              className="mt-4 py-3"
            >
              <Text className="text-white/50 text-center">Close</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Book Detail Modal */}
      <Modal
        visible={!!selectedBook}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedBook(null)}
      >
        <Pressable
          className="flex-1 bg-black/80 items-center justify-center"
          onPress={() => setSelectedBook(null)}
        >
          {selectedBook && (
            <Pressable
              className="bg-gray-900/95 rounded-3xl mx-8 overflow-hidden max-w-sm w-full"
              onPress={(e) => e.stopPropagation()}
            >
              {/* Book Cover */}
              <Image
                source={{ uri: selectedBook.coverUrl }}
                style={{ width: '100%', height: 180 }}
                contentFit="cover"
              />

              {/* Gradient overlay */}
              <LinearGradient
                colors={['transparent', '#111']}
                style={{
                  position: 'absolute',
                  top: 100,
                  left: 0,
                  right: 0,
                  height: 80,
                }}
              />

              {/* Star badge */}
              <View className="absolute top-4 right-4 bg-yellow-500/20 p-2 rounded-full">
                <Star size={24} color="#FFD700" fill="#FFD700" />
              </View>

              {/* Details */}
              <View className="p-5">
                <Text className="text-white text-lg font-bold" numberOfLines={2}>
                  {selectedBook.title}
                </Text>
                <Text className="text-white/60 text-sm mt-1">{selectedBook.author}</Text>

                {/* Star Rating */}
                {selectedBook.rating != null && selectedBook.rating > 0 && (
                  <View className="flex-row items-center mt-3">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={18}
                        color="#FFD700"
                        fill={star <= selectedBook.rating! ? '#FFD700' : 'transparent'}
                      />
                    ))}
                  </View>
                )}

                <View className="flex-row items-center mt-4">
                  <View className="flex-row items-center">
                    <BookOpen size={14} color="#9B59B6" />
                    <Text className="text-white/50 text-xs ml-1">
                      {selectedBook.pageCount} pages
                    </Text>
                  </View>
                  {selectedBook.dateFinished && (
                    <View className="flex-row items-center ml-4">
                      <Calendar size={14} color="#9B59B6" />
                      <Text className="text-white/50 text-xs ml-1">
                        {formatDate(selectedBook.dateFinished)}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Review */}
                {selectedBook.review && (
                  <View className="mt-4 bg-white/5 p-3 rounded-xl">
                    <Text className="text-white/70 text-sm italic">
                      "{selectedBook.review}"
                    </Text>
                  </View>
                )}

                <View className="mt-4 bg-purple-600/20 p-3 rounded-xl">
                  <Text className="text-purple-300 text-center text-sm">
                    This star shines for completing this book!
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {/* Focus Controls Modal */}
      <Modal
        visible={showFocusControls}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFocusControls(false)}
      >
        <Pressable
          className="flex-1 bg-black/70 items-center justify-center"
          onPress={() => setShowFocusControls(false)}
        >
          <View className="bg-gray-900/95 rounded-3xl p-8 mx-8">
            <Text className="text-white text-xl font-bold text-center mb-6">Session Controls</Text>
            <View className="flex-row gap-4">
              <Pressable
                onPress={handlePauseFocus}
                className="flex-1 bg-yellow-600/30 py-4 rounded-2xl items-center"
              >
                <Pause size={28} color="#F1C40F" />
                <Text className="text-yellow-400 mt-2 font-medium">Pause</Text>
              </Pressable>
              <Pressable
                onPress={handleFinishFocus}
                className="flex-1 bg-green-600/30 py-4 rounded-2xl items-center"
              >
                <Square size={28} color="#2ECC71" />
                <Text className="text-green-400 mt-2 font-medium">Finish</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* End Session Modal */}
      <Modal
        visible={showEndModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEndModal(false)}
      >
        <View className="flex-1 bg-black/80 justify-end">
          <View className="bg-gray-900 rounded-t-3xl p-6" style={{ paddingBottom: insets.bottom + 20 }}>
            <Text className="text-white text-2xl font-bold text-center mb-2">Session Complete!</Text>
            <Text className="text-white/60 text-center mb-6">
              You read for {formatTime(elapsedSeconds)}
            </Text>

            <Text className="text-white/80 text-sm mb-2 ml-2">Pages read</Text>
            <TextInput
              value={pagesRead}
              onChangeText={setPagesRead}
              keyboardType="number-pad"
              placeholder="Enter pages read"
              placeholderTextColor="#666"
              className="bg-white/10 rounded-2xl px-4 py-4 text-white text-lg mb-6"
            />

            <View className="flex-row gap-4">
              <Pressable
                onPress={() => setShowEndModal(false)}
                className="flex-1 bg-white/10 py-4 rounded-2xl"
              >
                <Text className="text-white text-center font-medium">Cancel</Text>
              </Pressable>
              <Pressable onPress={handleConfirmFinish} className="flex-1 overflow-hidden rounded-2xl">
                <LinearGradient
                  colors={['#9B59B6', '#FFD700']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingVertical: 16 }}
                >
                  <Text className="text-white text-center font-bold">Collect XP</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Constellation Star Component
interface ConstellationStarProps {
  star: {
    x: number;
    y: number;
    size: number;
    brightness: number;
    book: Book;
  };
  index: number;
  onPress: () => void;
}

function ConstellationStar({ star, index, onPress }: ConstellationStarProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(star.brightness);

  useEffect(() => {
    // Twinkling animation
    opacity.value = withDelay(
      index * 150,
      withRepeat(
        withSequence(
          withTiming(star.brightness * 1.2, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          withTiming(star.brightness * 0.8, { duration: 1500, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );

    // Subtle pulse
    scale.value = withDelay(
      index * 100,
      withRepeat(
        withSequence(
          withTiming(1.1, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.95, { duration: 2000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, [index, opacity, scale, star.brightness]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Pressable
      onPress={onPress}
      style={{
        position: 'absolute',
        left: star.x - star.size,
        top: star.y - star.size,
        width: star.size * 2,
        height: star.size * 2,
      }}
    >
      <Animated.View style={[constellationStyles.starContainer, animatedStyle]}>
        {/* Outer glow */}
        <View
          style={[
            constellationStyles.starGlow,
            {
              width: star.size * 2,
              height: star.size * 2,
              borderRadius: star.size,
            },
          ]}
        />
        {/* Inner bright core */}
        <View
          style={[
            constellationStyles.starCore,
            {
              width: star.size,
              height: star.size,
              borderRadius: star.size / 2,
            },
          ]}
        />
        {/* White center */}
        <View
          style={[
            constellationStyles.starCenter,
            {
              width: star.size * 0.4,
              height: star.size * 0.4,
              borderRadius: star.size * 0.2,
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

const constellationStyles = StyleSheet.create({
  starContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlow: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
  },
  starCore: {
    position: 'absolute',
    backgroundColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  starCenter: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
