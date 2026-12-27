import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { useChat } from '../../src/features/chat/useChat';
import { pushEnabled, registerPush } from '../../src/features/notifications/push';
import { api } from '../../src/services/api';
import type { Preferences } from '../../src/types';
import { Screen, Button, Card, Field, Label, styles, colors } from '../../src/components/Screen';
import type { Message } from '../../src/types';

export default function Chat() {
  const { session } = useAuth();
  const [focused, setFocused] = useState(false), [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Message | null>(null), [editText, setEditText] = useState('');
  const [panel, setPanel] = useState<'members'|'clear'|null>(null), [confirm, setConfirm] = useState('');
  const [sending, setSending] = useState(false), [notice, setNotice] = useState('');
  const list = useRef<FlatList<Message>>(null);
  const player = useAudioPlayer(require('../../assets/message.wav'));
  const sound = useRef(true);
  const incoming = useCallback(() => {
    if (sound.current) void player.seekTo(0).then(() => player.play()).catch(() => {});
  }, [player]);
  const chat = useChat(focused, incoming);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    void api.get<Preferences>('/settings').then(r=>{sound.current=r.data.soundEnabled;}).catch(()=>{});
    return () => setFocused(false);
  }, []));
  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    void pushEnabled().then(async enabled => { if (enabled) await registerPush(false, true); }).catch(() => {});
    void api.get<Preferences>('/settings').then(r => { sound.current = r.data.soundEnabled; }).catch(() => {});
  }, []);
  async function send() {
    if (!draft.trim() || sending) return;
    const text = draft; setSending(true);
    if (await chat.send(text)) { setDraft(''); list.current?.scrollToOffset({offset:0,animated:true}); }
    setSending(false);
  }
  function actions(m: Message) {
    if (m.deletedAt || (m.sender.id !== session?.user.id && session?.user.role !== 'admin')) return;
    Alert.alert('Message actions', undefined, [
      {text:'Edit', onPress:() => { setEditing(m); setEditText(m.content); }},
      {text:'Delete', style:'destructive', onPress:() => Alert.alert('Delete message?', 'Everyone will see that this message was deleted.', [
        {text:'Cancel',style:'cancel'}, {text:'Delete',style:'destructive',onPress:() => void chat.change(m,null).then(ok => {if(ok)setNotice('Message deleted.');})}
      ])}, {text:'Cancel',style:'cancel'}
    ]);
  }
  async function saveEdit() {
    if (!editing || !editText.trim()) return;
    if (await chat.change(editing,editText)) { setEditing(null); setNotice('Message updated.'); }
  }
  async function clear() {
    if (confirm !== 'DELETE ALL') return;
    if (await chat.clear()) { setPanel(null);setConfirm('');setNotice('All group messages were deleted.'); }
  }
  useEffect(() => { if (!notice) return; const t=setTimeout(() => setNotice(''),3500);return () => clearTimeout(t); }, [notice]);
  return <Screen><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={{paddingHorizontal:16,paddingVertical:12,borderBottomWidth:1,borderColor:colors.border,gap:8}}>
      <View style={styles.row}><View style={{flex:1}}><Text style={styles.title}>Commons</Text>
        <Label muted>{chat.connected?'● Connected':'○ Reconnecting'} · {chat.members.filter(m=>m.online).length} online{chat.unread>0?' · '+chat.unread+' unread':''}</Label></View>
        <Pressable accessibilityRole="button" onPress={()=>setPanel('members')} style={{padding:8}}><Label>Members</Label></Pressable>
        <Pressable accessibilityRole="button" onPress={()=>router.push('/profile')} style={{padding:8}}><Label>Profile</Label></Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={()=>{setConfirm('');setPanel('clear');}}><Text style={{color:colors.muted,fontSize:13}}>Delete all group messages</Text></Pressable>
    </View>
    {!!chat.error && <Pressable onPress={()=>{chat.setError('');void chat.sync();}}><Text style={[styles.error,{padding:10}]}>{chat.error} · Retry</Text></Pressable>}
    {!!notice && <Text accessibilityRole="alert" style={{color:colors.accent,paddingHorizontal:16,paddingVertical:6}}>{notice}</Text>}
    {chat.loading ? <View style={{padding:20}}><Label muted>Loading conversation…</Label></View> :
      <FlatList ref={list} style={{flex:1}} inverted data={[...chat.messages].reverse()} keyExtractor={m=>m.id}
        keyboardShouldPersistTaps="handled" onEndReached={()=>void chat.loadOlder()} onEndReachedThreshold={.3}
        contentContainerStyle={{padding:14,gap:10}} ListEmptyComponent={<Label muted>No messages yet. Start the conversation.</Label>}
        ListFooterComponent={chat.cursor?<Button title={chat.busy?'Loading…':'Load older messages'} secondary busy={chat.busy} onPress={()=>void chat.loadOlder()}/>:null}
        renderItem={({item:m})=>{
          const mine=m.sender.id===session?.user.id;
          return <Pressable onLongPress={()=>actions(m)} accessibilityHint="Hold for message actions"
            style={{alignSelf:mine?'flex-end':'flex-start',maxWidth:'88%',backgroundColor:mine?colors.mine:colors.panel,borderRadius:16,padding:12,gap:4}}>
            <Text style={{color:colors.accent,fontWeight:'700',fontSize:13}}>{mine?'You':m.sender.displayName}</Text>
            <Label muted={!!m.deletedAt}>{m.deletedAt?'This message was deleted':m.content}</Label>
            <Text style={{color:colors.muted,fontSize:11}}>{new Date(m.createdAt).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}{m.editedAt?' · Edited':''}</Text>
            {!m.deletedAt && (mine || session?.user.role==='admin') && <Pressable onPress={()=>actions(m)}><Text style={{color:colors.muted,fontSize:12}}>Message actions</Text></Pressable>}
          </Pressable>;
        }}/>}
    {!!Object.keys(chat.typing).length && <Text style={{color:colors.muted,paddingHorizontal:16}}>{Object.values(chat.typing).join(', ')} typing…</Text>}
    <View style={{padding:12,borderTopWidth:1,borderColor:colors.border,gap:8}}>
      <Field multiline maxLength={4000} placeholder="Write a message…" value={draft} onChangeText={t=>{setDraft(t);chat.sendTyping(!!t);}} style={{maxHeight:120}}/>
      <Button title="Send message" busy={sending} disabled={!draft.trim() || chat.generation<0} onPress={()=>void send()}/>
    </View>
  </KeyboardAvoidingView>
  <Modal visible={!!editing || !!panel} transparent animationType="fade" onRequestClose={()=>{setEditing(null);setPanel(null);}}>
    <View style={{flex:1,backgroundColor:'#0009',justifyContent:'center',padding:20}}>
      <Card>{editing ? <>
        <Text style={styles.title}>Edit message</Text><Field multiline maxLength={4000} value={editText} onChangeText={setEditText}/>
        <Button title="Save" disabled={!editText.trim()} onPress={()=>void saveEdit()}/><Button title="Cancel" secondary onPress={()=>setEditing(null)}/>
      </> : panel==='members' ? <>
        <Text style={styles.title}>Group members</Text><ScrollView style={{maxHeight:350}}>{chat.members.map(m=><Text key={m.id} style={[styles.text,{paddingVertical:8}]}>{m.online?'●':'○'} {m.displayName}</Text>)}</ScrollView>
        <Button title="Close" secondary onPress={()=>setPanel(null)}/>
      </> : <>
        <Text style={styles.title}>Delete all messages?</Text><Label muted>This permanently deletes the entire group history for everyone.</Label>
        <Label>Type DELETE ALL to confirm</Label><Field value={confirm} onChangeText={setConfirm} autoCapitalize="characters"/>
        <Button title="Delete all messages" danger disabled={confirm!=='DELETE ALL'} onPress={()=>void clear()}/>
        <Button title="Cancel" secondary onPress={()=>setPanel(null)}/>
      </>}</Card>
    </View>
  </Modal></Screen>;
}
