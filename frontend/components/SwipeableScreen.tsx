import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useRouter, usePathname } from 'expo-router';

interface SwipeableScreenProps {
  children: React.ReactNode;
}

const TAB_ROUTES = ['/(tabs)/stocks', '/(tabs)/forex', '/(tabs)/reports'];

export default function SwipeableScreen({ children }: SwipeableScreenProps) {
  const router = useRouter();
  const pathname = usePathname();

  const getCurrentIndex = () => {
    if (pathname.includes('/stocks')) return 0;
    if (pathname.includes('/forex')) return 1;
    if (pathname.includes('/reports')) return 2;
    return 0;
  };

  const navigateToTab = (direction: 'left' | 'right') => {
    const currentIndex = getCurrentIndex();
    let newIndex = currentIndex;

    if (direction === 'left' && currentIndex < TAB_ROUTES.length - 1) {
      newIndex = currentIndex + 1;
    } else if (direction === 'right' && currentIndex > 0) {
      newIndex = currentIndex - 1;
    }

    if (newIndex !== currentIndex) {
      router.push(TAB_ROUTES[newIndex]);
    }
  };

  const swipeGesture = Gesture.Pan()
    .onEnd((event) => {
      const SWIPE_THRESHOLD = 50;
      
      if (Math.abs(event.velocityX) > Math.abs(event.velocityY)) {
        if (event.translationX > SWIPE_THRESHOLD) {
          // Sağa kaydırma - önceki tab
          navigateToTab('right');
        } else if (event.translationX < -SWIPE_THRESHOLD) {
          // Sola kaydırma - sonraki tab
          navigateToTab('left');
        }
      }
    });

  return (
    <GestureDetector gesture={swipeGesture}>
      <View style={styles.container}>{children}</View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
