import React, { useEffect } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Map evolution stage to companion image
const EVOLUTION_IMAGES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=400&h=400&fit=crop', // Nebula seed
  2: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=400&h=400&fit=crop', // Young star
  3: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=400&h=400&fit=crop', // Growing star
  4: 'https://images.unsplash.com/photo-1543722530-d2c3201371e7?w=400&h=400&fit=crop', // Bright star
  5: 'https://images.unsplash.com/photo-1516339901601-2e1b62dc0c45?w=400&h=400&fit=crop', // Supernova
};

interface NovellaCompanionProps {
  evolutionStage: 1 | 2 | 3 | 4 | 5;
  isInFocusMode?: boolean;
  size?: number;
}

export function NovellaCompanion({
  evolutionStage,
  isInFocusMode = false,
  size = SCREEN_WIDTH * 0.6,
}: NovellaCompanionProps) {
  // Floating animation values
  const floatY = useSharedValue(0);
  const floatX = useSharedValue(0);
  const pulse = useSharedValue(1);
  const glowIntensity = useSharedValue(0);

  useEffect(() => {
    // Vertical bob animation (±10px)
    floatY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
        withTiming(10, { duration: 2000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    // Horizontal sway animation (±5px)
    floatX.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(5, { duration: 3000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [floatX, floatY]);

  useEffect(() => {
    if (isInFocusMode) {
      // Pulsing glow effect during focus mode
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 1000, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      glowIntensity.value = withTiming(1, { duration: 500 });
    } else {
      pulse.value = withTiming(1, { duration: 300 });
      glowIntensity.value = withTiming(0, { duration: 500 });
    }
  }, [isInFocusMode, pulse, glowIntensity]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: floatY.value },
      { translateX: floatX.value },
      { scale: pulse.value },
    ],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => {
    const shadowOpacity = interpolate(glowIntensity.value, [0, 1], [0.3, 0.8]);
    const shadowRadius = interpolate(glowIntensity.value, [0, 1], [10, 30]);
    const brightness = interpolate(glowIntensity.value, [0, 1], [1, 1.15]);

    return {
      shadowColor: '#FFD700',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity,
      shadowRadius,
      elevation: shadowRadius,
      opacity: brightness,
    };
  });

  const imageSource = EVOLUTION_IMAGES[evolutionStage];

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <Animated.View style={[styles.glowWrapper, animatedGlowStyle, { width: size, height: size }]}>
        <Image
          source={{ uri: imageSource }}
          style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
          contentFit="cover"
          transition={500}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowWrapper: {
    borderRadius: 999,
    overflow: 'visible',
  },
  image: {
    backgroundColor: 'transparent',
  },
});
