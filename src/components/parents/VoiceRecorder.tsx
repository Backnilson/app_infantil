import { useCallback, useEffect, useRef, useState } from 'react';
import { audioManager } from '../../services/audioManager';

export interface VoiceRecordingResult {
  blob: Blob;
  durationSec: number;
}

export interface VoiceRecorderProps {
  value: VoiceRecordingResult | null;
  onChange: (result: VoiceRecordingResult | null) => void;
  maxDurationSec?: number;
}

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

function detectSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return '';
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore browser-specific errors on unsupported MIME checks
    }
  }
  return '';
}

function getFriendlyRecorderError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: string }).name);
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Permissão do microfone negada. Você pode liberar o microfone nas configurações do navegador ou salvar apenas com a foto (o app usará a voz padrão em português).';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'Nenhum microfone encontrado neste dispositivo. Você ainda pode salvar o item apenas com a foto (usando a voz padrão).';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'O microfone está sendo usado por outro aplicativo. Feche o outro app e tente novamente, ou salve apenas com a foto.';
    }
    if (name === 'SecurityError') {
      return 'A gravação de voz exige uma conexão segura (HTTPS). Você pode salvar este cartão só com a foto por enquanto e gravar a voz depois.';
    }
  }
  return 'Não foi possível acessar o microfone agora. Você pode salvar o cartão apenas com a foto (o app usará a voz padrão em português).';
}

export function VoiceRecorder({
  value,
  onChange,
  maxDurationSec = 10,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<number | null>(null);
  const isUnmountedRef = useRef<boolean>(false);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const clearTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const stopStreamTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track teardown errors
        }
      });
      streamRef.current = null;
    }
  }, []);

  const stopPreview = useCallback(() => {
    if (previewAudioRef.current) {
      try {
        previewAudioRef.current.pause();
        previewAudioRef.current.currentTime = 0;
        previewAudioRef.current.src = '';
      } catch {
        // Ignore teardown errors
      }
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if (!isUnmountedRef.current) {
      setIsPlayingPreview(false);
    }
  }, []);

  const stopRecording = useCallback(() => {
    clearTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopStreamTracks();
        if (!isUnmountedRef.current) {
          setIsRecording(false);
        }
      }
    } else {
      stopStreamTracks();
      if (!isUnmountedRef.current) {
        setIsRecording(false);
      }
    }
  }, [clearTimer, stopStreamTracks]);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      clearTimer();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.ondataavailable = null;
          recorder.onstop = null;
          recorder.onerror = null;
          recorder.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      mediaRecorderRef.current = null;
      stopStreamTracks();
      stopPreview();
    };
  }, [clearTimer, stopPreview, stopStreamTracks]);

  useEffect(() => {
    stopPreview();
  }, [value, stopPreview]);

  const startRecording = useCallback(async () => {
    setErrorMessage(null);
    stopPreview();
    audioManager.stopAll();

    if (!isSupported) {
      setErrorMessage(
        'Gravação de microfone indisponível neste endereço (exige HTTPS ou navegador compatível). Você pode salvar apenas com a foto e usar a voz padrão em português.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (isUnmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = detectSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearTimer();
        stopStreamTracks();
        mediaRecorderRef.current = null;
        if (!isUnmountedRef.current) {
          setIsRecording(false);
          setErrorMessage(
            'Ocorreu um erro durante a gravação. Tente gravar novamente ou salve apenas com a foto.',
          );
        }
      };

      recorder.onstop = () => {
        clearTimer();
        stopStreamTracks();
        mediaRecorderRef.current = null;

        if (isUnmountedRef.current) {
          return;
        }

        setIsRecording(false);

        const rawDuration = (Date.now() - startTimeRef.current) / 1000;
        const durationSec = Math.max(
          0.1,
          Math.min(maxDurationSec, Number(rawDuration.toFixed(1))),
        );

        if (chunksRef.current.length > 0) {
          const finalType =
            recorder.mimeType || mimeType || chunksRef.current[0].type || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: finalType });
          chunksRef.current = [];
          if (blob.size > 0) {
            onChange({ blob, durationSec });
            return;
          }
        }

        setErrorMessage(
          'Nenhum áudio foi captado. Tente falar mais perto do microfone.',
        );
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start(100);

      timerIntervalRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        if (elapsed >= maxDurationSec) {
          setElapsedSec(maxDurationSec);
          stopRecording();
        } else {
          setElapsedSec(elapsed);
        }
      }, 100);
    } catch (err) {
      stopStreamTracks();
      if (!isUnmountedRef.current) {
        setIsRecording(false);
        setErrorMessage(getFriendlyRecorderError(err));
      }
    }
  }, [
    clearTimer,
    isSupported,
    maxDurationSec,
    onChange,
    stopPreview,
    stopRecording,
    stopStreamTracks,
  ]);

  const handleTogglePreview = useCallback(() => {
    if (!value) return;

    if (isPlayingPreview) {
      stopPreview();
      return;
    }

    audioManager.stopAll();
    const url = URL.createObjectURL(value.blob);
    const audio = new Audio(url);
    audio.preload = 'auto';

    previewUrlRef.current = url;
    previewAudioRef.current = audio;

    const handleFinish = () => {
      stopPreview();
    };

    audio.addEventListener('ended', handleFinish);
    audio.addEventListener('error', handleFinish);

    setIsPlayingPreview(true);
    audio.play().catch(() => {
      stopPreview();
      if (!isUnmountedRef.current) {
        setErrorMessage('Não foi possível reproduzir a prévia deste áudio.');
      }
    });
  }, [isPlayingPreview, stopPreview, value]);

  const progressPercent = Math.min(100, (elapsedSec / maxDurationSec) * 100);

  return (
    <div className="rounded-sm border border-outline-variant bg-surface-container-low p-3.5 sm:p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="material-symbols-outlined text-lg text-primary shrink-0"
            aria-hidden="true"
          >
            mic
          </span>
          <span className="font-body text-body-md font-bold text-on-surface truncate">
            Voz da Família (opcional)
          </span>
        </div>
        <span className="font-body text-label-md text-on-surface-variant tabular-nums shrink-0">
          {isRecording
            ? `${elapsedSec.toFixed(1)}s / ${maxDurationSec.toFixed(1)}s`
            : value
              ? `Gravado: ${value.durationSec.toFixed(1)}s`
              : `Máx. ${maxDurationSec}s`}
        </span>
      </div>

      {!isSupported && !errorMessage && (
        <div
          role="status"
          className="rounded-sm bg-tertiary-container/60 border border-warning/30 px-3 py-2.5 text-body-md text-on-tertiary-container flex items-start gap-2"
        >
          <span
            className="material-symbols-outlined text-lg text-warning shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <p className="text-xs sm:text-sm leading-snug">
            O microfone exige HTTPS neste navegador. Sem problemas: você pode salvar
            este cartão apenas com a foto e o app usará a voz padrão em português.
          </p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-sm bg-error/10 border border-error/30 px-3 py-2.5 text-on-surface flex items-start gap-2"
        >
          <span
            className="material-symbols-outlined text-lg text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            warning
          </span>
          <p className="text-xs sm:text-sm leading-snug">{errorMessage}</p>
        </div>
      )}

      {isRecording ? (
        <div className="flex flex-col gap-3">
          <div className="w-full h-2 rounded-full bg-surface-variant overflow-hidden">
            <div
              className="h-full bg-error transition-[width] duration-100 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-error font-body text-body-md font-bold">
              <span
                className="w-3 h-3 rounded-full bg-error animate-pulse shrink-0"
                aria-hidden="true"
              />
              <span>Gravando... fale a pergunta</span>
            </div>

            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-error text-on-primary font-body text-body-md font-bold hover:brightness-105 cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                stop_circle
              </span>
              <span>Parar</span>
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePreview}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm bg-primary-container text-on-primary-container font-body text-label-md font-bold hover:brightness-95 cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-base icon-filled"
              aria-hidden="true"
            >
              {isPlayingPreview ? 'stop' : 'volume_up'}
            </span>
            <span>{isPlayingPreview ? 'Parar' : 'Ouvir prévia'}</span>
          </button>

          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={!isSupported}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm bg-surface border border-outline-variant text-on-surface font-body text-label-md font-bold hover:bg-surface-container disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              mic
            </span>
            <span>Regravar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopPreview();
              onChange(null);
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-sm text-on-surface-variant hover:text-error hover:bg-error/10 font-body text-label-md cursor-pointer ml-auto"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              delete
            </span>
            <span>Remover</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="font-body text-xs sm:text-sm text-on-surface-variant">
            Grave sua voz perguntando (ex.: &ldquo;Cadê o Papai?&rdquo;). Se pular, o
            app usa a voz padrão.
          </p>
          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={!isSupported}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              mic
            </span>
            <span>Gravar voz</span>
          </button>
        </div>
      )}
    </div>
  );
}
