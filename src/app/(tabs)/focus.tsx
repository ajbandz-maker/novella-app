import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, Pressable, Dimensions, StyleSheet, Modal, TextInput } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Pause, Square, X, BookOpen } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  runOnJS,
  FadeIn,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { NovellaCompanion } from '@/components/NovellaCompanion';
import { ParticleExplosion } from '@/components/ParticleExplosion';
import { useNovellaStore } from '@/lib/state/novella-store';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NOVELLA_BG = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_bg_1767653785065_019b9060-3de9-7198-aa4e-d69e4272c65e.png';

const TIMER_OPTIONS = [30, 60, 90, 120] as const;
type TimerOption = (typeof TIMER_OPTIONS)[number];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function FocusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Store selectors
  const evolutionStage = useNovellaStore((s) => s.evolutionStage);
  const isFocusMode = useNovellaStore((s) => s.isFocusMode);
  const focusStartTime = useNovellaStore((s) => s.focusStartTime);
  const currentBook = useNovellaStore((s) => {
    const bookId = s.currentBookId;
    return bookId ? s.books.find((b) => b.id === bookId) : null;
  });

  const startFocusSession = useNovellaStore((s) => s.startFocusSession);
  const endFocusSession = useNovellaStore((s) => s.endFocusSession);
  const pauseFocusSession = useNovellaStore((s) => s.pauseFocusSession);

  // Local state
  const [selectedTimer, setSelectedTimer] = useState<TimerOption | 'free'>(30);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showControls, setShowControls] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [pagesRead, setPagesRead] = useState('');
  const [showParticles, setShowParticles] = useState(false);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const backgroundOpacity = useSharedValue(1);
  const ringProgress = useSharedValue(0);

  // Progress ring dimensions
  const ringSize = SCREEN_WIDTH * 0.85;
  const ringRadius = (ringSize / 2) - 15;
  const ringCenter = ringSize / 2;
  const circumference = 2 * Math.PI * ringRadius;

  // Timer logic
  useEffect(() => {
    if (isFocusMode && focusStartTime) {
      intervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - focusStartTime) / 1000);
        setElapsedSeconds(elapsed);

        // Update ring progress
        if (selectedTimer !== 'free') {
          const targetSeconds = selectedTimer * 60;
          const progress = Math.min(1, elapsed / targetSeconds);
          ringProgress.value = withTiming(progress, { duration: 500 });
        } else {
          // Free read: one revolution per 20 minutes
          const twentyMinutes = 20 * 60;
          const progress = (elapsed % twentyMinutes) / twentyMinutes;
          ringProgress.value = withTiming(progress, { duration: 500 });
        }
      }, 1000);

      // Zen state: dim background
      backgroundOpacity.value = withTiming(0.4, { duration: 1000 });
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      backgroundOpacity.value = withTiming(1, { duration: 500 });
      setElapsedSeconds(0);
      ringProgress.value = 0;
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isFocusMode, focusStartTime, selectedTimer, backgroundOpacity, ringProgress]);

  // Long press gesture to show controls
  const longPressGesture = Gesture.LongPress()
    .minDuration(800)
    .onStart(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Heavy);
      runOnJS(setShowControls)(true);
    });

  const handleStartSession = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const timerMinutes = selectedTimer === 'free' ? undefined : selectedTimer;
    startFocusSession(timerMinutes);
  }, [selectedTimer, startFocusSession]);

  const handlePause = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pauseFocusSession();
    setShowControls(false);
  }, [pauseFocusSession]);

  const handleFinish = useCallback(() => {
    setShowControls(false);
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

  const handleParticlesComplete = useCallback(() => {
    setShowParticles(false);
    router.back();
  }, [router]);

  // Format time display
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const backgroundStyle = useAnimatedStyle(() => ({
    opacity: backgroundOpacity.value,
  }));

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - ringProgress.value),
  }));

  return (
    <View className="flex-1 bg-black">
      {/* Background */}
      <Animated.View style={[StyleSheet.absoluteFillObject, backgroundStyle]}>
        <Image
          source={{ uri: NOVELLA_BG }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
        />
      </Animated.View>

      {/* Content */}
      <View style={{ paddingTop: insets.top, paddingBottom: 80 }} className="flex-1">
        {/* Header */}
        <View className="flex-row items-center justify-between px-6 pt-4">
          <Pressable onPress={() => router.back()} className="p-2">
            <X size={24} color="#fff" />
          </Pressable>
          {currentBook && (
            <View className="flex-row items-center flex-1 mx-4">
              <BookOpen size={16} color="#9B59B6" />
              <Text className="text-white/60 text-sm ml-2" numberOfLines={1}>
                {currentBook.title}
              </Text>
            </View>
          )}
        </View>

        {/* Main Focus Area */}
        <View className="flex-1 items-center justify-center" style={{ marginBottom: 40 }}>
          {!isFocusMode ? (
            // Timer Selection
            <Animated.View entering={FadeIn} className="items-center">
              <Text className="text-white/60 text-lg mb-8">Choose your focus time</Text>

              <View className="flex-row flex-wrap justify-center gap-4 mb-8">
                {TIMER_OPTIONS.map((option) => (
                  <Pressable
                    key={option}
                    onPress={() => setSelectedTimer(option)}
                    className={`px-6 py-4 rounded-2xl ${
                      selectedTimer === option ? 'bg-purple-600' : 'bg-white/10'
                    }`}
                  >
                    <Text
                      className={`text-lg font-bold ${
                        selectedTimer === option ? 'text-white' : 'text-white/60'
                      }`}
                    >
                      {option}m
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setSelectedTimer('free')}
                  className={`px-6 py-4 rounded-2xl ${
                    selectedTimer === 'free' ? 'bg-purple-600' : 'bg-white/10'
                  }`}
                >
                  <Text
                    className={`text-lg font-bold ${
                      selectedTimer === 'free' ? 'text-white' : 'text-white/60'
                    }`}
                  >
                    Free
                  </Text>
                </Pressable>
              </View>

              {/* Start Button */}
              <Pressable onPress={handleStartSession} className="mt-4 overflow-hidden rounded-full">
                <LinearGradient
                  colors={['#9B59B6', '#FFD700']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ paddingHorizontal: 48, paddingVertical: 20, borderRadius: 999 }}
                >
                  <Text className="text-white text-xl font-bold">Begin Reading</Text>
                </LinearGradient>
              </Pressable>
            </Animated.View>
          ) : (
            // Active Focus Session
            <GestureDetector gesture={longPressGesture}>
              <View className="items-center">
                {/* Progress Ring */}
                <View
                  style={{ width: ringSize, height: ringSize }}
                  className="items-center justify-center"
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

                  {/* Companion in center */}
                  <NovellaCompanion
                    evolutionStage={evolutionStage}
                    isInFocusMode={true}
                    size={SCREEN_WIDTH * 0.5}
                  />
                </View>

                {/* Timer Display */}
                <View className="mt-8 items-center">
                  <Text className="text-white text-5xl font-light tracking-wider">
                    {formatTime(elapsedSeconds)}
                  </Text>
                  <Text className="text-white/40 text-sm mt-2">
                    Hold Novella to pause or finish
                  </Text>
                </View>
              </View>
            </GestureDetector>
          )}
        </View>
      </View>

      {/* Hidden Controls Modal */}
      <Modal
        visible={showControls}
        transparent
        animationType="fade"
        onRequestClose={() => setShowControls(false)}
      >
        <Pressable
          className="flex-1 bg-black/70 items-center justify-center"
          onPress={() => setShowControls(false)}
        >
          <View className="bg-gray-900/95 rounded-3xl p-8 mx-8">
            <Text className="text-white text-xl font-bold text-center mb-6">Session Controls</Text>
            <View className="flex-row gap-4">
              <Pressable
                onPress={handlePause}
                className="flex-1 bg-yellow-600/30 py-4 rounded-2xl items-center"
              >
                <Pause size={28} color="#F1C40F" />
                <Text className="text-yellow-400 mt-2 font-medium">Pause</Text>
              </Pressable>
              <Pressable
                onPress={handleFinish}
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

      {/* Particle Explosion */}
      <ParticleExplosion
        isActive={showParticles}
        onComplete={handleParticlesComplete}
        centerX={SCREEN_WIDTH / 2}
        centerY={SCREEN_HEIGHT / 2}
      />
    </View>
  );
}
