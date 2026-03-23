import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import { uploadVoice } from '../services/api';

export default function VoiceScreen() {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{
    transcript: string;
    summary: string;
    note_id: string;
  } | null>(null);
  const [duration, setDuration] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Please grant microphone access to record voice notes.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(newRecording);
      setIsRecording(true);
      setResult(null);
      setDuration(0);

      intervalRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', 'Failed to start recording.');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    setIsRecording(false);
    setProcessing(true);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        const response = await uploadVoice(uri, 'recording.wav');
        setResult(response);
      }
    } catch (error) {
      console.error('Failed to process recording:', error);
      Alert.alert('Error', 'Failed to process voice recording. Make sure the backend is running.');
    } finally {
      setProcessing(false);
    }
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Voice Notes</Text>
        <Text style={styles.subtitle}>
          Record your thoughts — they'll be transcribed, summarized, and saved as a note.
        </Text>

        {/* Recording visualization */}
        <View style={styles.recordingArea}>
          {isRecording && (
            <>
              <View style={styles.pulseOuter}>
                <View style={styles.pulseInner} />
              </View>
              <Text style={styles.durationText}>{formatDuration(duration)}</Text>
              <Text style={styles.recordingLabel}>Recording...</Text>
            </>
          )}

          {processing && (
            <>
              <ActivityIndicator size="large" color="#6C63FF" />
              <Text style={styles.processingText}>Processing your voice note...</Text>
            </>
          )}

          {!isRecording && !processing && !result && (
            <>
              <Text style={styles.micIcon}>🎤</Text>
              <Text style={styles.instructionText}>Tap the button below to start recording</Text>
            </>
          )}

          {result && (
            <View style={styles.resultContainer}>
              <Text style={styles.resultSuccess}>✓ Voice note saved!</Text>

              <View style={styles.resultSection}>
                <Text style={styles.resultLabel}>Transcript</Text>
                <Text style={styles.resultText}>{result.transcript}</Text>
              </View>

              <View style={styles.resultSection}>
                <Text style={styles.resultLabel}>Summary</Text>
                <Text style={styles.resultText}>{result.summary}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Record button */}
        <TouchableOpacity
          style={[
            styles.recordButton,
            isRecording && styles.recordButtonActive,
            processing && styles.recordButtonDisabled,
          ]}
          onPress={isRecording ? stopRecording : startRecording}
          disabled={processing}
        >
          <View style={[styles.recordButtonInner, isRecording && styles.recordButtonInnerActive]}>
            {isRecording ? (
              <View style={styles.stopIcon} />
            ) : (
              <View style={styles.micCircle} />
            )}
          </View>
        </TouchableOpacity>

        <Text style={styles.buttonLabel}>
          {isRecording ? 'Tap to stop' : processing ? 'Processing...' : 'Tap to record'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 40,
  },
  recordingArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  pulseOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(108, 99, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  pulseInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(108, 99, 255, 0.4)',
  },
  durationText: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
    marginBottom: 8,
  },
  recordingLabel: {
    color: '#ff4444',
    fontSize: 14,
    fontWeight: '600',
  },
  processingText: {
    color: '#888',
    fontSize: 14,
    marginTop: 16,
  },
  micIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  instructionText: {
    color: '#888',
    fontSize: 14,
  },
  resultContainer: {
    width: '100%',
    flex: 1,
  },
  resultSuccess: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 20,
  },
  resultSection: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  resultLabel: {
    color: '#6C63FF',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  resultText: {
    color: '#ddd',
    fontSize: 14,
    lineHeight: 20,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#6C63FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  recordButtonActive: {
    borderColor: '#ff4444',
  },
  recordButtonDisabled: {
    borderColor: '#333',
    opacity: 0.5,
  },
  recordButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#6C63FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordButtonInnerActive: {
    backgroundColor: '#ff4444',
    borderRadius: 8,
    width: 32,
    height: 32,
  },
  stopIcon: {
    width: 20,
    height: 20,
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  micCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  buttonLabel: {
    color: '#888',
    fontSize: 13,
    marginBottom: Platform.OS === 'ios' ? 40 : 24,
  },
});
