import React, { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { Canvas, Circle, Group, BlurMask } from '@shopify/react-native-skia';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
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
}

interface ParticleExplosionProps {
  isActive: boolean;
  onComplete?: () => void;
  centerX?: number;
  centerY?: number;
  particleCount?: number;
}

const COLORS = ['#FFD700', '#FFA500', '#9B59B6', '#8E44AD', '#F39C12', '#E74C3C'];

export function ParticleExplosion({
  isActive,
  onComplete,
  centerX = SCREEN_WIDTH / 2,
  centerY = SCREEN_HEIGHT / 2,
  particleCount = 40,
}: ParticleExplosionProps) {
  const opacity = useSharedValue(0);
  const progress = useSharedValue(0);

  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: particleCount }, (_, i) => {
      const angle = (Math.PI * 2 * i) / particleCount + Math.random() * 0.5;
      const speed = 150 + Math.random() * 200;
      return {
        id: i,
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 4 + Math.random() * 8,
        delay: Math.random() * 100,
      };
    });
  }, [centerX, centerY, particleCount]);

  useEffect(() => {
    if (isActive) {
      opacity.value = 1;
      progress.value = 0;
      progress.value = withTiming(1, {
        duration: 1200,
        easing: Easing.out(Easing.cubic),
      });
      opacity.value = withDelay(
        800,
        withTiming(0, { duration: 400 }, (finished) => {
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
      <Canvas style={styles.canvas}>
        {particles.map((particle) => (
          <AnimatedParticle key={particle.id} particle={particle} progress={progress} />
        ))}
      </Canvas>
    </Animated.View>
  );
}

interface AnimatedParticleProps {
  particle: Particle;
  progress: Animated.SharedValue<number>;
}

function AnimatedParticle({ particle, progress }: AnimatedParticleProps) {
  const x = particle.x + particle.vx * progress.value;
  const y = particle.y + particle.vy * progress.value + 100 * progress.value * progress.value;
  const currentSize = particle.size * (1 - progress.value * 0.5);
  const currentOpacity = 1 - progress.value;

  return (
    <Group opacity={currentOpacity}>
      <Circle cx={x} cy={y} r={currentSize} color={particle.color}>
        <BlurMask blur={2} style="solid" />
      </Circle>
    </Group>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
  },
  canvas: {
    flex: 1,
  },
});
