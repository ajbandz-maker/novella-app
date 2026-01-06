import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, FlatList, ActivityIndicator, Modal, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Search, BookOpen, Plus, Check, ChevronLeft, Edit3, Minus, X, Trash2, Star } from 'lucide-react-native';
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

  const books = useNovellaStore((s) => s.books);
  const currentBookId = useNovellaStore((s) => s.currentBookId);
  const addBook = useNovellaStore((s) => s.addBook);
  const setCurrentBook = useNovellaStore((s) => s.setCurrentBook);
  const updateBook = useNovellaStore((s) => s.updateBook);
  const finishBook = useNovellaStore((s) => s.finishBook);
  const removeBook = useNovellaStore((s) => s.removeBook);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [editPageInput, setEditPageInput] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editRating, setEditRating] = useState<number>(0);
  const [editReview, setEditReview] = useState('');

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

  const handleOpenEditModal = useCallback((book: Book) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setEditingBook(book);
    setEditPageInput(book.currentPage.toString());
    setEditRating(book.rating ?? 0);
    setEditReview(book.review ?? '');
  }, []);

  const handleSavePages = useCallback(() => {
    if (!editingBook) return;
    const newPage = Math.max(0, Math.min(parseInt(editPageInput, 10) || 0, editingBook.pageCount));
    updateBook(editingBook.id, { currentPage: newPage });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditingBook(null);
  }, [editingBook, editPageInput, updateBook]);

  const handleSaveRatingReview = useCallback(() => {
    if (!editingBook) return;
    updateBook(editingBook.id, {
      rating: editRating > 0 ? editRating : undefined,
      review: editReview.trim() || undefined,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditingBook(null);
  }, [editingBook, editRating, editReview, updateBook]);

  const handleSetRating = useCallback((rating: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditRating(prev => prev === rating ? 0 : rating);
  }, []);

  const handleAdjustPages = useCallback((delta: number) => {
    if (!editingBook) return;
    const current = parseInt(editPageInput, 10) || 0;
    const newValue = Math.max(0, Math.min(current + delta, editingBook.pageCount));
    setEditPageInput(newValue.toString());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [editingBook, editPageInput]);

  const handleFinishBook = useCallback((bookId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    finishBook(bookId);
    setEditingBook(null);
    setShowDeleteConfirm(false);
  }, [finishBook]);

  const handleDeleteBook = useCallback((bookId: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    removeBook(bookId);
    setEditingBook(null);
    setShowDeleteConfirm(false);
  }, [removeBook]);

  const handleCloseModal = useCallback(() => {
    setEditingBook(null);
    setShowDeleteConfirm(false);
    setEditRating(0);
    setEditReview('');
  }, []);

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
          onLongPress={() => handleOpenEditModal(item)}
          delayLongPress={400}
          className={`flex-row p-4 rounded-2xl mb-3 ${isSelected ? 'bg-purple-600/30' : 'bg-white/5'}`}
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
                    {String(item.currentPage)} / {String(item.pageCount)} pages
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
            {item.status === 'finished' && (
              <View className="mt-2">
                <View className="flex-row items-center">
                  <Check size={14} color="#2ECC71" />
                  <Text className="text-green-400 text-xs ml-1">Finished</Text>
                </View>
                {item.rating != null && item.rating > 0 && (
                  <View className="flex-row items-center mt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={12}
                        color="#FFD700"
                        fill={star <= item.rating! ? '#FFD700' : 'transparent'}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
          <View className="justify-center ml-2">
            {item.status === 'reading' && (
              <Pressable
                onPress={() => handleOpenEditModal(item)}
                className="bg-white/10 p-2 rounded-full"
              >
                <Edit3 size={16} color="#9B59B6" />
              </Pressable>
            )}
            {item.status === 'finished' && (
              <Pressable
                onPress={() => handleOpenEditModal(item)}
                className="bg-white/10 p-2 rounded-full"
              >
                <Edit3 size={16} color="#FFD700" />
              </Pressable>
            )}
            {isSelected && item.status === 'reading' && (
              <View className="bg-purple-600 p-1 rounded-full mt-2">
                <Check size={16} color="#fff" />
              </View>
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
          {item.volumeInfo.pageCount != null && item.volumeInfo.pageCount > 0 && (
            <Text className="text-white/30 text-xs mt-1">
              {String(item.volumeInfo.pageCount)} pages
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

  const ListHeaderComponent = readingBooks.length > 0 ? (
    <View className="mb-2">
      <Text className="text-white/60 text-sm font-medium mb-3">CURRENTLY READING</Text>
    </View>
  ) : null;

  const ListEmptyComponent = (
    <View className="items-center py-20">
      <BookOpen size={64} color="#9B59B6" />
      <Text className="text-white text-lg font-semibold mt-6">Your library is empty</Text>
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
  );

  const SearchEmptyComponent = searchQuery ? (
    <View className="items-center py-12">
      <BookOpen size={48} color="#666" />
      <Text className="text-white/40 mt-4">No results found</Text>
    </View>
  ) : (
    <View className="items-center py-12">
      <Search size={48} color="#666" />
      <Text className="text-white/40 mt-4">Search for a book to add</Text>
    </View>
  );

  const editProgress = editingBook && editingBook.pageCount > 0
    ? ((parseInt(editPageInput, 10) || 0) / editingBook.pageCount) * 100
    : 0;

  return (
    <View className="flex-1 bg-black">
      <LinearGradient
        colors={['#0a0a1a', '#1a0a2e', '#0f0f23']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      <View style={{ paddingTop: insets.top }} className="flex-1">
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
          <View className="flex-1 px-4">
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

            <Pressable
              onPress={handleSearch}
              className="bg-purple-600 py-3 rounded-2xl mb-4"
            >
              <Text className="text-white text-center font-semibold">Search</Text>
            </Pressable>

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
                ListEmptyComponent={SearchEmptyComponent}
              />
            )}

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
          <FlatList
            data={[...readingBooks, ...finishedBooks]}
            renderItem={renderBookItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
            ListHeaderComponent={ListHeaderComponent}
            ListEmptyComponent={ListEmptyComponent}
          />
        )}
      </View>

      {/* Edit Pages Modal */}
      <Modal
        visible={editingBook !== null}
        transparent
        animationType="slide"
        onRequestClose={handleCloseModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <Pressable
            className="flex-1 bg-black/60"
            onPress={handleCloseModal}
          />
          <View className="bg-gray-900 rounded-t-3xl max-h-[85%]" style={{ paddingBottom: insets.bottom + 20 }}>
            {editingBook && (
              <ScrollView
                className="p-6"
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Header */}
                <View className="flex-row items-center justify-between mb-6">
                  <Text className="text-white text-xl font-bold">
                    {editingBook.status === 'finished' ? 'Book Details' : 'Update Progress'}
                  </Text>
                  <Pressable onPress={handleCloseModal} className="p-2">
                    <X size={24} color="#888" />
                  </Pressable>
                </View>

                {/* Book Info */}
                <View className="flex-row mb-6">
                  <Image
                    source={{ uri: editingBook.coverUrl }}
                    style={{ width: 50, height: 75, borderRadius: 6 }}
                    contentFit="cover"
                  />
                  <View className="flex-1 ml-4 justify-center">
                    <Text className="text-white font-semibold" numberOfLines={2}>
                      {editingBook.title}
                    </Text>
                    <Text className="text-white/50 text-sm mt-1">{editingBook.author}</Text>
                    {editingBook.status === 'finished' && (
                      <View className="flex-row items-center mt-2">
                        <Check size={14} color="#2ECC71" />
                        <Text className="text-green-400 text-xs ml-1">Completed</Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Page Input - only show for reading books */}
                {editingBook.status === 'reading' && (
                  <>
                    <Text className="text-white/60 text-sm mb-2">Current Page</Text>
                    <View className="flex-row items-center mb-4">
                      <Pressable
                        onPress={() => handleAdjustPages(-10)}
                        className="bg-white/10 p-3 rounded-xl"
                      >
                        <Text className="text-white font-bold">-10</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleAdjustPages(-1)}
                        className="bg-white/10 p-3 rounded-xl ml-2"
                      >
                        <Minus size={20} color="#fff" />
                      </Pressable>
                      <View className="flex-1 mx-3">
                        <TextInput
                          value={editPageInput}
                          onChangeText={setEditPageInput}
                          keyboardType="number-pad"
                          className="bg-white/10 rounded-xl px-4 py-3 text-white text-center text-xl font-bold"
                          selectTextOnFocus
                        />
                      </View>
                      <Pressable
                        onPress={() => handleAdjustPages(1)}
                        className="bg-white/10 p-3 rounded-xl"
                      >
                        <Plus size={20} color="#fff" />
                      </Pressable>
                      <Pressable
                        onPress={() => handleAdjustPages(10)}
                        className="bg-white/10 p-3 rounded-xl ml-2"
                      >
                        <Text className="text-white font-bold">+10</Text>
                      </Pressable>
                    </View>

                    {/* Progress Bar */}
                    <View className="mb-6">
                      <View className="flex-row justify-between mb-1">
                        <Text className="text-white/40 text-xs">Progress</Text>
                        <Text className="text-purple-400 text-xs font-medium">
                          {editProgress.toFixed(0)}% ({String(editPageInput || 0)} / {String(editingBook.pageCount)})
                        </Text>
                      </View>
                      <View className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <LinearGradient
                          colors={['#9B59B6', '#FFD700']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={{
                            height: '100%',
                            width: `${Math.min(100, editProgress)}%`,
                            borderRadius: 999,
                          }}
                        />
                      </View>
                    </View>
                  </>
                )}

                {/* Rating & Review - for finished books */}
                {editingBook.status === 'finished' && (
                  <>
                    {/* Star Rating */}
                    <Text className="text-white/60 text-sm mb-3">Your Rating</Text>
                    <View className="flex-row justify-center mb-6">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Pressable
                          key={star}
                          onPress={() => handleSetRating(star)}
                          className="p-2"
                        >
                          <Star
                            size={36}
                            color="#FFD700"
                            fill={star <= editRating ? '#FFD700' : 'transparent'}
                          />
                        </Pressable>
                      ))}
                    </View>

                    {/* Review */}
                    <Text className="text-white/60 text-sm mb-2">Your Review (optional)</Text>
                    <TextInput
                      value={editReview}
                      onChangeText={setEditReview}
                      placeholder="What did you think of this book?"
                      placeholderTextColor="#666"
                      multiline
                      numberOfLines={4}
                    textAlignVertical="top"
                    className="bg-white/10 rounded-2xl px-4 py-3 text-white mb-6"
                    style={{ minHeight: 100 }}
                  />
                </>
              )}

              {/* Delete Confirmation */}
              {showDeleteConfirm ? (
                <View className="bg-red-900/30 rounded-2xl p-4 mb-4">
                  <Text className="text-white text-center mb-3">
                    Are you sure you want to remove this book from your library?
                  </Text>
                  <View className="flex-row">
                    <Pressable
                      onPress={() => setShowDeleteConfirm(false)}
                      className="flex-1 bg-white/10 py-3 rounded-xl mr-2"
                    >
                      <Text className="text-white text-center font-semibold">Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteBook(editingBook.id)}
                      className="flex-1 bg-red-600 py-3 rounded-xl ml-2"
                    >
                      <Text className="text-white text-center font-semibold">Delete</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <>
                  {/* Action Buttons */}
                  {editingBook.status === 'reading' && (
                    <View className="flex-row mb-3">
                      <Pressable
                        onPress={() => handleFinishBook(editingBook.id)}
                        className="flex-1 bg-green-600/30 py-4 rounded-2xl mr-2"
                      >
                        <Text className="text-green-400 text-center font-bold">Mark as Completed</Text>
                      </Pressable>
                      <Pressable
                        onPress={handleSavePages}
                        className="flex-1 overflow-hidden rounded-2xl ml-2"
                      >
                        <LinearGradient
                          colors={['#9B59B6', '#FFD700']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={{ paddingVertical: 16 }}
                        >
                          <Text className="text-white text-center font-bold">Save Progress</Text>
                        </LinearGradient>
                      </Pressable>
                    </View>
                  )}

                  {/* Save Rating/Review Button - for finished books */}
                  {editingBook.status === 'finished' && (
                    <Pressable
                      onPress={handleSaveRatingReview}
                      className="overflow-hidden rounded-2xl mb-3"
                    >
                      <LinearGradient
                        colors={['#FFD700', '#F39C12']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{ paddingVertical: 16 }}
                      >
                        <Text className="text-white text-center font-bold">Save Rating & Review</Text>
                      </LinearGradient>
                    </Pressable>
                  )}

                  {/* Delete Button */}
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setShowDeleteConfirm(true);
                    }}
                    className="flex-row items-center justify-center py-4 rounded-2xl bg-red-600/20"
                  >
                    <Trash2 size={18} color="#EF4444" />
                    <Text className="text-red-400 text-center font-semibold ml-2">Remove from Library</Text>
                  </Pressable>
                </>
              )}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
