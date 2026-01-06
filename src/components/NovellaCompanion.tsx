import React, { useEffect } from 'react';
import { Dimensions, StyleSheet, Image as RNImage } from 'react-native';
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

// Local asset for stage 1
const STAGE_1_IMAGE = require('../../assets/novella--1-.png');

// Map evolution stage to companion image
const EVOLUTION_IMAGES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '', // Handled separately with local asset
  2: 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_2_1767653784796_019b9060-3cdc-737d-9538-330238c1411f.png',
  3: 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_3_1767653784884_019b9060-3d34-7188-821b-7a908f3a3dfb.png',
  4: 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_4_1767653784904_019b9060-3d48-74d4-9259-5bf8262bd12f.png',
  5: 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_5_1767653784959_019b9060-3d7f-71be-849c-60a835421459.png',
};

interface NovellaCompanionProps {
  evolutionStage: 1 | 2 | 3 | 4 | 5;
  isInFocusMode?: boolean;
  isGlowing?: boolean;
  size?: number;
}

export function NovellaCompanion({
  evolutionStage,
  isInFocusMode = false,
  isGlowing = false,
  size = SCREEN_WIDTH * 0.85,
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
    } else if (isGlowing) {
      // Interactive glow effect when user holds
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.03, { duration: 600, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      glowIntensity.value = withTiming(0.8, { duration: 300 });
    } else {
      pulse.value = withTiming(1, { duration: 300 });
      glowIntensity.value = withTiming(0, { duration: 300 });
    }
  }, [isInFocusMode, isGlowing, pulse, glowIntensity]);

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
  const isLocalAsset = evolutionStage === 1;

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <Animated.View style={[styles.glowWrapper, animatedGlowStyle, { width: size, height: size }]}>
        {isLocalAsset ? (
          <RNImage
            source={STAGE_1_IMAGE}
            style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
            resizeMode="cover"
          />
        ) : (
          <Image
            source={{ uri: imageSource }}
            style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
            contentFit="cover"
            transition={500}
          />
        )}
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
