import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { Screen, colors } from '../../src/components/Screen';
export default function PrivateLayout() {
  const { session, ready } = useAuth();
  if (!ready) return <Screen><ActivityIndicator color={colors.accent}/></Screen>;
  if (!session) return <Redirect href="/login"/>;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}/>;
}
