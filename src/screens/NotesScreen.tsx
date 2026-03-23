import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { listNotes, createNote, deleteNote } from '../services/api';
import { Note } from '../types';

export default function NotesScreen() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  const fetchNotes = async () => {
    try {
      const data = await listNotes();
      setNotes(data);
    } catch (error) {
      console.error('Failed to fetch notes:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchNotes();
    }, [])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchNotes();
    setRefreshing(false);
  };

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) return;
    setLoading(true);
    try {
      await createNote(title.trim(), content.trim());
      setTitle('');
      setContent('');
      setShowCreate(false);
      await fetchNotes();
    } catch (error) {
      Alert.alert('Error', 'Failed to create note. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (noteId: string) => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNote(noteId);
            await fetchNotes();
            setSelectedNote(null);
          } catch (error) {
            Alert.alert('Error', 'Failed to delete note.');
          }
        },
      },
    ]);
  };

  const renderNoteItem = ({ item }: { item: Note }) => (
    <TouchableOpacity style={styles.noteCard} onPress={() => setSelectedNote(item)}>
      <View style={styles.noteHeader}>
        <Text style={styles.noteTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={[styles.sourceTag, item.source === 'voice' && styles.voiceTag]}>
          <Text style={styles.sourceTagText}>
            {item.source === 'voice' ? '🎤' : '📝'}
          </Text>
        </View>
      </View>
      {item.summary && (
        <Text style={styles.noteSummary} numberOfLines={2}>
          {item.summary}
        </Text>
      )}
      <Text style={styles.noteDate}>
        {new Date(item.created_at).toLocaleDateString()}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Notes</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowCreate(true)}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={renderNoteItem}
        contentContainerStyle={styles.notesList}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyTitle}>No notes yet</Text>
            <Text style={styles.emptySubtitle}>
              Add your first note to start building your personal knowledge base.
            </Text>
          </View>
        }
      />

      {/* Create Note Modal */}
      <Modal visible={showCreate} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Note</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.titleInput}
              placeholder="Title"
              placeholderTextColor="#666"
              value={title}
              onChangeText={setTitle}
              maxLength={500}
            />

            <TextInput
              style={styles.contentInput}
              placeholder="Write your note..."
              placeholderTextColor="#666"
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.saveButton, (!title.trim() || !content.trim()) && styles.saveButtonDisabled]}
              onPress={handleCreate}
              disabled={!title.trim() || !content.trim() || loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Save Note</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* View Note Modal */}
      <Modal visible={!!selectedNote} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {selectedNote?.title}
              </Text>
              <TouchableOpacity onPress={() => setSelectedNote(null)}>
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
            </View>

            {selectedNote?.summary && (
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Summary</Text>
                <Text style={styles.summaryText}>{selectedNote.summary}</Text>
              </View>
            )}

            <View style={styles.contentBox}>
              <Text style={styles.noteContentText}>{selectedNote?.content}</Text>
            </View>

            <View style={styles.noteMetaRow}>
              <Text style={styles.noteMeta}>
                Source: {selectedNote?.source === 'voice' ? '🎤 Voice' : '📝 Manual'}
              </Text>
              <Text style={styles.noteMeta}>
                {selectedNote && new Date(selectedNote.created_at).toLocaleString()}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => selectedNote && handleDelete(selectedNote.id)}
            >
              <Text style={styles.deleteButtonText}>Delete Note</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a2e',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  addButton: {
    backgroundColor: '#6C63FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  notesList: {
    padding: 16,
  },
  noteCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  sourceTag: {
    backgroundColor: '#2a2a4a',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  voiceTag: {
    backgroundColor: '#3a2a4a',
  },
  sourceTagText: {
    fontSize: 12,
  },
  noteSummary: {
    color: '#aaa',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  noteDate: {
    color: '#666',
    fontSize: 11,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 80,
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#141425',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    marginRight: 16,
  },
  cancelText: {
    color: '#6C63FF',
    fontSize: 15,
    fontWeight: '600',
  },
  titleInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#fff',
    marginBottom: 12,
  },
  contentInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#fff',
    minHeight: 150,
    marginBottom: 16,
  },
  saveButton: {
    backgroundColor: '#6C63FF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: Platform.OS === 'ios' ? 20 : 0,
  },
  saveButtonDisabled: {
    backgroundColor: '#333',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryBox: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#6C63FF',
  },
  summaryLabel: {
    color: '#6C63FF',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  summaryText: {
    color: '#ddd',
    fontSize: 14,
    lineHeight: 20,
  },
  contentBox: {
    flex: 1,
    marginBottom: 12,
  },
  noteContentText: {
    color: '#ccc',
    fontSize: 15,
    lineHeight: 22,
  },
  noteMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  noteMeta: {
    color: '#666',
    fontSize: 12,
  },
  deleteButton: {
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ff4444',
    marginBottom: Platform.OS === 'ios' ? 20 : 0,
  },
  deleteButtonText: {
    color: '#ff4444',
    fontSize: 15,
    fontWeight: '600',
  },
});
