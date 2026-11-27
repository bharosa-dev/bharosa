import React from 'react';
import {
  View, StyleSheet, ViewStyle, ScrollView, KeyboardAvoidingView, Platform, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/theme';

const TAB_BAR = 72;

/** Fits content to phone: safe area, keyboard, tab bar clearance */
export default function Screen({
  children,
  scroll = true,
  style,
  contentStyle,
  noTabBar,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  noTabBar?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const bottom = (noTabBar ? insets.bottom : Math.max(insets.bottom, 8) + TAB_BAR);

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        {
          paddingTop: Math.max(insets.top, 8),
          paddingBottom: bottom + 16,
          paddingHorizontal: 16,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        {
          paddingTop: Math.max(insets.top, 8),
          paddingBottom: bottom,
          paddingHorizontal: 16,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
      {body}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
});
