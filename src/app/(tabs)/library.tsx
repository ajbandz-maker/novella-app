import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Search, BookOpen, Plus, Check, ChevronLeft, Star } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useNovellaStore, Book } from '@/lib/state/novella-store';

interface GoogleBook {
  id: string;
  volumeInfo: {
    title: string;
    authors?: string[];
    pageCount?: number;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface GoogleBooksResponse {
  items?: GoogleBook[];
  totalItems: number;
}

async function searchBooks(query: string): Promise<GoogleBook[]> {
  if (!query.trim()) return [];

  const response = await fetch(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20`
  );

  if (!response.ok) {
    throw new Error('Failed to search books');
  }

  const data: GoogleBooksResponse = await response.json();
  return data.items || [];
}

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Store selectors
  const books = useNovellaStore((s) => s.books);
  const currentBookId = useNovellaStore((s) => s.currentBookId);
  const addBook = useNovellaStore((s) => s.addBook);
  const setCurrentBook = useNovellaStore((s) => s.setCurrentBook);
  const finishBook = useNovellaStore((s) => s.finishBook);

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Search query
  const { data: searchResults, isLoading: isSearchLoading, refetch } = useQuery({
    queryKey: ['bookSearch', searchQuery],
    queryFn: () => searchBooks(searchQuery),
    enabled: false,
  });

  const handleSearch = useCallback(() => {
    if (searchQuery.trim()) {
      setIsSearching(true);
      refetch();
    }
  }, [searchQuery, refetch]);

  const handleAddBook = useCallback((googleBook: GoogleBook) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addBook({
      title: googleBook.volumeInfo.title,
      author: googleBook.volumeInfo.authors?.join(', ') || 'Unknown Author',
      pageCount: googleBook.volumeInfo.pageCount || 0,
      coverUrl: googleBook.volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') ||
        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200&h=300&fit=crop',
    });
    setIsSearching(false);
    setSearchQuery('');
  }, [addBook]);

  const handleSelectBook = useCallback((book: Book) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentBook(book.id);
  }, [setCurrentBook]);

  const handleFinishBook = useCallback((bookId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    finishBook(bookId);
  }, [finishBook]);

  const isBookInLibrary = useCallback((googleBookId: string, title: string) => {
    return books.some((b) => b.title.toLowerCase() === title.toLowerCase());
  }, [books]);

  const readingBooks = books.filter((b) => b.status === 'reading');
  const finishedBooks = books.filter((b) => b.status === 'finished');

  const renderBookItem = ({ item, index }: { item: Book; index: number }) => {
    const isSelected = item.id === currentBookId;
    const progress = item.pageCount > 0 ? (item.currentPage / item.pageCount) * 100 : 0;

    return (
      <Animated.View entering={FadeInDown.delay(index * 50)}>
        <Pressable
          onPress={() => handleSelectBook(item)}
          className={`flex-row p-4 rounded-2xl mb-3 ${
            isSelected ? 'bg-purple-600/30' : 'bg-white/5'
          }`}
        >
          <Image
            source={{ uri: item.coverUrl }}
            style={{ width: 60, height: 90, borderRadius: 8 }}
            contentFit="cover"
          />
          <View className="flex-1 ml-4 justify-center">
            <Text className="text-white font-semibold" numberOfLines={2}>
              {item.title}
            </Text>
            <Text className="text-white/50 text-sm mt-1" numberOfLines={1}>
              {item.author}
            </Text>
            {item.status === 'reading' && (
              <View className="mt-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-white/40 text-xs">
                    {item.currentPage} / {item.pageCount} pages
                  </Text>
                  <Text className="text-purple-400 text-xs font-medium">
                    {progress.toFixed(0)}%
                  </Text>
                </View>
                <View className="h-1.5 bg-white/10 rounded-full mt-1 overflow-hidden">
                  <LinearGradient
                    colors={['#9B59B6', '#FFD700']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ height: '100%', width: `${progress}%`, borderRadius: 999 }}
                  />
                </View>
              </View>
            )}
          </View>
          <View className="justify-center ml-2">
            {isSelected && (
              <View className="bg-purple-600 p-1 rounded-full">
                <Check size={16} color="#fff" />
              </View>
            )}
            {item.status === 'reading' && item.currentPage >= item.pageCount && item.pageCount > 0 && (
              <Pressable
                onPress={() => handleFinishBook(item.id)}
                className="bg-green-600/30 px-3 py-1 rounded-full"
              >
                <Text className="text-green-400 text-xs">Mark Done</Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Animated.View>
    );
  };

  const renderSearchResult = ({ item }: { item: GoogleBook }) => {
    const alreadyAdded = isBookInLibrary(item.id, item.volumeInfo.title);

    return (
      <Pressable
        onPress={() => !alreadyAdded && handleAddBook(item)}
        disabled={alreadyAdded}
        className={`flex-row p-4 rounded-2xl mb-3 ${alreadyAdded ? 'bg-white/5 opacity-50' : 'bg-white/5'}`}
      >
        <Image
          source={{
            uri: item.volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') ||
              'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200&h=300&fit=crop'
          }}
          style={{ width: 60, height: 90, borderRadius: 8 }}
          contentFit="cover"
        />
        <View className="flex-1 ml-4 justify-center">
          <Text className="text-white font-semibold" numberOfLines={2}>
            {item.volumeInfo.title}
          </Text>
          <Text className="text-white/50 text-sm mt-1" numberOfLines={1}>
            {item.volumeInfo.authors?.join(', ') || 'Unknown Author'}
          </Text>
          {item.volumeInfo.pageCount && (
            <Text className="text-white/30 text-xs mt-1">
              {item.volumeInfo.pageCount} pages
            </Text>
          )}
        </View>
        <View className="justify-center ml-2">
          {alreadyAdded ? (
            <View className="bg-green-600/30 p-2 rounded-full">
              <Check size={20} color="#2ECC71" />
            </View>
          ) : (
            <View className="bg-purple-600/30 p-2 rounded-full">
              <Plus size={20} color="#9B59B6" />
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-black">
      {/* Background */}
      <LinearGradient
        colors={['#0a0a1a', '#1a0a2e', '#0f0f23']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      <View style={{ paddingTop: insets.top }} className="flex-1">
        {/* Header */}
        <View className="flex-row items-center px-4 py-3">
          <Pressable onPress={() => router.back()} className="p-2 mr-2">
            <ChevronLeft size={24} color="#fff" />
          </Pressable>
          <Text className="text-white text-xl font-bold flex-1">
            {isSearching ? 'Search Books' : 'My Library'}
          </Text>
          {!isSearching && (
            <Pressable
              onPress={() => setIsSearching(true)}
              className="bg-white/10 p-3 rounded-full"
            >
              <Plus size={20} color="#fff" />
            </Pressable>
          )}
        </View>

        {isSearching ? (
          // Search Mode
          <View className="flex-1 px-4">
            {/* Search Input */}
            <View className="flex-row items-center bg-white/10 rounded-2xl px-4 py-3 mb-4">
              <Search size={20} color="#666" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearch}
                placeholder="Search for books..."
                placeholderTextColor="#666"
                returnKeyType="search"
                autoFocus
                className="flex-1 text-white ml-3 text-base"
              />
            </View>

            {/* Search Button */}
            <Pressable
              onPress={handleSearch}
              className="bg-purple-600 py-3 rounded-2xl mb-4"
            >
              <Text className="text-white text-center font-semibold">Search</Text>
            </Pressable>

            {/* Results */}
            {isSearchLoading ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" color="#9B59B6" />
              </View>
            ) : (
              <FlatList
                data={searchResults || []}
                renderItem={renderSearchResult}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
                ListEmptyComponent={
                  searchQuery ? (
                    <View className="items-center py-12">
                      <BookOpen size={48} color="#666" />
                      <Text className="text-white/40 mt-4">No results found</Text>
                    </View>
                  ) : (
                    <View className="items-center py-12">
                      <Search size={48} color="#666" />
                      <Text className="text-white/40 mt-4">Search for a book to add</Text>
                    </View>
                  )
                }
              />
            )}

            {/* Cancel Button */}
            <Pressable
              onPress={() => {
                setIsSearching(false);
                setSearchQuery('');
              }}
              className="py-4"
              style={{ paddingBottom: insets.bottom + 16 }}
            >
              <Text className="text-white/60 text-center">Cancel</Text>
            </Pressable>
          </View>
        ) : (
          // Library View
          <FlatList
            data={[...readingBooks, ...finishedBooks]}
            renderItem={renderBookItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
            ListHeaderComponent={
              readingBooks.length > 0 ? (
                <View className="mb-2">
                  <Text className="text-white/60 text-sm font-medium mb-3">
                    CURRENTLY READING
                  </Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View className="items-center py-20">
                <BookOpen size={64} color="#9B59B6" />
                <Text className="text-white text-lg font-semibold mt-6">
                  Your library is empty
                </Text>
                <Text className="text-white/50 text-center mt-2 px-8">
                  Add books to track your reading progress and earn Stardust!
                </Text>
                <Pressable
                  onPress={() => setIsSearching(true)}
                  className="mt-6 overflow-hidden rounded-2xl"
                >
                  <LinearGradient
                    colors={['#9B59B6', '#FFD700']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ paddingHorizontal: 32, paddingVertical: 16 }}
                  >
                    <Text className="text-white font-bold">Add Your First Book</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            }
          />
        )}
      </View>
    </View>
  );
}
