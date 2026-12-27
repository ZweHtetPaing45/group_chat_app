import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/features/auth/AuthProvider';
import { colors } from '../src/components/Screen';

export default function Layout() {
  return <AuthProvider><StatusBar style="light"/><Stack screenOptions={{
    headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade',
  }}/></AuthProvider>;
}
