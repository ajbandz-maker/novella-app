import React, { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface PettingParticle {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  size: number;
  duration: number;
  delay: number;
}

interface PettingParticlesProps {
  isActive: boolean;
  touchX: number;
  touchY: number;
}

const COLORS = ['#9B59B6', '#8E44AD', '#FFD700', '#FFA500', '#E8D5F2', '#FFE082'];

export function PettingParticles({ isActive, touchX, touchY }: PettingParticlesProps) {
  const opacity = useSharedValue(0);

  // Generate particles that float upward from touch point
  const particles = useMemo<PettingParticle[]>(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      const distance = 30 + Math.random() * 60;
      return {
        id: i,
        startX: 0,
        startY: 0,
        endX: Math.cos(angle) * distance,
        endY: -40 - Math.random() * 80, // Float upward
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 4 + Math.random() * 6,
        duration: 600 + Math.random() * 400,
        delay: i * 50,
      };
    });
  }, []);

  useEffect(() => {
    if (isActive) {
      opacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 200 }),
          withTiming(0.7, { duration: 300 }),
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(opacity);
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [isActive, opacity]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    position: 'absolute' as const,
    left: touchX,
    top: touchY,
    width: 1,
    height: 1,
  }));

  if (!isActive) return null;

  return (
    <Animated.View style={containerStyle} pointerEvents="none">
      {particles.map((particle) => (
        <FloatingParticle key={particle.id} particle={particle} isActive={isActive} />
      ))}
    </Animated.View>
  );
}

interface FloatingParticleProps {
  particle: PettingParticle;
  isActive: boolean;
}

function FloatingParticle({ particle, isActive }: FloatingParticleProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (isActive) {
      progress.value = 0;
      progress.value = withRepeat(
        withTiming(1, {
          duration: particle.duration,
          easing: Easing.out(Easing.quad),
        }),
        -1,
        false
      );
    } else {
      cancelAnimation(progress);
    }
  }, [isActive, particle.duration, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const x = particle.endX * progress.value;
    const y = particle.endY * progress.value;
    const scale = 1 - progress.value * 0.5;
    const particleOpacity = 1 - progress.value;

    return {
      position: 'absolute' as const,
      left: x - particle.size / 2,
      top: y - particle.size / 2,
      width: particle.size,
      height: particle.size,
      borderRadius: particle.size / 2,
      backgroundColor: particle.color,
      opacity: particleOpacity,
      transform: [{ scale }],
      shadowColor: particle.color,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.8,
      shadowRadius: 4,
    };
  });

  return <Animated.View style={animatedStyle} />;
}
