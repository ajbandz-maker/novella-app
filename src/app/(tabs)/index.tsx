import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, Pressable, Dimensions, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sparkles } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  runOnJS,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';

import { NovellaCompanion } from '@/components/NovellaCompanion';
import { ParticleExplosion } from '@/components/ParticleExplosion';
import { useNovellaStore, EVOLUTION_THRESHOLDS } from '@/lib/state/novella-store';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NOVELLA_BG = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_bg_1767653785065_019b9060-3de9-7198-aa4e-d69e4272c65e.png';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  // Store selectors
  const totalXP = useNovellaStore((s) => s.totalXP);
  const evolutionStage = useNovellaStore((s) => s.evolutionStage);
  const canEvolve = useNovellaStore((s) => s.canEvolve);
  const isHydrated = useNovellaStore((s) => s.isHydrated);
  const evolve = useNovellaStore((s) => s.evolve);
  const hydrate = useNovellaStore((s) => s.hydrate);

  const [showEvolutionFlash, setShowEvolutionFlash] = useState(false);
  const [showParticles, setShowParticles] = useState(false);
  const flashOpacity = useSharedValue(0);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const handleEvolve = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowEvolutionFlash(true);
    flashOpacity.value = withSequence(
      withTiming(1, { duration: 300 }),
      withTiming(0, { duration: 700 }, (finished) => {
        if (finished) {
          runOnJS(setShowEvolutionFlash)(false);
        }
      })
    );
    setShowParticles(true);
    setTimeout(() => {
      evolve();
    }, 400);
  }, [evolve, flashOpacity]);

  const handleParticlesComplete = useCallback(() => {
    setShowParticles(false);
  }, []);

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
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

      {/* Stars background effect */}
      <View style={StyleSheet.absoluteFillObject}>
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
      </View>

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
            <Text className="text-purple-400 text-sm font-medium">
              Stage {evolutionStage} / 5
            </Text>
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

        {/* Companion Area */}
        <View className="flex-1 items-center justify-center">
          <NovellaCompanion evolutionStage={evolutionStage} />

          {/* Evolve Button */}
          {canEvolve && (
            <Animated.View entering={FadeIn} exiting={FadeOut} className="absolute bottom-20">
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

      {/* Evolution Flash */}
      {showEvolutionFlash && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, flashStyle, { backgroundColor: 'white', zIndex: 99 }]}
          pointerEvents="none"
        />
      )}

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
