# Novella - Gamified Reading Habit App

A cosmic reading companion app where users evolve their companion "Novella" through reading.

## Features

### Home Screen
- Cosmic companion "Novella" with floating animation (vertical bob + horizontal sway)
- XP (Stardust) display with evolution progress bar
- 5 evolution stages with level-up sequences
- Particle explosion effects on evolution
- Interactive companion:
  - Flick to fling companion (bounces off screen edges)
  - Gyroscope tilt causes companion to drift
  - Drag to emit stardust particles
  - Hold for haptic heartbeat
- Constellation stars from finished books appear in background
- Focus mode displays directly on home screen with progress ring

### Focus Mode
- Select duration from Focus tab: 30/60/90/120 minutes or Free Read
- After selection, redirects to home screen for reading session
- Zen state with dimmed background (40% opacity)
- Circular progress ring (Nebula Bar) around companion
- Timer display below companion
- Long-press companion (800ms) to access pause/finish controls
- Haptic feedback throughout

### Library
- Google Books API integration for book search
- Track reading progress per book
- **Tap the edit icon or long-press a book to adjust pages read**
- Quick +/- buttons for page adjustments (+1, -1, +10, -10)
- Visual progress bar updates in real-time
- Mark books as completed or delete from library
- **Rate completed books 1-5 stars and leave reviews**

### Constellation Stars
- Finished books appear as glowing stars on home screen background
- Twinkling animations
- Tap stars to view book details, rating, and review

## XP Formula
`(Minutes Read * 5) + (Pages Logged * 15)`

## Evolution Thresholds
- Stage 1: 0 XP
- Stage 2: 250 XP
- Stage 3: 750 XP
- Stage 4: 1750 XP
- Stage 5: 3250 XP

## Tech Stack
- Expo SDK 53 + React Native
- Zustand for state management
- AsyncStorage for persistence
- React Native Reanimated for animations
- React Native SVG for progress rings and app icon
- React Native Gesture Handler for flick physics
- expo-sensors (DeviceMotion) for gyroscope tilt
- Google Books API for library search

## Debug Features
- Tap "Stage X / 5" on home screen to open debug menu
- Force evolve to test evolution animations
- Jump to any stage instantly
- Add XP manually (+100 or +500)
- Reset all progress
