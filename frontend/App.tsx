import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RootNavigator } from './src/navigation';
import { CallOverlay } from './src/components';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" translucent />
        
        {/* Core Screen Transitions Stack */}
        <RootNavigator />
        
        {/* Globally Overlay calls signals Dialers Ringers screen */}
        <CallOverlay />
        
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
