'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { scanMedicine, type ScannedMedicineResult } from '@/lib/medicine-ai';
import { encodeScanPhoto, prepareScanPhoto } from '@/lib/scan-photo';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Heading } from '@astryxdesign/core/Heading';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Text } from '@astryxdesign/core/Text';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';

interface MedicineScannerProps {
  userId: string;
  onScanComplete: (data: ScannedMedicineResult, photo: string) => void;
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
    try {
      setCapturedImage(encodeScanPhoto(canvas, 0.85));
      setErrorMessage(null);
      stopTracks();
    } catch {
      setErrorMessage('Could not prepare this scan photo. Retake it or upload a different photo.');
    }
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
      onScanComplete(extracted, capturedImage);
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

  const cameraUnavailable = !capturedImage && cameraState === 'unavailable';

  return (
    <Dialog
      isOpen
      onOpenChange={handleOpenChange}
      width={720}
      maxHeight="92dvh"
      padding={0}
      purpose="info"
    >
      <Layout
        padding={4}
        header={
          <DialogHeader
            title="Scan Medicine Packaging"
            subtitle="Take or upload a clear photo of the medicine label."
            onOpenChange={handleOpenChange}
            endContentEdgeCompensation="inline"
            hasDivider
            className="pb-4"
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3} paddingBlock={4}>
              {errorMessage && <Banner status="error" title={errorMessage} />}
              {cameraState === 'starting' && !capturedImage && (
                <Text role="status" className="sr-only">Starting camera</Text>
              )}

              <HStack gap={3} align="stretch" className="flex-col sm:flex-row">
                {cameraUnavailable ? (
                  <VStack
                    justify="center"
                    padding={4}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-muted"
                  >
                    <EmptyState
                      isCompact
                      title="Camera access unavailable"
                      description="Upload a photo from your device or retry the camera."
                      icon={<Camera aria-hidden="true" className="size-7 text-accent" />}
                    />
                  </VStack>
                ) : (
                  <VStack
                    aria-busy={!capturedImage && cameraState === 'starting'}
                    className="relative aspect-4/3 min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-muted"
                  >
                    {capturedImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={capturedImage}
                        alt="Captured medicine packaging"
                        className="absolute inset-0 size-full object-contain"
                      />
                    ) : (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          aria-label="Live camera preview"
                          onLoadedMetadata={() => {
                            videoRef.current?.play().catch(() => undefined);
                          }}
                          className="absolute inset-0 size-full object-cover"
                        />
                        {cameraState === 'starting' ? (
                          <VStack className="pointer-events-none absolute inset-0">
                            <Skeleton radius="none" />
                          </VStack>
                        ) : (
                          <VStack
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-6 rounded-md border border-on-dark/60"
                          />
                        )}
                      </>
                    )}
                  </VStack>
                )}

                <VStack gap={2} padding={3} className="shrink-0 rounded-lg bg-muted sm:w-48">
                  <Heading level={3}>{capturedImage ? 'Review your photo' : 'What to include'}</Heading>
                  <Text type="supporting">
                    {capturedImage
                      ? 'Check that the product name, composition, expiry date, and manufacturer are readable.'
                      : 'Get close enough to read the packaging. Include the product name, composition, and expiry label where visible.'}
                  </Text>
                  <Text type="supporting" color="secondary">
                    Extract Details sends the photo to the AI provider. Saving the medicine keeps the photo in your private cabinet.
                  </Text>
                </VStack>
              </HStack>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
              />
              <canvas ref={canvasRef} className="hidden" />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={4}>
            <HStack gap={2} justify="end" className="max-sm:grid max-sm:grid-cols-2">
              {(capturedImage || cameraUnavailable) && (
                <Button
                  variant="secondary"
                  label={capturedImage ? 'Retake Photo' : 'Retry Camera'}
                  icon={<RefreshCw aria-hidden="true" className="size-4" />}
                  isDisabled={scanning || preparingPhoto}
                  className="max-sm:min-h-11"
                  onClick={handleRetake}
                />
              )}
              <Button
                variant={cameraUnavailable ? 'primary' : 'secondary'}
                label={capturedImage ? 'Replace Photo' : 'Upload Photo'}
                icon={<Upload aria-hidden="true" className="size-4" />}
                isDisabled={scanning}
                isLoading={preparingPhoto}
                className="max-sm:min-h-11"
                onClick={() => fileInputRef.current?.click()}
              />
              {capturedImage ? (
                <Button
                  variant="primary"
                  label={scanning ? 'Extracting...' : 'Extract Details'}
                  icon={<Sparkles aria-hidden="true" className="size-4" />}
                  isLoading={scanning}
                  isDisabled={preparingPhoto}
                  className="max-sm:col-span-2 max-sm:min-h-11"
                  onClick={handleExtract}
                />
              ) : !cameraUnavailable && (
                <Button
                  variant="primary"
                  label="Capture Photo"
                  icon={<Camera aria-hidden="true" className="size-4" />}
                  isDisabled={cameraState !== 'ready' || preparingPhoto}
                  className="max-sm:min-h-11"
                  onClick={handleCapture}
                />
              )}
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
