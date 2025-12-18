import React, { useRef } from 'react';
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
  const startY = useRef(0);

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
    .onBegin((event) => {
      startY.current = event.absoluteY;
    })
    .onEnd((event) => {
      const SWIPE_THRESHOLD = 100;
      const VELOCITY_THRESHOLD = 500;
      const VERTICAL_TOLERANCE = 50;
      
      // Check if it's mostly horizontal swipe
      const verticalMovement = Math.abs(event.absoluteY - startY.current);
      const horizontalMovement = Math.abs(event.translationX);
      
      // Only trigger if it's a clear horizontal swipe
      if (horizontalMovement > verticalMovement && verticalMovement < VERTICAL_TOLERANCE) {
        const isStrongSwipe = Math.abs(event.velocityX) > VELOCITY_THRESHOLD;
        const isLongSwipe = horizontalMovement > SWIPE_THRESHOLD;
        
        if (isStrongSwipe || isLongSwipe) {
          if (event.translationX > 0) {
            // Sağa kaydırma - önceki tab
            navigateToTab('right');
          } else {
            // Sola kaydırma - sonraki tab
            navigateToTab('left');
          }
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
