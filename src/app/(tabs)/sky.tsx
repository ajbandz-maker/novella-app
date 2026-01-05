import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, Pressable, Dimensions, StyleSheet, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Star, BookOpen, Calendar } from 'lucide-react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';

import { useNovellaStore, Book } from '@/lib/state/novella-store';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NOVELLA_BG = 'https://images.composerapi.com/019b905c-493c-76cf-9b12-f7827feb619a/assets/images/novella_bg_1767653785065_019b9060-3de9-7198-aa4e-d69e4272c65e.png';

interface StarPosition {
  x: number;
  y: number;
  size: number;
  brightness: number;
  book: Book;
}

interface BackgroundStar {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
}

export default function SkyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Store selectors
  const books = useNovellaStore((s) => s.books);
  const finishedBooks = useMemo(
    () => books.filter((b) => b.status === 'finished'),
    [books]
  );

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  // Generate background stars (memoized)
  const backgroundStars = useMemo<BackgroundStar[]>(() => {
    return Array.from({ length: 100 }, (_, i) => ({
      id: i,
      x: Math.random() * SCREEN_WIDTH,
      y: Math.random() * SCREEN_HEIGHT,
      size: Math.random() * 2 + 1,
      opacity: Math.random() * 0.5 + 0.1,
    }));
  }, []);

  // Generate star positions for finished books
  const starPositions = useMemo<StarPosition[]>(() => {
    const padding = 60;
    const usableWidth = SCREEN_WIDTH - padding * 2;
    const usableHeight = SCREEN_HEIGHT - 350; // Account for header and tab bar

    return finishedBooks.map((book) => {
      // Create a pseudo-random but deterministic position based on book ID
      const hash = book.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const x = padding + (hash % usableWidth);
      const y = 120 + ((hash * 7) % usableHeight);
      const size = 14 + (book.pageCount ? Math.min(book.pageCount / 80, 10) : 4);
      const brightness = 0.6 + Math.random() * 0.4;

      return { x, y, size, brightness, book };
    });
  }, [finishedBooks]);

  const handleStarPress = useCallback((book: Book) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedBook(book);
  }, []);

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <View className="flex-1 bg-black">
      {/* Background Image */}
      <Image
        source={{ uri: NOVELLA_BG }}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
      />

      {/* Dark overlay for constellation visibility */}
      <LinearGradient
        colors={['rgba(0,0,16,0.7)', 'rgba(10,10,46,0.5)', 'rgba(0,0,24,0.7)']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Background stars */}
      <View style={StyleSheet.absoluteFillObject}>
        {backgroundStars.map((star) => (
          <View
            key={`bg-star-${star.id}`}
            className="absolute bg-white rounded-full"
            style={{
              left: star.x,
              top: star.y,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            }}
          />
        ))}
      </View>

      {/* Content */}
      <View style={{ paddingTop: insets.top, paddingBottom: 100 }} className="flex-1">
        {/* Header */}
        <View className="flex-row items-center px-4 py-3">
          <Pressable onPress={() => router.back()} className="p-2 mr-2">
            <ChevronLeft size={24} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-white text-xl font-bold">Constellation</Text>
            <Text className="text-white/40 text-xs">
              {finishedBooks.length} {finishedBooks.length === 1 ? 'star' : 'stars'} in your sky
            </Text>
          </View>
        </View>

        {/* Sky View */}
        {finishedBooks.length === 0 ? (
          // Empty state
          <View className="flex-1 items-center justify-center px-8" style={{ marginBottom: 40 }}>
            <Star size={80} color="#9B59B6" strokeWidth={1} />
            <Text className="text-white text-xl font-semibold mt-6 text-center">
              Your sky awaits
            </Text>
            <Text className="text-white/50 text-center mt-3">
              Finish reading books to add stars to your constellation. Each completed book becomes a
              glowing star in your personal night sky.
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/library')}
              className="mt-8 overflow-hidden rounded-2xl"
            >
              <LinearGradient
                colors={['#9B59B6', '#FFD700']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ paddingHorizontal: 32, paddingVertical: 16 }}
              >
                <Text className="text-white font-bold">Go to Library</Text>
              </LinearGradient>
            </Pressable>
          </View>
        ) : (
          // Constellation view with interactive stars
          <View className="flex-1" style={{ marginBottom: 20 }}>
            {starPositions.map((star, index) => (
              <AnimatedStar
                key={star.book.id}
                star={star}
                index={index}
                onPress={() => handleStarPress(star.book)}
              />
            ))}
          </View>
        )}
      </View>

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
                style={{ width: '100%', height: 200 }}
                contentFit="cover"
              />

              {/* Gradient overlay */}
              <LinearGradient
                colors={['transparent', '#111']}
                style={{
                  position: 'absolute',
                  top: 120,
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
              <View className="p-6">
                <Text className="text-white text-xl font-bold" numberOfLines={2}>
                  {selectedBook.title}
                </Text>
                <Text className="text-white/60 mt-1">{selectedBook.author}</Text>

                <View className="flex-row items-center mt-4 space-x-4">
                  <View className="flex-row items-center">
                    <BookOpen size={16} color="#9B59B6" />
                    <Text className="text-white/50 text-sm ml-2">
                      {selectedBook.pageCount} pages
                    </Text>
                  </View>
                  {selectedBook.dateFinished && (
                    <View className="flex-row items-center ml-4">
                      <Calendar size={16} color="#9B59B6" />
                      <Text className="text-white/50 text-sm ml-2">
                        {formatDate(selectedBook.dateFinished)}
                      </Text>
                    </View>
                  )}
                </View>

                <View className="mt-6 bg-purple-600/20 p-4 rounded-2xl">
                  <Text className="text-purple-300 text-center">
                    This star shines for your achievement of completing this book!
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

interface AnimatedStarProps {
  star: StarPosition;
  index: number;
  onPress: () => void;
}

function AnimatedStar({ star, index, onPress }: AnimatedStarProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(star.brightness);

  React.useEffect(() => {
    // Twinkling animation
    opacity.value = withDelay(
      index * 200,
      withRepeat(
        withSequence(
          withTiming(star.brightness * 1.3, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          withTiming(star.brightness * 0.7, { duration: 1500, easing: Easing.inOut(Easing.sin) })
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
          withTiming(0.9, { duration: 2000, easing: Easing.inOut(Easing.sin) })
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
      <Animated.View style={[styles.starContainer, animatedStyle]}>
        {/* Outer glow */}
        <View
          style={[
            styles.starGlow,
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
            styles.starCore,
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
            styles.starCenter,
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

const styles = StyleSheet.create({
  starContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starGlow: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 215, 0, 0.25)',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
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
