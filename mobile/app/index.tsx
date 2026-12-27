import React from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { useAuth } from '../src/features/auth/AuthProvider';
import { Screen, colors } from '../src/components/Screen';
export default function Index() {
  const { session, ready } = useAuth();
  if (!ready) return <Screen><ActivityIndicator color={colors.accent}/></Screen>;
  return <Redirect href={session ? '/chat' : '/login'}/>;
}
