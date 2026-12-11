/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { AIService } from "../services/api";

interface UseVoiceInputOptions {
  language: string;
  onTranscript: (text: string) => void;
}

export function useVoiceInput({ language, onTranscript }: UseVoiceInputOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const isAr = language === "ar";

  const cleanupMedia = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
      cleanupMedia();
    };
  }, [stopListening, cleanupMedia]);

  const startMediaRecorderFallback = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceError(
        isAr
          ? "المتصفح لا يدعم تسجيل الصوت أو الوصول للميكروفون."
          : "Your browser does not support microphone audio capture."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        cleanupMedia();
        setIsListening(false);

        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const dataUrl: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Audio read failed"));
            reader.readAsDataURL(blob);
          });
          const res = await AIService.transcribeAudio(dataUrl, mimeType.split(";")[0], language);
          if (res.text && res.text.trim()) {
            onTranscriptRef.current(res.text.trim());
            setVoiceError(null);
          } else {
            setVoiceError(isAr ? "لم يتم التقاط كلام واضح، حاول مجدداً." : "No clear speech detected.");
          }
        } catch (err: any) {
          setVoiceError(err?.message || (isAr ? "تعذر تحويل الصوت إلى نص." : "Transcription failed."));
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
      setVoiceError(null);
    } catch (err: any) {
      cleanupMedia();
      setIsListening(false);
      setVoiceError(
        err?.name === "NotAllowedError"
          ? isAr
            ? "يرجى السماح بصلاحية الميكروفون من المتصفح."
            : "Please grant microphone permission in your browser."
          : isAr
          ? "تعذر تشغيل الميكروفون."
          : "Could not access microphone."
      );
    }
  }, [cleanupMedia, isAr, language]);

  const toggleListening = useCallback(() => {
    setVoiceError(null);
    if (isListening) {
      stopListening();
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = isAr ? "ar-EG" : "en-US";
        rec.interimResults = false;
        rec.maxAlternatives = 1;

        rec.onresult = (event: any) => {
          const transcript = String(event?.results?.[0]?.[0]?.transcript || "").trim();
          if (transcript) {
            onTranscriptRef.current(transcript);
          }
        };

        rec.onerror = (event: any) => {
          const code = String(event?.error || "");
          recognitionRef.current = null;
          setIsListening(false);
          if (code === "not-allowed" || code === "service-not-allowed") {
            setVoiceError(isAr ? "تم رفض صلاحية الميكروفون." : "Microphone permission denied.");
            return;
          }
          // Fall back to MediaRecorder + Gemini free transcription if browser Speech API fails
          if (code === "network" || code === "language-not-supported" || code === "audio-capture") {
            void startMediaRecorderFallback();
          }
        };

        rec.onend = () => {
          recognitionRef.current = null;
          setIsListening(false);
        };

        recognitionRef.current = rec;
        rec.start();
        setIsListening(true);
        return;
      } catch {
        recognitionRef.current = null;
      }
    }

    void startMediaRecorderFallback();
  }, [isAr, isListening, startMediaRecorderFallback, stopListening]);

  return {
    isListening,
    isTranscribing,
    voiceError,
    toggleListening,
    stopListening
  };
}
