import React, { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  delay: number;
  layer: number; // For staggered explosions
}

interface ParticleExplosionProps {
  isActive: boolean;
  onComplete?: () => void;
  centerX?: number;
  centerY?: number;
  particleCount?: number;
}

const COLORS = ['#FFD700', '#FFA500', '#9B59B6', '#8E44AD', '#F39C12', '#E74C3C', '#FFFFFF', '#FFE082'];

export function ParticleExplosion({
  isActive,
  onComplete,
  centerX = SCREEN_WIDTH / 2,
  centerY = SCREEN_HEIGHT / 2,
  particleCount = 80, // Doubled particle count
}: ParticleExplosionProps) {
  const opacity = useSharedValue(0);
  const progress = useSharedValue(0);

  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: particleCount }, (_, i) => {
      const layer = Math.floor(i / (particleCount / 3)); // 3 layers of particles
      const angle = (Math.PI * 2 * i) / (particleCount / 3) + Math.random() * 0.8;
      const baseSpeed = 120 + layer * 60; // Different speeds per layer
      const speed = baseSpeed + Math.random() * 180;
      return {
        id: i,
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 5 + Math.random() * 10,
        delay: layer * 80 + Math.random() * 60, // Staggered delays
        layer,
      };
    });
  }, [centerX, centerY, particleCount]);

  useEffect(() => {
    if (isActive) {
      opacity.value = 1;
      progress.value = 0;
      progress.value = withTiming(1, {
        duration: 2000, // Longer duration
        easing: Easing.out(Easing.cubic),
      });
      opacity.value = withDelay(
        1400,
        withTiming(0, { duration: 600 }, (finished) => {
          if (finished && onComplete) {
            runOnJS(onComplete)();
          }
        })
      );
    }
  }, [isActive, onComplete, opacity, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!isActive) return null;

  return (
    <Animated.View style={[styles.container, animatedStyle]} pointerEvents="none">
      {particles.map((particle) => (
        <AnimatedParticleView
          key={particle.id}
          particle={particle}
          progress={progress}
        />
      ))}
    </Animated.View>
  );
}

interface AnimatedParticleViewProps {
  particle: Particle;
  progress: Animated.SharedValue<number>;
}

function AnimatedParticleView({ particle, progress }: AnimatedParticleViewProps) {
  const animatedStyle = useAnimatedStyle(() => {
    // Stagger the start based on delay
    const delayFactor = particle.delay / 200;
    const adjustedProgress = Math.max(0, Math.min(1, (progress.value - delayFactor) / (1 - delayFactor)));

    const x = particle.x + particle.vx * adjustedProgress;
    const y = particle.y + particle.vy * adjustedProgress + 80 * adjustedProgress * adjustedProgress; // Gravity effect
    const currentSize = particle.size * (1 - adjustedProgress * 0.6);
    const currentOpacity = 1 - adjustedProgress * 0.9;

    // Add slight rotation for sparkle effect
    const rotation = adjustedProgress * 360 * (particle.layer + 1);

    return {
      position: 'absolute' as const,
      left: x - currentSize / 2,
      top: y - currentSize / 2,
      width: currentSize,
      height: currentSize,
      borderRadius: currentSize / 2,
      backgroundColor: particle.color,
      opacity: currentOpacity,
      shadowColor: particle.color,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 1,
      shadowRadius: 8,
      transform: [{ rotate: `${rotation}deg` }],
    };
  });

  return <Animated.View style={animatedStyle} />;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
  },
});
