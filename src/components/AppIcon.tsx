import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Rect, Path } from 'react-native-svg';

interface AppIconProps {
  size?: number;
}

const NOVELLA_5 = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_5_1767653784959_019b9060-3d7f-71be-849c-60a835421459.png';

export function AppIcon({ size = 200 }: AppIconProps) {
  const bookWidth = size * 0.18;
  const bookHeight = size * 0.12;
  const bookStackX = size * 0.12;
  const bookStackY = size * 0.65;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Background gradient */}
      <LinearGradient
        colors={['#1a0a2e', '#0a0a1a', '#0f0520']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      {/* Stars */}
      <View style={styles.starsContainer}>
        {[...Array(8)].map((_, i) => (
          <View
            key={i}
            style={[
              styles.star,
              {
                width: 2 + Math.random() * 2,
                height: 2 + Math.random() * 2,
                top: Math.random() * size * 0.4,
                left: Math.random() * size,
                opacity: 0.4 + Math.random() * 0.4,
              },
            ]}
          />
        ))}
      </View>

      {/* Book stack - left side */}
      <Svg
        width={size}
        height={size}
        style={styles.booksLeft}
        viewBox={`0 0 ${size} ${size}`}
      >
        {/* Bottom book - purple */}
        <Rect
          x={bookStackX}
          y={bookStackY}
          width={bookWidth}
          height={bookHeight}
          rx={2}
          fill="#6B21A8"
        />
        {/* Middle book - gold */}
        <Rect
          x={bookStackX + 4}
          y={bookStackY - bookHeight * 0.9}
          width={bookWidth * 0.9}
          height={bookHeight}
          rx={2}
          fill="#D97706"
        />
        {/* Top book - light purple */}
        <Rect
          x={bookStackX - 2}
          y={bookStackY - bookHeight * 1.8}
          width={bookWidth * 0.95}
          height={bookHeight}
          rx={2}
          fill="#A855F7"
        />
      </Svg>

      {/* Book stack - right side */}
      <Svg
        width={size}
        height={size}
        style={styles.booksRight}
        viewBox={`0 0 ${size} ${size}`}
      >
        {/* Bottom book - dark gold */}
        <Rect
          x={size - bookStackX - bookWidth}
          y={bookStackY}
          width={bookWidth}
          height={bookHeight}
          rx={2}
          fill="#B45309"
        />
        {/* Top book - purple */}
        <Rect
          x={size - bookStackX - bookWidth + 3}
          y={bookStackY - bookHeight * 0.9}
          width={bookWidth * 0.85}
          height={bookHeight}
          rx={2}
          fill="#7C3AED"
        />
      </Svg>

      {/* Companion */}
      <View style={[styles.companionContainer, { width: size * 0.7, height: size * 0.7 }]}>
        <Image
          source={{ uri: NOVELLA_5 }}
          style={styles.companion}
          contentFit="contain"
        />
      </View>

      {/* Subtle glow under companion */}
      <View
        style={[
          styles.glow,
          {
            width: size * 0.5,
            height: size * 0.15,
            bottom: size * 0.18,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 40,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starsContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  star: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 10,
  },
  booksLeft: {
    position: 'absolute',
  },
  booksRight: {
    position: 'absolute',
  },
  companionContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    top: '10%',
  },
  companion: {
    width: '100%',
    height: '100%',
  },
  glow: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    borderRadius: 100,
  },
});
