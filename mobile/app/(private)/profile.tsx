import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { api, errorText, logout } from '../../src/services/api';
import { disablePush, pushEnabled, registerPush } from '../../src/features/notifications/push';
import { Screen, Card, Button, Label, styles, colors } from '../../src/components/Screen';
import type { Preferences } from '../../src/types';
export default function Profile() {
  const {session}=useAuth();
  const [push,setPush]=useState(false), [sound,setSound]=useState(true), [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{void pushEnabled().then(setPush);void api.get<Preferences>('/settings').then(r=>setSound(r.data.soundEnabled)).catch(e=>setNotice(errorText(e)));},[]);
  async function togglePush(value:boolean) {
    setBusy(true);setNotice('');
    try { if(value) await registerPush(true,false); else await disablePush();setPush(value);setNotice(value?'Push notifications enabled.':'Push notifications disabled.'); }
    catch(e) {setNotice(e instanceof Error?e.message:errorText(e));} finally {setBusy(false);}
  }
  async function toggleSound(value:boolean) {
    setBusy(true);
    try { await api.patch('/settings',{soundEnabled:value});setSound(value);setNotice('Settings saved.'); }
    catch(e){setNotice(errorText(e));} finally {setBusy(false);}
  }
  return <Screen><ScrollView contentContainerStyle={styles.page}>
    <Button title="Back to chat" secondary onPress={()=>router.back()}/>
    <Text style={styles.title}>Account settings</Text>
    <Card><Label>{session?.user.displayName}</Label><Label muted>{session?.user.email}</Label><Label muted>@{session?.user.username} · {session?.user.role}</Label>
      <Button title="Change password" onPress={()=>router.push('/password')}/></Card>
    <Card><Text style={styles.title}>Notifications</Text>
      <View style={styles.row}><View style={{flex:1}}><Label>Push notifications</Label><Label muted>Receive messages while away</Label></View>
        <Switch disabled={busy} value={push} onValueChange={v=>void togglePush(v)} trackColor={{true:colors.mine}}/></View>
      <View style={styles.row}><View style={{flex:1}}><Label>Message sound</Label><Label muted>Play while viewing chat</Label></View>
        <Switch disabled={busy} value={sound} onValueChange={v=>void toggleSound(v)} trackColor={{true:colors.mine}}/></View>
    </Card>
    {!!notice && <Text accessibilityRole="alert" style={{color:colors.accent}}>{notice}</Text>}
    <Button title="Sign out" secondary onPress={()=>Alert.alert('Sign out?','This device will be signed out.',[
      {text:'Cancel',style:'cancel'},{text:'Sign out',onPress:()=>void logout().then(()=>router.replace('/login'))}
    ])}/>
  </ScrollView></Screen>;
}
