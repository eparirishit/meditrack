'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { scanMedicine, type ScannedMedicineResult } from '@/lib/medicine-ai';
import { prepareScanPhoto } from '@/lib/scan-photo';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Text } from '@astryxdesign/core/Text';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';

interface MedicineScannerProps {
  userId: string;
  onScanComplete: (data: ScannedMedicineResult) => void;
  onClose: () => void;
}

export default function MedicineScanner({
  userId,
  onScanComplete,
  onClose,
}: MedicineScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraState, setCameraState] = useState<
    'starting' | 'ready' | 'unavailable'
  >('starting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestVersion = useRef(0);

  const stopTracks = useCallback(() => {
    requestVersion.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopTracks();
    const version = requestVersion.current;

    try {
      let mediaStream: MediaStream | undefined;
      try {
        mediaStream = await navigator.mediaDevices?.getUserMedia?.({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
      } catch {
        if (version !== requestVersion.current) return;
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (version !== requestVersion.current) {
        mediaStream?.getTracks().forEach((track) => track.stop());
        return;
      }
      if (!mediaStream) {
        setCameraState('unavailable');
        return;
      }
      streamRef.current = mediaStream;
      setCameraState('ready');
    } catch {
      if (version === requestVersion.current) setCameraState('unavailable');
    }
  }, [stopTracks]);

  useEffect(() => {
    const version = requestVersion.current;
    queueMicrotask(() => {
      if (version === requestVersion.current) void startCamera();
    });
    return stopTracks;
  }, [startCamera, stopTracks]);

  useEffect(() => {
    if (cameraState === 'ready' && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraState]);

  const handleOpenChange = (open: boolean) => {
    if (open) return;
    stopTracks();
    onClose();
  };

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedImage(dataUrl);
    setErrorMessage(null);
    stopTracks();
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const version = ++requestVersion.current;
    setPreparingPhoto(true);
    setErrorMessage(null);
    try {
      const image = await prepareScanPhoto(file);
      if (version !== requestVersion.current) return;
      setPreparingPhoto(false);
      setCapturedImage(image);
      stopTracks();
    } catch (error) {
      if (version !== requestVersion.current) return;
      setPreparingPhoto(false);
      if (!streamRef.current && cameraState === 'starting') setCameraState('unavailable');
      setErrorMessage(
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : 'Could not open this photo. Please choose another file.'
      );
    }
  };

  const handleRetake = async () => {
    setCapturedImage(null);
    setErrorMessage(null);
    setCameraState('starting');
    await startCamera();
  };

  const handleExtract = async () => {
    if (!capturedImage || scanning || preparingPhoto) return;
    const version = ++requestVersion.current;
    setScanning(true);
    setErrorMessage(null);

    try {
      const extracted = await scanMedicine(capturedImage, userId);
      if (version !== requestVersion.current) return;
      onScanComplete(extracted);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not extract details from this photo. Try a clearer angle.'
      );
    } finally {
      if (version === requestVersion.current) setScanning(false);
    }
  };

  return (
    <Dialog
      isOpen
      onOpenChange={handleOpenChange}
      width={540}
      maxHeight="90dvh"
      purpose="info"
    >
      <DialogHeader
        title="Scan Medicine Packaging"
        subtitle="Take or upload a packaging photo. Extract Details sends it to the AI provider."
        onOpenChange={handleOpenChange}
        hasDivider
      />

      <VStack gap={4} paddingBlockStart={4}>
        {errorMessage && <Banner status="error" title={errorMessage} />}

        {capturedImage ? (
          <VStack gap={3}>
            <VStack className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={capturedImage}
                alt="Captured medicine packaging"
                className="w-full h-full object-contain"
              />
            </VStack>

            <HStack gap={2} justify="between" wrap="wrap">
              <Button
                variant="secondary"
                label="Retake Photo"
                icon={<RefreshCw className="w-4 h-4" />}
                isDisabled={scanning || preparingPhoto}
                onClick={handleRetake}
              />
              <HStack gap={2}>
                <Button
                  variant="secondary"
                  label="Choose Different File"
                  icon={<Upload className="w-4 h-4" />}
                  isDisabled={scanning || preparingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                />
                <Button
                  variant="primary"
                  label={scanning ? 'Extracting...' : 'Extract Details'}
                  icon={<Sparkles className="w-4 h-4" />}
                  isLoading={scanning}
                  isDisabled={preparingPhoto}
                  onClick={handleExtract}
                />
              </HStack>
            </HStack>
          </VStack>
        ) : cameraState === 'unavailable' ? (
          <VStack gap={4} className="rounded-lg border border-border bg-muted p-6">
            <EmptyState
              isCompact
              title="Camera access unavailable"
              description="Allow browser camera permission to shoot directly, or upload a packaging photo from your device."
              icon={<Camera className="w-7 h-7 text-accent" />}
              actions={
                <HStack gap={2} wrap="wrap" justify="center">
                  <Button
                    variant="secondary"
                    label="Retry Camera"
                    icon={<RefreshCw className="w-4 h-4" />}
                    isDisabled={preparingPhoto}
                    onClick={handleRetake}
                  />
                  <Button
                    variant="primary"
                    label="Upload Photo"
                    icon={<Upload className="w-4 h-4" />}
                    isLoading={preparingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                  />
                </HStack>
              }
            />
          </VStack>
        ) : (
          <VStack gap={3}>
            {cameraState === 'starting' && (
              <Text role="status" className="sr-only">Starting camera</Text>
            )}
            <VStack
              aria-busy={cameraState === 'starting'}
              className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border border-border bg-inverted"
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => {
                  videoRef.current?.play().catch(() => undefined);
                }}
                className="w-full h-full object-cover"
              />

              {cameraState === 'starting' ? (
                <VStack className="absolute inset-0 pointer-events-none">
                  <Skeleton radius="none" />
                </VStack>
              ) : (
                <VStack className="absolute inset-6 pointer-events-none border border-on-dark/30 rounded-md">
                  <motion.div
                    animate={{ opacity: [0.35, 0.85, 0.35] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-full h-0.5 bg-accent mt-auto mb-auto"
                  />
                </VStack>
              )}
            </VStack>

            <HStack gap={2} justify="between" align="center" wrap="wrap">
              <Text type="supporting" color="secondary">
                Frame the medicine name and expiry date clearly.
              </Text>
              <HStack gap={2}>
                <Button
                  variant="secondary"
                  label="Upload Photo"
                  icon={<Upload className="w-4 h-4" />}
                  isLoading={preparingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                />
                <Button
                  variant="primary"
                  label="Capture Photo"
                  icon={<Camera className="w-4 h-4" />}
                  isDisabled={cameraState !== 'ready' || preparingPhoto}
                  onClick={handleCapture}
                />
              </HStack>
            </HStack>
          </VStack>
        )}

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
        />
        <canvas ref={canvasRef} className="hidden" />
      </VStack>
    </Dialog>
  );
}
