import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { api, clearSession, errorText } from '../../src/services/api';
import { Screen, Card, Field, Button, Label, styles, colors } from '../../src/components/Screen';
import { validPassword } from '../../src/utils/password';
export default function Password() {
  const [current,setCurrent]=useState(''), [next,setNext]=useState(''), [confirm,setConfirm]=useState('');
  const [visible,setVisible]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState('');
  async function submit() {
    if (!validPassword(current,next,confirm)) {
      setError('Use a different password of at least 12 characters and at most 72 UTF-8 bytes. Confirm it exactly.');return;
    }
    setBusy(true);setError('');
    try {
      await api.post('/account/password',{currentPassword:current,newPassword:next,confirmation:confirm});
      await clearSession();router.replace({pathname:'/login',params:{changed:'1'}});
    } catch(e) {setError(errorText(e,'Unable to change password.'));} finally {setBusy(false);}
  }
  return <Screen><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Button title="Back" secondary onPress={()=>router.back()}/><Text style={styles.title}>Change password</Text>
      <Label muted>Changing your password signs you out on every device.</Label>
      <Card><Label>Current password</Label><Field value={current} onChangeText={setCurrent} secureTextEntry={!visible} autoCapitalize="none" autoComplete="current-password"/>
        <Label>New password</Label><Field value={next} onChangeText={setNext} secureTextEntry={!visible} autoCapitalize="none" autoComplete="new-password"/>
        <Label>Confirm new password</Label><Field value={confirm} onChangeText={setConfirm} secureTextEntry={!visible} autoCapitalize="none" autoComplete="new-password"/>
        <Button title={visible?'Hide passwords':'Show passwords'} secondary onPress={()=>setVisible(!visible)}/>
        <Label muted>Use at least 12 characters and no more than 72 UTF-8 bytes.</Label>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Button title="Change password" busy={busy} onPress={()=>void submit()}/>
      </Card>
    </ScrollView>
  </KeyboardAvoidingView></Screen>;
}
