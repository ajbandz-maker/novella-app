import React, { useState, useCallback } from 'react';
import { View, Text, Pressable, Dimensions, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useNovellaStore } from '@/lib/state/novella-store';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const NOVELLA_BG = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_bg_1767653785065_019b9060-3de9-7198-aa4e-d69e4272c65e.png';

const TIMER_OPTIONS = [30, 60, 90, 120] as const;
type TimerOption = (typeof TIMER_OPTIONS)[number];

export default function FocusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Store selectors
  const currentBook = useNovellaStore((s) => {
    const bookId = s.currentBookId;
    return bookId ? s.books.find((b) => b.id === bookId) : null;
  });
  const startFocusSession = useNovellaStore((s) => s.startFocusSession);

  // Local state
  const [selectedTimer, setSelectedTimer] = useState<TimerOption | 'free'>(30);

  const handleStartSession = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const timerMinutes = selectedTimer === 'free' ? undefined : selectedTimer;
    startFocusSession(timerMinutes);
    // Navigate to home screen where the focus session will be displayed
    router.replace('/(tabs)/');
  }, [selectedTimer, startFocusSession, router]);

  return (
    <View className="flex-1 bg-black">
      {/* Background */}
      <Image
        source={{ uri: NOVELLA_BG }}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
      />

      {/* Content */}
      <View style={{ paddingTop: insets.top, paddingBottom: 80 }} className="flex-1">
        {/* Header */}
        <View className="flex-row items-center justify-center px-6 pt-4">
          {currentBook && (
            <View className="flex-row items-center">
              <BookOpen size={16} color="#9B59B6" />
              <Text className="text-white/60 text-sm ml-2" numberOfLines={1}>
                {currentBook.title}
              </Text>
            </View>
          )}
        </View>

        {/* Timer Selection */}
        <View className="flex-1 items-center justify-center" style={{ marginBottom: 40 }}>
          <Animated.View entering={FadeIn} className="items-center">
            <Text className="text-white/60 text-lg mb-8">Choose your focus time</Text>

            <View className="flex-row flex-wrap justify-center gap-4 mb-8">
              {TIMER_OPTIONS.map((option) => (
                <Pressable
                  key={option}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedTimer(option);
                  }}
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
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedTimer('free');
                }}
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

            <Text className="text-white/30 text-sm mt-6 text-center px-8">
              Your reading session will continue on the home screen
            </Text>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
